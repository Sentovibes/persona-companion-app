// Persona and enemy list filters on the web, checked on real P5R data. Run with: node --test tests/*.test.mjs
// Same rules as the Android FilterUtilsTest.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const personas = JSON.parse(text('docs/data/persona5/royal_personas.json'));
const enemies = JSON.parse(text('docs/data/enemies/p5r_enemies.json'));
const skills = Object.values(JSON.parse(text('docs/data/skills/p5r_skills.json')));

const ctx = vm.createContext({});
vm.runInContext(`
    const ELEMENTS = { p5: ['Phys','Gun','Fire','Ice','Elec','Wind','Psy','Nuke','Bless','Curse'] };
    const S = { series: 'p5', game: 'p5r', rawData: { skills_p5r: ${JSON.stringify(skills.map(s => ({ name: s.name, element: s.element })))} } };
    const isDlcPersona = (game, name, p) => Boolean(p.isDlc);
    ${text('docs/filters.js').split('/* ── Dialog')[0]}
    globalThis.out = { personaPassesFilters, enemyPassesFilters, statSortValue, LIST_FILTER_DEFAULTS };
`, ctx);
const { out } = ctx;
const P = (f) => Object.entries(personas).filter(([n, p]) => out.personaPassesFilters(n, p, { ...out.LIST_FILTER_DEFAULTS.personas, ...f })).map(([n]) => n);
const E = (f) => enemies.filter(e => out.enemyPassesFilters(e, { ...out.LIST_FILTER_DEFAULTS.enemies, ...f }));

test('Persona affinity uses Persona codes, where r is Repel', () => {
    assert.ok(P({ element: 'Ice', affinity: 'null' }).includes('Jack Frost'));
    assert.ok(P({ element: 'Fire', affinity: 'weak' }).includes('Jack Frost'));
    assert.ok(!P({ element: 'Fire', affinity: 'notweak' }).includes('Jack Frost'));
    assert.equal(P({ element: 'Fire', affinity: 'weak' }).length + P({ element: 'Fire', affinity: 'notweak' }).length, Object.keys(personas).length);
    for (const name of P({ element: 'Phys', affinity: 'repel' })) assert.equal(personas[name].resists[0], 'r');
});

test('level range, skill type and stat sort', () => {
    const mid = P({ minLevel: 20, maxLevel: 30 });
    assert.ok(mid.length && mid.every(n => personas[n].level >= 20 && personas[n].level <= 30));
    const ice = P({ skillElement: 'Ice' });
    assert.ok(ice.includes('Jack Frost'));
    assert.equal(out.statSortValue(personas['Jack Frost'], 'magic'), personas['Jack Frost'].stats[1]);
});

test('enemy affinity uses enemy codes, where p is Repel', () => {
    const at = 3; // Ice
    const weak = E({ element: 'Ice', affinity: 'weak' });
    assert.ok(weak.length && weak.every(e => e.resists[at] === 'w'));
    const repel = E({ element: 'Ice', affinity: 'repel' });
    assert.ok(repel.every(e => ['p', 'R'].includes(e.resists[at])));
    assert.ok(E({ minLevel: 90 }).every(e => e.level >= 90));
});
