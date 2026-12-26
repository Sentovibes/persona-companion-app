// Social stats: the data, and what docs/social-stats.js says about it. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const json = p => JSON.parse(text(p));
const plain = v => JSON.parse(JSON.stringify(v));
const DATA = json('docs/data/guides/social_stats.json');
const app = text('docs/app.js'), planner = text('docs/planner.js');
const part = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));

const ctx = vm.createContext({ window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } });
vm.runInContext(`
    const S = { plan: {}, settings: {}, series: 'p5' };
    const PERSONA_PATHS = {};
    const escHtml = s => String(s);
    const getSlPrefKey = g => S.settings.p3pProtagonist === 'FEMC' ? 'p3p_femc_' : 'p3p_male_';
    ${part(app, 'const UNSAFE_TEXT', 'function isKnownGame')}
    ${part(app, 'function linkEntries', 'async function buildSocialLinksScreen')}
    ${part(planner, 'const DayPlanner', '/* ── Link availability')}
    ${part(planner, 'const readJson', 'function loadPlannerState')}
    ${text('docs/playthroughs.js')}
    ${text('docs/social-stats.js')}
    globalThis.out = { S, Playthroughs, SocialStats, linkEntries, statNeedLine, blockedByStats };`, ctx);
const { S, Playthroughs, SocialStats, linkEntries, statNeedLine, blockedByStats } = ctx.out;

const FILES = {
    p3fes: 'p3fes', p3p: 'p3p_male', p3p_femc: 'p3p_femc', p3r: 'p3r', p4: 'p4+p4g', p4g: 'p4+p4g', p5: 'p5+p5r', p5r: 'p5+p5r'
};
const gameOf = id => id === 'p3p_femc' ? 'p3p' : id;

test('the app has the same stat data', () => {
    assert.equal(text('app/src/main/assets/data/guides/social_stats.json'), text('docs/data/guides/social_stats.json'));
    assert.deepEqual(Object.keys(DATA.games).sort(), Object.keys(FILES).sort());
});

test('every stat has a name for each level, and every need is a real link, rank, stat and level', () => {
    for (const [id, guide] of Object.entries(DATA.games)) {
        const game = gameOf(id), top = Playthroughs.topLevel(game);
        assert.deepEqual(guide.stats.map(s => s.name), plain(Playthroughs.STATS[game.slice(0, 2)]), id);
        guide.stats.forEach(s => assert.equal(new Set(s.levels).size, top, `${id} ${s.name}`));
        const links = new Map(linkEntries(json(`docs/data/social-links/${FILES[id]}_social_links.json`), game));
        for (const n of guide.needs) {
            assert.ok(links.has(n.link), `${id} has no ${n.link}`);
            assert.ok(guide.stats.some(s => s.name === n.stat) && n.level >= 2 && n.level <= top && n.rank >= 1 && n.rank <= 10, `${id} ${JSON.stringify(n)}`);
        }
    }
});

/* The link pages say it in words. Both have to name the same stat, rank and level name. */
test('the text on each link page names the same stats', () => {
    for (const [id, guide] of Object.entries(DATA.games)) {
        const links = new Map(linkEntries(json(`docs/data/social-links/${FILES[id]}_social_links.json`), gameOf(id)));
        for (const n of guide.needs) {
            const data = links.get(n.link), ranks = data['Rank Up Progression'] || {};
            const words = JSON.stringify(n.rank === 1
                ? [data.Details, Object.entries(data).filter(([k]) => /^Rank 1\b/.test(k)), ranks['Rank 1']]
                : Object.entries({ ...data, ...ranks }).filter(([k]) => new RegExp(`^Rank ${n.rank}\\b`).test(k)));
            const level = guide.stats.find(s => s.name === n.stat).levels[n.level - 1];
            assert.ok(words.includes(n.stat) && (words.toLowerCase().includes(level.toLowerCase()) || new RegExp(`(?:Lv|Level|Rank) ?${n.level}`).test(words)),
                `${id} ${n.link} rank ${n.rank} should ask for ${n.stat} ${n.level} (${level}): ${words.slice(0, 400)}`);
        }
        for (const [link, data] of links) for (const [rank, r] of Object.entries(data['Rank Up Progression'] || {})) {
            const stat = guide.stats.find(s => new RegExp(`${s.name}\\b.*(?:Lv|Level|Rank) ?\\d|(?:Lv|Level|Rank) ?\\d.*\\b${s.name}`).test(r?.Requirements || ''));
            if (stat) assert.ok(guide.needs.some(n => n.link === link && n.rank === Number(/\d+/.exec(rank)[0]) && n.stat === stat.name), `${id} ${link} ${rank}: ${r.Requirements}`);
        }
    }
});

test('shared cases', () => {
    const strip = html => html.replace(/<[^>]+>/g, '') || null;
    S.statsData = DATA;
    for (const c of json('tests/social-stats-cases.json').cases) {
        S.game = c.game;
        S.series = c.game.slice(0, 2);
        S.settings.p3pProtagonist = c.guide === 'p3p_femc' ? 'FEMC' : 'MALE';
        S.socialStats = c.saved;
        assert.equal(strip(statNeedLine(c.link, c.rank)), c.list, JSON.stringify(c));
        assert.equal(strip(blockedByStats(c.link, c.rank)), c.today, JSON.stringify(c));
    }
    S.statsData = null;
    assert.equal(statNeedLine('Lovers', 0), '', 'nothing without the data file');
});
