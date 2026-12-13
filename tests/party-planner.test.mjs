// Party planner (docs/party-planner.js), run against every boss guide. Run with: node --test tests/*.test.mjs
// tests/party-planner-fixtures.json is shared with the Android test (PartyPlannerTest.kt). Rebuild it with UPDATE_FIXTURES=1.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '');
const json = p => JSON.parse(text(p));
const ctx = vm.createContext({});
vm.runInContext(`${text('docs/party-planner.js')}\nglobalThis.out = { PartyPlanner, bossFight, bossMatchEnemy };`, ctx);
const { PartyPlanner, bossFight, bossMatchEnemy } = ctx.out;
const plain = v => JSON.parse(JSON.stringify(v));

const teammates = json('docs/data/guides/teammates.json');
const guides = json('docs/data/guides/boss_guides.json');
const GAMES = Object.keys(teammates);

function skillElements(game) {
    const map = {};
    for (const s of Object.values(json(`docs/data/skills/${game}_skills.json`))) if (s?.name && !(s.name in map)) map[s.name] = s.element || '';
    return map;
}

/* Compact summary both platforms must produce */
function summary(game) {
    const skillEl = skillElements(game);
    const enemies = json(`docs/data/enemies/${game}_enemies.json`);
    const bosses = guides.find(g => g.gameId === game)?.bosses || [];
    return bosses.map(boss => {
        const enemy = bossMatchEnemy(boss.name, enemies);
        const fight = bossFight(game, boss, enemy, skillEl);
        const p = PartyPlanner.plan(game, teammates[game], boss, fight, skillEl, boss.level, bosses);
        return {
            boss: boss.name,
            dungeon: PartyPlanner.dungeonOf(boss.location),
            weak: fight.weaknesses, attacks: fight.attacks,
            solo: p.solo, bring: p.bring,
            available: p.members.filter(m => m.available).map(m => m.name),
            skills: Object.fromEntries(p.members.filter(m => p.bring.includes(m.name)).map(m => [m.name, m.skills.map(s => s.name)]))
        };
    });
}

const FIXTURES = path.join(ROOT, 'tests/party-planner-fixtures.json');
if (process.env.UPDATE_FIXTURES) {
    fs.writeFileSync(FIXTURES, JSON.stringify(Object.fromEntries(GAMES.map(g => [g, plain(summary(g))])), null, 1) + '\n');
}
const fixtures = JSON.parse(fs.readFileSync(FIXTURES, 'utf8'));

test('party plans match the shared fixture', () => {
    for (const game of GAMES) assert.deepEqual(plain(summary(game)), fixtures[game], game);
});

test('plans bring up to 3 teammates who have joined, with skills they know by then', () => {
    for (const game of GAMES) {
        for (const s of fixtures[game]) {
            assert.ok(s.bring.length <= 3, `${game} ${s.boss}`);
            if (s.solo) assert.equal(s.bring.length, 0);
            for (const n of s.bring) {
                assert.ok(s.available.includes(n), `${game} ${s.boss}: ${n}`);
                assert.ok(s.skills[n].length <= 8);
            }
        }
    }
});

test('early fights only use early teammates', () => {
    const kamoshida = fixtures.p5r[0];
    assert.ok(!kamoshida.available.some(n => /Yusuke|Makoto|Futaba|Haru|Akechi|Kasumi/.test(n)), kamoshida.available.join());
    const chie = fixtures.p4g.find(s => s.boss === "Chie's Shadow");
    assert.deepEqual(chie.available, ['Yosuke Hanamura']);
    assert.equal(fixtures.p4g[0].solo, true);
});

test('fight skills respect the level cap and drop skills the boss blocks', () => {
    const game = 'p4g', skillEl = skillElements(game);
    const boss = { name: 'Test', location: 'Somewhere (12/1)', party: '', weaknesses: 'Fire', strategy: '', buildPrep: '' };
    const fight = { weaknesses: ['Fire'], attacks: ['Ice'], blocked: { Wind: 'Dr' } };
    const p = PartyPlanner.plan(game, teammates[game], boss, fight, skillEl, 20);
    const yosuke = p.members.find(m => m.name.startsWith('Yosuke'));
    const levels = Object.fromEntries(teammates.p4g.members.find(m => m.name.startsWith('Yosuke')).skills.map(s => [s.name, s.level]));
    for (const s of yosuke.skills) assert.ok(levels[s.name] != null && levels[s.name] <= 20, s.name);
    assert.ok(yosuke.avoid.some(a => a.name === 'Garu' && a.label === 'absorbs'));
    assert.ok(!yosuke.skills.some(s => s.name === 'Garu'));
    const chie = p.members.find(m => m.name.startsWith('Chie'));
    assert.ok(chie.weakTo.includes('Fire') === false);
});
