// Items screen helpers in docs/shops.js (UI part), checked against every game's web data. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const app = text('docs/app.js');
const GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];

function fn(name) {
    const a = app.indexOf(`function ${name}(`);
    assert.ok(a >= 0, `app.js no longer has ${name}`);
    const b = app.indexOf('\n}\n', a);
    return app.slice(a, b + 2);
}

const ctx = vm.createContext({});
vm.runInContext([
    fn('esc'), fn('escHtml'), fn('normalizeListData'),
    'const CHEVRON_SM_SVG = "";',
    text('docs/shops.js'),
    'globalThis.out = { sortItemCategories, itemLocationLines, skillCardSkill, skillCardInfoHtml, skillCardHtml, normalizeListData };'
].join('\n'), ctx);
const { sortItemCategories, itemLocationLines, skillCardSkill, skillCardInfoHtml, skillCardHtml, normalizeListData } = ctx.out;
const load = (dir, game, type) => normalizeListData(JSON.parse(text(`docs/data/${dir}/${game}_${type}.json`)), type);

test('categories follow the Android order, then the rest alphabetically', () => {
    const got = sortItemCategories(['Other', 'Key Item', 'Accessory', 'Zeta', 'Consumable', 'Book & Media', 'Skill Card', 'Alpha', 'Weapon']);
    assert.deepEqual([...got], ['Consumable', 'Weapon', 'Accessory', 'Skill Card', 'Book & Media', 'Key Item', 'Alpha', 'Other', 'Zeta']);
});

test('renderItems groups with sortItemCategories and escapes item text', () => {
    const body = fn('renderItems');
    assert.match(body, /sortItemCategories\(Object\.keys\(grouped\)\)/);
    assert.doesNotMatch(body, /\$\{it\.name\}|\$\{it\.effect/);
});

test('location splits into lines and keeps bracketed notes with their source', () => {
    assert.deepEqual([...itemLocationLines('Shuffle Time: Sword 6\nLocked Chest (Arqa 50F)\n(Requires 1 Twilight Fragment)\n\n')],
        ['Shuffle Time: Sword 6', 'Locked Chest (Arqa 50F) (Requires 1 Twilight Fragment)']);
    assert.deepEqual([...itemLocationLines('')], []);
    assert.deepEqual([...itemLocationLines(undefined)], []);
});

// Cards whose skill is not in the game's skill list (the detail pane says so). Blank Card teaches no skill.
// P3P's skill list has the P3 FES names and no Phys Boost; they may be fixed by a data update.
const NO_SKILL = { p3p: ['Maragilao', 'Phys Boost'], p5: ['Blank Card'], p5r: ['Blank Card'] };

for (const game of GAMES) {
    test(`${game}: every Skill Card finds the skill it teaches`, () => {
        const cards = load('items', game, 'items').filter(i => i.category === 'Skill Card');
        const skills = load('skills', game, 'skills');
        const missing = cards.filter(c => !skillCardSkill(c, skills)).map(c => c.name);
        assert.deepEqual(missing.filter(n => !(NO_SKILL[game] || []).includes(n)), []);
    });
}

test('skill card section escapes skill text and quotes the handler argument', () => {
    const html = skillCardInfoHtml({ name: `Jack's <b>`, element: 'Fire', effect: 'a & b', cost: '4 SP', power: 50 }, '#fff');
    assert.ok(html.includes('Jack&#39;s &lt;b&gt;'));
    assert.ok(html.includes('a &amp; b'));
    assert.ok(html.includes(`openSkillFromItem('Jack\\&#39;s &lt;b&gt;')`) || html.includes(`openSkillFromItem('Jack\\'s &lt;b&gt;')`));
    assert.ok(html.includes('>50<'));
    assert.equal(skillCardHtml({ category: 'Weapon' }, '#fff'), '');
});

test('Kouha skill card in P5R resolves to the Bless skill', () => {
    const card = load('items', 'p5r', 'items').find(i => i.category === 'Skill Card' && i.name === 'Kouha');
    assert.ok(card);
    const sk = skillCardSkill(card, load('skills', 'p5r', 'skills'));
    assert.equal(sk.name, 'Kouha');
    assert.match(sk.element || sk.type, /bless/i);
});

test('a card name with a hyphen finds the skill spelled with a space', () => {
    const sk = skillCardSkill({ name: 'Oni-Kagura', effect: 'Teaches Oni-Kagura (Physical).' }, [{ name: 'Oni Kagura' }]);
    assert.equal(sk.name, 'Oni Kagura');
});
