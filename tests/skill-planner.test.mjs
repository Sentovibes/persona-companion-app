// Skill route ranking, against fixtures the Android tests also use. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const json = p => JSON.parse(text(p));
const plain = v => JSON.parse(JSON.stringify(v));
const app = text('docs/app.js'), planner = text('docs/skill-planner.js');
const fixtures = json('tests/skill-planner-fixtures.json');
const GAMES = {
    p3fes: ['persona3/personas', 'p3-fusion-chart', 'p3-special'],
    p3p: ['persona3/portable_personas', 'p3p-fusion-chart', 'p3-special'],
    p3r: ['persona3/reload_personas', 'p3r-fusion-chart', 'p3r-special'],
    p3r_aigis: ['persona3/aigis_personas', 'p3r-fusion-chart', 'p3r-special'],
    p4: ['persona4/personas', 'p4-base-fusion-chart', 'p4-special'],
    p4g: ['persona4/golden_personas', 'p4-fusion-chart', 'p4-special'],
    p5: ['persona5/personas', 'p5-base-fusion-chart', 'p5-special', 'p5-gem-chart'],
    p5r: ['persona5/royal_personas', 'p5-fusion-chart', 'p5r-special', 'p5r-gem-chart']
};

const engine = app.slice(app.indexOf('const fusionLevel'), app.indexOf('function calcForwardFusionsFromWeb'));
const store = {};
const ctx = vm.createContext({
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
    document: { getElementById: () => null }
});
vm.runInContext(`const S = { fusion: {}, game: '', rawData: {} }; const PERSONA_PATHS = { p3r: 'main' };
    const IS_TRIANGULAR = { p3r: true, p5: true, p5r: true }; let owned = new Set();
    let aigis = false; const isAigisMode = () => aigis; const isTablet = () => false; const SERIES = [];
    const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const isPersonaOwned = (game, name) => owned.has(name);
    ${engine}\n${planner}
    globalThis.out = { S, PERSONA_PATHS, indexFusionData, canInheritSkill, inheritanceText, rankSkillRoutes, suggestSkillUnlocks,
        calcSkillInheritanceRoutes, setSkillPlannerLevel, skillPlannerLevel, renderSkillRouteResultsHtml, fusePairWeb,
        setAigis: on => { aigis = on; }, own: names => { owned = new Set(names); } };`, ctx);
const web = ctx.out;

function open(id) {
    const [p, c, s, g] = GAMES[id], game = id.split('_')[0];
    const personas = json(`docs/data/${p}.json`);
    Object.entries(personas).forEach(([name, v]) => { v.name = name; });
    web.S.game = game;
    web.PERSONA_PATHS[game] = p;
    web.S.rawData[`skills_${game}`] = Object.values(json(`docs/data/skills/${game}_skills.json`));
    web.S.fusion = web.indexFusionData(personas, json(`docs/data/special-fusions/${s}.json`),
        json(`docs/data/fusion-charts/${c}.json`), g ? json(`docs/data/fusion-charts/${g}.json`) : null);
    return personas;
}
function plan(f) {
    const personas = open(f.game);
    web.own(Object.keys(personas).filter(n => personas[n].level <= f.ownedUpTo));
    web.setSkillPlannerLevel(f.level);
    return web.calcSkillInheritanceRoutes(f.target, f.skills);
}

test('skills pass only to inheritance types that accept them', () => {
    for (const [game, inherits, element, rank, want] of fixtures.inherit) {
        assert.equal(web.canInheritSkill(game, inherits, { element, rank }), want, `${game} ${inherits} ${element}`);
    }
});

test('every inheritance type in the data has a rule', () => {
    const families = vm.runInContext('({ INHERIT_TABLES, INHERIT_FAMILY })', ctx);
    for (const id of Object.keys(GAMES)) {
        const types = families.INHERIT_TABLES[families.INHERIT_FAMILY[id.split('_')[0]]][1];
        for (const [name, p] of Object.entries(json(`docs/data/${GAMES[id][0]}.json`))) {
            if (p.inherits) assert.ok(types.split(' ').some(t => t.startsWith(p.inherits + ':')), `${id} ${name}: ${p.inherits}`);
        }
    }
});

test('web and Android hold the same inheritance tables', () => {
    const kotlin = text('app/src/main/java/com/persona/companion/fusion/SkillRouteRanker.kt');
    const rows = s => [...s.matchAll(/\b([A-Za-z]+:[01]{10,13})\b/g)].map(m => m[1]);
    assert.ok(rows(planner).length > 60);
    assert.deepEqual(rows(kotlin), rows(planner));
});

for (const f of fixtures.rank) {
    test(`ranking: ${f.name}`, () => {
        const routes = f.routes.map(([key, ingredients, fusions, cost, level]) => ({ key, ingredients, fusions, cost, level }));
        const ranked = web.rankSkillRoutes(routes, new Set(f.owned), f.level);
        assert.deepEqual(plain(ranked.map(r => r.key)), f.order);
        for (const r of ranked) assert.equal(r.needsLevel, f.needsLevel?.[r.key] || 0, r.key);
        assert.deepEqual(plain(web.suggestSkillUnlocks(ranked).map(u => [u.name, u.count])), f.unlocks);
    });
}

for (const f of fixtures.games) {
    test(`routes: ${f.game} ${f.target} with ${f.skills.join(', ')}`, () => {
        const result = plan(f);
        assert.equal(result.routes.length, f.count);
        assert.deepEqual(plain(result.routes.slice(0, 6).map(r => [r.key, r.missing.length, r.needsLevel])), f.top);
        assert.deepEqual(plain(result.unlocks.map(u => [u.name, u.count])), f.unlocks);
    });
}

test('every step is a real fusion and every skill comes from a Persona that learns it', () => {
    for (const f of fixtures.games) {
        const { routes, planned } = plan(f);
        const { personaMap, specialData } = web.S.fusion;
        for (const r of routes.filter((_, i) => i % 7 === 0)) {
            const carried = {};
            for (const s of r.steps) {
                const names = Array.from(s.parts, p => p.name);
                const special = specialData[s.result]?.some(x => [...x].sort().join() === [...names].sort().join());
                assert.ok(special || web.fusePairWeb(...names) === s.result, r.key);
                let got = 0;
                for (const p of s.parts) {
                    planned.forEach((sk, i) => {
                        if (p.learns >> i & 1) assert.ok(personaMap[p.name].skills[sk] < 100, `${p.name} ${sk}`);
                    });
                    assert.equal(p.carries & ~(carried[p.name] || 0), 0, r.key);
                    got |= p.learns | p.carries;
                }
                assert.equal(s.passes & ~got, 0, r.key);
                carried[s.result] = s.passes;
            }
            assert.equal(r.steps.at(-1).result, f.target);
        }
    }
});

test('skills marked Special are never inherited', () => {
    const personas = open('p3fes');
    web.own(Object.keys(personas));
    const result = web.calcSkillInheritanceRoutes('Vetala', ['Cadenza']);
    assert.equal(result.routes.length, 0);
    assert.deepEqual(plain(result.unlearned), ['Cadenza']);
});

test('the plan follows the registered Personas, the level and the compendium', () => {
    const f = { game: 'p5r', target: 'Lilith', skills: ['Dekaja'], ownedUpTo: 0, level: 0 };
    const before = plan(f);
    assert.equal(web.calcSkillInheritanceRoutes(f.target, f.skills), before, 'an unchanged plan is reused');
    assert.ok(before.routes.every(r => r.missing.length));
    web.own(before.routes[0].ingredients);
    assert.equal(web.calcSkillInheritanceRoutes(f.target, f.skills).routes[0].missing.length, 0);
    web.setSkillPlannerLevel(1);
    assert.ok(web.calcSkillInheritanceRoutes(f.target, f.skills).routes.every(r => r.needsLevel > 1));
    const main = plan({ game: 'p3r', target: 'Titania', skills: ['Media'], ownedUpTo: 0, level: 0 });
    const aigis = plan({ game: 'p3r_aigis', target: 'Titania', skills: ['Media'], ownedUpTo: 0, level: 0 });
    assert.notEqual(main, aigis);
});

test('the saved level is checked and kept per game', () => {
    open('p5r');
    for (const bad of ['', '0', '-3', '100', 'abc', '<b>']) {
        web.setSkillPlannerLevel(bad);
        assert.equal(web.skillPlannerLevel('p5r'), 0, bad);
    }
    web.setSkillPlannerLevel('42');
    assert.deepEqual(JSON.parse(store.skill_planner_level).p5r, 42);
    for (const broken of ['[1]', 'null', '{', '{"p5r":"<img>"}']) {
        store.skill_planner_level = broken;
        assert.equal(web.skillPlannerLevel('p5r'), 0);
    }
});

test('owned only shows what to register when nothing is ready', () => {
    plan({ game: 'p5r', target: 'Lilith', skills: ['Dekaja'], ownedUpTo: 10, level: 0 });
    web.S.fusion.skillRouteOwnedOnly = true;
    const { unlocks } = web.calcSkillInheritanceRoutes('Lilith', ['Dekaja']);
    const html = web.renderSkillRouteResultsHtml('Lilith', ['Dekaja'], '#fff');
    assert.match(html, /No route uses only your registered Personas/);
    for (const u of unlocks) assert.ok(html.includes(u.name));
    web.S.fusion.skillRouteOwnedOnly = false;
    assert.match(web.renderSkillRouteResultsHtml('Lilith', ['Dekaja'], '#fff'), /Step 1: fuse/);
});

test('skill-planner.js shares no top-level names with the other scripts', () => {
    const names = s => [...s.matchAll(/^(?:const|let|class|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
    const html = text('docs/index.html');
    const others = [...html.matchAll(/<script src="([\w.-]+\.js)/g)].map(m => m[1]).filter(f => f !== 'skill-planner.js');
    const taken = new Set(others.flatMap(f => names(text(`docs/${f}`))));
    assert.deepEqual(names(planner).filter(n => taken.has(n)), []);
});

test('the Persona page names the elements the planner blocks', () => {
    const rule = (game, type) => ctx.out.inheritanceText(game, type).rule;
    assert.equal(rule('p5r', 'ice'), 'Cannot inherit: Fire skills');
    assert.equal(rule('p5r', 'almighty'), 'Can inherit every skill type');
    assert.equal(rule('p4g', 'fire'), 'Cannot inherit: Ice skills');
    assert.equal(ctx.out.inheritanceText('p3r', 'lidarkA').label, 'Light and Dark');
    assert.equal(ctx.out.inheritanceText('p3r', 'fireD').label, 'Fire');
    assert.equal(rule('p5r', 'unknown'), '');
});

test('Episode Aigis keeps its own level', () => {
    const out = ctx.out;
    out.S.game = 'p3r';
    out.setSkillPlannerLevel(40);
    out.setAigis(true);
    assert.equal(out.skillPlannerLevel('p3r'), 0);
    out.setSkillPlannerLevel(25);
    out.setAigis(false);
    assert.equal(out.skillPlannerLevel('p3r'), 40);
    assert.equal(JSON.parse(store.skill_planner_level).p3r_aigis, 25);
});
