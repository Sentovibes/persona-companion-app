// Persona Build Planner, against fixtures the Android tests also use. Run with: node --test tests/*.test.mjs
// Regenerate the fixtures after a deliberate change: UPDATE_FIXTURES=1 node --test tests/build-planner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const json = p => JSON.parse(text(p));
const FIXTURES = 'tests/build-planner-fixtures.json';
const PERSONAS = {
    p3fes: 'persona3/personas', p3r: 'persona3/reload_personas', p4g: 'persona4/golden_personas',
    p5: 'persona5/personas', p5r: 'persona5/royal_personas'
};
const CASES = [
    ['p5r', 'Jack Frost', 20], ['p5r', 'Alilat', 85], ['p5', 'Arsene', 1], ['p4g', 'Pixie', 10],
    ['p4g', 'Yoshitsune', 0], ['p3r', 'Thor', 70], ['p3fes', 'Odin', 60]
];
const REPORTS = [
    ['p5r', 'Jack Frost', 20, ['Bufula', 'Mabufu', 'Agilao', 'Salvation', 'Ice Boost', 'Ice Amp', 'Charge', 'Mapsio', 'Diamond Dust', 'Megidolaon']],
    ['p3r', 'Thor', 70, ['Ziodyne', 'Maziodyne', 'Elec Amp', 'Elec Boost', 'Concentrate', 'Salvation']]
];

const planner = text('docs/skill-planner.js');
const ctx = vm.createContext({});
vm.runInContext(`${planner.slice(0, planner.indexOf('/* The type name'))}\n${text('docs/build-planner.js')}\nglobalThis.PB = PersonaBuild;`, ctx);
const PB = ctx.PB;
const plain = v => JSON.parse(JSON.stringify(v));

const games = {};
function game(id) {
    if (games[id]) return games[id];
    const personas = json(`docs/data/${PERSONAS[id]}.json`);
    const skills = {};
    Object.values(json(`docs/data/skills/${id}_skills.json`)).forEach(s => {
        if (s?.name && !skills[s.name]) skills[s.name] = { element: s.element, rank: s.rank, effect: s.effect || '' };
    });
    const itemsPath = `docs/data/items/${id}_items.json`;
    const cards = fs.existsSync(path.join(ROOT, itemsPath)) ? PB.cardsFrom(json(itemsPath)) : {};
    return (games[id] = { personas, skills, cards, availableAt: PB.availability(personas) });
}

function compute() {
    const suggestions = CASES.flatMap(([id, name, level]) => {
        const g = game(id);
        return PB.ROLES.map(role => {
            const s = PB.suggest(id, g.personas[name], role, g.skills, g.cards, level, g.availableAt);
            return { game: id, persona: name, level, role, main: s.main, skills: s.skills };
        });
    });
    const reports = REPORTS.map(([id, name, level, chosen]) => {
        const g = game(id);
        const r = PB.report(id, g.personas[name], chosen, g.skills, g.cards, level);
        return {
            game: id, persona: name, level, chosen,
            slots: r.slots.map(s => ({ skill: s.skill, source: s.source, learnAt: s.learnAt, card: s.card })),
            inherited: r.inherited, warnings: r.warnings
        };
    });
    return plain({ suggestions, reports });
}

const actual = compute();
if (process.env.UPDATE_FIXTURES) fs.writeFileSync(path.join(ROOT, FIXTURES), JSON.stringify(actual, null, 2) + '\n');
const expected = json(FIXTURES);

test('suggested builds match the shared fixtures', () => {
    assert.deepEqual(actual.suggestions, expected.suggestions);
});

test('build reports match the shared fixtures', () => {
    assert.deepEqual(actual.reports, expected.reports);
});

test('suggestions fill all eight slots with distinct skills the Persona can get', () => {
    for (const s of actual.suggestions) {
        assert.equal(new Set(s.skills).size, s.skills.length, `${s.persona} ${s.role} repeats a skill`);
        assert.ok(s.skills.length <= PB.SLOTS);
        const g = game(s.game);
        const r = PB.report(s.game, g.personas[s.persona], s.skills, g.skills, g.cards, s.level);
        assert.ok(r.slots.every(x => x.source !== 'blocked' && x.source !== 'later'), `${s.persona} ${s.role}: ${JSON.stringify(r.slots)}`);
    }
});

test('a level limit keeps out skills no Persona at that level learns', () => {
    for (const s of actual.suggestions.filter(x => x.level > 0)) {
        const g = game(s.game);
        const natural = g.personas[s.persona].skills || {};
        for (const k of s.skills) if (!(k in natural)) assert.ok(g.availableAt[k] <= s.level, `${s.persona} ${k} at ${s.level}`);
    }
});

test('instant-kill skills are never suggested', () => {
    for (const s of actual.suggestions) {
        const g = game(s.game);
        for (const k of s.skills) assert.doesNotMatch(g.skills[k]?.effect || '', /insta-?kill|instant(ly)? kill/i, k);
    }
});
