// No Spoilers Mode by in-game date. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const json = p => JSON.parse(text(p));
const dates = json('docs/data/guides/spoiler_dates.json');

const planner = text('docs/planner.js');
const app = text('docs/app.js');
const bossRegex = /const SPOILER_BOSS_REGEX = .*;/.exec(app)[0];
const slNames = app.slice(app.indexOf('function getSlCharacterName'), app.indexOf('\n}\n', app.indexOf('function getSlCharacterName')) + 2);
const ctx = vm.createContext({});
vm.runInContext(`
    const window = globalThis; const document = { addEventListener() {} };
    const S = { settings: { noSpoilersMode: true, p3pProtagonist: 'MALE' }, currentDays: {} };
    ${bossRegex}
    ${slNames}
    ${planner.slice(planner.indexOf('const DayPlanner'), planner.indexOf('/* ── Link availability'))}
    ${text('docs/spoilers.js')}
    spoilerDates = ${JSON.stringify(dates)};
    globalThis.out = { S, isSpoilerNow, guideSpoilerDate, hidesBoss, hidesLink, hidesBossGuide, spoilerHint, DayPlanner };
`, ctx);
const w = ctx.out;
const on = (game, date) => { w.S.settings.noSpoilersMode = true; w.S.currentDays = date ? { [game]: date } : {}; };

test('the date decides only when both dates are known', () => {
    assert.equal(w.isSpoilerNow(false, true, '1/31', '4/7'), false, 'mode off');
    assert.equal(w.isSpoilerNow(true, true, '11/22', undefined), true, 'no current date');
    assert.equal(w.isSpoilerNow(true, false, '11/22', undefined), false, 'no current date');
    assert.equal(w.isSpoilerNow(true, true, null, '3/20'), true, 'no spoiler date');
    assert.equal(w.isSpoilerNow(true, false, null, '4/7'), false);
    assert.equal(w.isSpoilerNow(true, true, '11/22', '11/21'), true);
    assert.equal(w.isSpoilerNow(true, true, '11/22', '11/22'), false, 'on the day');
    assert.equal(w.isSpoilerNow(true, false, '11/22', '11/21'), true, 'dated items hide without a name match');
    assert.equal(w.isSpoilerNow(true, true, '12/24', '1/5'), false, 'January comes after December');
    assert.equal(w.isSpoilerNow(true, true, '2/3', '12/24'), true);
    assert.equal(w.isSpoilerNow(true, true, 'soon', '12/24'), true, 'bad dates keep the old rule');
});

test('bosses and links follow the saved day of their own game', () => {
    on('p5r', '1/9');
    assert.equal(w.hidesBoss('p5r', 'Sumire Yoshizawa'), false);
    assert.equal(w.hidesBoss('p5r', 'Dr. Takuto Maruki'), true);
    assert.equal(w.hidesBoss('p5r', 'Lavenza'), true, 'no date on file');
    assert.equal(w.hidesBoss('p5', 'Goro Akechi'), true, 'another game has no date set');
    assert.equal(w.hidesLink('p5r', 'Councillor'), false);
    on('p5r', '5/12');
    assert.equal(w.hidesLink('p5r', 'Councillor'), true);
    assert.equal(w.hidesLink('p5r', 'Chariot'), false);
    on('p5r');
    assert.equal(w.hidesBoss('p5r', 'Shadow Okumura'), false, 'no date set: only name matches hide');
    assert.equal(w.hidesLink('p5r', 'Justice'), true);
    w.S.settings.noSpoilersMode = false;
    assert.equal(w.hidesLink('p5r', 'Justice'), false);
});

test('boss guides find the date of the boss they cover', () => {
    const at = (game, title) => w.guideSpoilerDate(title, dates[game].bosses);
    assert.equal(at('p4', "Yosuke's Shadow"), '4/15');
    assert.equal(at('p4g', 'Kunino-Sagiri'), '11/20');
    assert.equal(at('p4g', "Kusumi-no-Okami (Marie's Hollow Forest Boss)"), '2/13');
    assert.equal(at('p4', 'Izanami-no-Okami (True Final Boss)'), '3/20');
    assert.equal(at('p5r', 'Shadow Sae (Leviathan / Sae Niijima)'), '11/19');
    assert.equal(at('p5r', 'Goro Akechi (Confidant Duel)'), '11/2', 'the name spelled out in full wins');
    assert.equal(at('p5r', 'Black Mask (Goro Akechi)'), '11/24');
    assert.equal(at('p3r', 'Takaya & Jin (Moonlight Bridge)'), '11/3');
    assert.equal(at('p4g', "Rise's Shadow"), '6/25', 'open from the day the dungeon opens');
    assert.equal(at('p5r', 'Yaldabaoth (God of Control)'), '12/24');
    assert.equal(at('p5r', 'Dr. Takuto Maruki, Azathoth & Adam Kadmon'), '2/3');
    assert.equal(at('p3r', 'Takaya & Jin (Tartarus 254F / End)'), '1/31', 'the latest match wins');
    assert.equal(at('p3r', 'Priestess (Arcana Boss)'), null);
    assert.equal(at('p5r', 'Shadow Kamoshida (Asmodeus / Captain Kamoshida)'), null);
    assert.equal(at('p5r', 'The Reaper'), null);
    on('p4', '12/1');
    assert.equal(w.hidesBossGuide('p4', 'Tohru Adachi'), true);
    assert.equal(w.hidesBossGuide('p4', 'Shadow Naoto'), false);
});

test('the settings line shows only while the mode is on and no date is set', () => {
    on('p5r');
    assert.ok(w.spoilerHint());
    on('p5r', '4/12');
    assert.equal(w.spoilerHint(), '');
    w.S.currentDays = {}; w.S.settings.noSpoilersMode = false;
    assert.equal(w.spoilerHint(), '');
});

test('every dated item exists and both platforms ship the same file', () => {
    const links = { p3fes: ['p3fes'], p3p: ['p3p_male', 'p3p_femc'], p3r: ['p3r'], p4: ['p4+p4g'], p4g: ['p4+p4g'], p5: ['p5+p5r'], p5r: ['p5+p5r'] };
    assert.deepEqual(Object.keys(dates), Object.keys(links));
    for (const [game, kinds] of Object.entries(dates)) {
        assert.deepEqual(Object.keys(kinds), ['bosses', 'links']);
        const enemies = json(`docs/data/enemies/${game}_enemies.json`);
        for (const [name, date] of Object.entries(kinds.bosses)) {
            assert.ok(enemies.some(e => e.name === name && e.isBoss), `${game} ${name}`);
            assert.equal(w.DayPlanner.normalize(date), date, `${game} ${name}`);
        }
        for (const [arcana, date] of Object.entries(kinds.links)) {
            for (const f of links[game]) {
                const data = json(`docs/data/social-links/${f}_social_links.json`)[arcana];
                assert.ok(data, `${game} ${arcana}`);
                assert.ok(!(game === 'p5' && data['P5R Exclusive']) && !(game === 'p4' && data['P4G Exclusive']), `${game} ${arcana}`);
            }
            assert.equal(w.DayPlanner.normalize(date), date, `${game} ${arcana}`);
        }
    }
    assert.equal(text('docs/data/guides/spoiler_dates.json'), text('app/src/main/assets/data/guides/spoiler_dates.json'));
});

test('the web scripts share no top-level names with spoilers.js', () => {
    const names = t => [...t.matchAll(/^(?:async )?(?:function|const|let|class) ([\w$]+)/gm)].map(m => m[1]);
    const taken = new Set([...names(app), ...names(planner)]);
    assert.deepEqual(names(text('docs/spoilers.js')).filter(n => taken.has(n)), []);
});

test('late fights against your own party stay hidden', () => {
    for (const day of [undefined, '1/5']) {
        on('p3fes', day);
        for (const name of ['???', 'Akihiko Sanada', 'Ken Amada', 'Koromaru', 'Mitsuru Kirijo']) assert.equal(w.hidesBoss('p3fes', name), true, name);
        assert.equal(w.hidesBoss('p3fes', 'Tenjin Musha'), false);
        on('p3r', day);
        for (const name of ['???', 'Akihiko', 'Yukari']) assert.equal(w.hidesBoss('p3r', name), true, name);
        assert.equal(w.hidesBossGuide('p3r', "Yukari's Archery Trial"), false, 'only the exact name');
    }
});
