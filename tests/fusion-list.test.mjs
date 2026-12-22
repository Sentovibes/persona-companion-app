// The fusion shopping list: plays every list the way the game would, and checks it against shared fixtures.
// FusionListTest.kt reads the same fixtures. UPDATE_FIXTURES=1 rewrites them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { calcFusionRecipes, fuseForward, fuseTriangle } from '../platform/core/src/fusion.js';
import { loadIndex } from '../tools/build-puzzles.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^\uFEFF/, '');
const json = p => JSON.parse(text(p));
const ctx = vm.createContext({});
vm.runInContext(`${text('docs/fusion-list.js')}\nglobalThis.out = FusionList;`, ctx);
const FusionList = ctx.out;
const plain = v => JSON.parse(JSON.stringify(v));

const GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];
const threeWay = json('docs/data/fusion-charts/three-way.json');
const nego = json('docs/data/negotiation/negotiation_data.json');
const cache = {};
/** The game's data as the app prepares it, with no link maxed. */
function load(game) {
    if (cache[game]) return cache[game];
    const index = loadIndex(game), personas = index.personaMap, recipes = {};
    for (const name in personas) {
        recipes[name] = [...calcFusionRecipes(index, name).map(r => r.map(p => p.name)), ...(threeWay[game]?.[name] || [])];
    }
    const places = plain(FusionList.places(game, json(`docs/data/enemies/${game}_enemies.json`), nego[game.slice(0, 2)].dungeon_personas));
    const list = Object.entries(personas).map(([name, p]) => ({ name, level: p.level, special: name in index.specialData, locked: !!p.unlock }));
    const data = FusionList.prepare(list, recipes, places, FusionList.COMPLETE.has(game));
    return cache[game] = { index, personas, places, data, starter: FusionList.STARTERS[game.slice(0, 2)] };
}
/** A made-up compendium: Personas up to a level, leaving out every [skip]th by name. */
const registered = ({ personas, starter }, { upTo, skip }) =>
    [starter, ...Object.keys(personas).sort().filter((n, i) => n !== starter && personas[n].level <= upTo && i % skip !== 0)];

/** Follows a list with what the game allows and returns the stock at the end. */
function play(game, steps, owned) {
    const { index, places } = load(game), known = new Set(owned), stock = [];
    const take = name => { const i = stock.indexOf(name); assert.ok(i >= 0, `${game}: ${name} is not in stock`); stock.splice(i, 1); };
    const buy = name => assert.ok(known.has(name), `${game}: ${name} was never registered, so it can't be bought`);
    steps.filter(s => s.kind === 'get').forEach(s => { stock.push(s.name); });
    for (const s of steps) {
        if (s.kind === 'get') {
            if (FusionList.COMPLETE.has(game)) assert.ok(places[s.name], `${game}: nothing says where to get ${s.name}`);
        } else if (s.kind === 'buy') {
            buy(s.name);
            stock.push(s.name);
        } else {
            const names = s.from.map(([, n]) => n);
            s.from.forEach(([how, n]) => how === 'buy' ? buy(n) : take(n));
            const special = index.specialData[s.name];
            const made = special ? special.some(r => [...r].sort().join() === [...names].sort().join()) && s.name : fuseForward(index, names)?.name;
            assert.equal(made, s.name, `${game}: ${names.join(' + ')}`);
            stock.push(s.name);
        }
        known.add(s.name);
    }
    return stock;
}

test('three-way recipes are real', () => {
    for (const [game, all] of Object.entries(threeWay)) {
        const { index } = load(game);
        for (const [name, recipes] of Object.entries(all)) for (const r of recipes) {
            const made = fuseTriangle(index, r);
            assert.equal(made?.name ?? made, name, `${game}: ${r.join(' + ')}`);
        }
    }
});

test('every Persona can be reached from a new game', () => {
    for (const game of GAMES) {
        const { data, starter } = load(game);
        const { cost } = FusionList.solve(data, 99, new Set([data.at.get(starter)]));
        const stuck = data.list.filter((p, i) => cost[i] >= 1e12).map(p => p.name);
        assert.deepEqual(plain(stuck), [], game);
    }
});

for (const game of GAMES) {
    test(`${game}: lists can be followed and leave you with what you wanted`, () => {
        const it = load(game), names = Object.keys(it.personas).sort();
        let seed = 7;
        const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
        for (let round = 0; round < 24; round++) {
            const targets = [...new Set(Array.from({ length: 1 + rnd(round % 8 === 7 ? 8 : 4) }, () => names[rnd(names.length)]))];
            const owned = registered(it, { upTo: rnd(90), skip: 1 + rnd(5) }), level = round % 3 ? 20 + rnd(79) : 0;
            const steps = plain(FusionList.build(it.data, targets, owned, level));
            const stock = play(game, steps, owned);
            assert.deepEqual([...stock].sort(), [...targets].sort(), `${game}: ${targets}`);
            assert.equal(steps.filter(s => s.target).length, targets.length);
            const sum = FusionList.totals(steps, n => it.personas[n].level);
            assert.ok(sum.room >= targets.length && sum.level >= Math.max(...targets.map(n => it.personas[n].level)));
        }
    });
}

test('one list is never worse than separate ones, and shares what it makes', () => {
    const it = load('p5r'), owned = registered(it, { upTo: 60, skip: 3 }), level = n => it.personas[n].level;
    const count = targets => FusionList.totals(FusionList.build(it.data, targets, owned, 99), level).fusions;
    const wanted = ['Satanael', 'Lucifer', 'Metatron', 'Michael'];
    assert.ok(count(wanted) < wanted.reduce((n, t) => n + count([t]), 0));
});

test('stays within your level when it can', () => {
    for (const game of GAMES) {
        const it = load(game), owned = [it.starter], start = new Set([it.data.at.get(it.starter)]);
        const { cost } = FusionList.solve(it.data, 40, start);
        for (const [i, p] of it.data.list.entries()) {
            if (p.level > 40 || cost[i] >= 1e9 || i % 9) continue;
            const sum = FusionList.totals(FusionList.build(it.data, [p.name], owned, 40), n => it.personas[n].level);
            assert.ok(sum.level <= 40, `${game}: ${p.name} needs level ${sum.level}`);
        }
    }
});

test('says what a locked Persona asks for', () => {
    const say = (text, word = 'link') => FusionList.unlockText(text, word);
    assert.equal(say('Maxed Social Link: Death Rank 10'), 'Max the Death link');
    assert.equal(say('Maxed Confidant: Hanged Man Rank 10', 'confidant'), 'Max the Hanged Man confidant');
    assert.equal(say('Maxed Teammate Link: Koromaru Max Link'), "Max Koromaru's link");
    assert.equal(say("Story Progression: Clear Elizabeth's Request 22"), "Clear Elizabeth's Request 22");
    assert.equal(say('Story Progression: Cleared Good Ending, New Game+'), 'Clear Good Ending, New Game+');
    assert.equal(say('Story Progression: Unlocked Third Semester'), 'Reach the Third Semester');
    assert.equal(say('Story Progression: Tziah I 143'), 'Reach Tziah I 143');
    for (const game of GAMES) for (const [name, p] of Object.entries(load(game).personas)) {
        if (p.unlock && !/^Downloadable/.test(p.unlock)) assert.match(say(p.unlock), /^(Max|Clear|Reach) (?!the .*(Rank|Max Link))/, `${game} ${name}: ${p.unlock}`);
    }
});

test('hidden places are the late dungeons of the dungeon guide', () => {
    for (const game of ['p3r', 'p4g', 'p5', 'p5r']) {
        const late = new Map(json(`docs/data/dungeons/${game}.json`).filter(d => d.spoiler && d.opens).map(d => [d.opens, d.name]));
        const days = new Set(Object.values(load(game).places).map(p => FusionList.lateDay(game, p)).filter(Boolean));
        for (const day of days) assert.ok(late.has(day), `${game}: ${day}`);
        if (game === 'p5r') assert.deepEqual([...days].sort(), ['1/13', '11/25', '12/24']);
    }
});

test('matches the fixtures', () => {
    const file = path.join(ROOT, 'tests/fusion-list-fixtures.json');
    const cases = [
        ['p5r', ['Alice', 'Yoshitsune', 'Trumpeter'], { upTo: 40, skip: 3 }, 79],
        ['p5r', ['Jack Frost', 'Pyro Jack', 'King Frost', 'Black Frost', 'Titania'], { upTo: 20, skip: 9 }, 45],
        ['p5r', ['Alice', 'Yoshitsune', 'Trumpeter', 'Satanael', 'Lucifer', 'Metatron', 'Vishnu', 'Michael'], { upTo: 70, skip: 3 }, 99],
        ['p5', ['Satanael', 'Yoshitsune'], { upTo: 60, skip: 4 }, 0],
        ['p5', ['Queen Mab'], { upTo: 0, skip: 1 }, 45],
        ['p4g', ['Yoshitsune', 'Trumpeter'], { upTo: 50, skip: 2 }, 80],
        ['p4g', ['Loki', 'Kaguya'], { upTo: 0, skip: 1 }, 0],
        ['p4', ['Black Frost', 'Loki', 'Beelzebub'], { upTo: 30, skip: 4 }, 60],
        ['p3r', ['Thanatos', 'Jack Frost', 'Alice'], { upTo: 0, skip: 1 }, 0],
        ['p3r', ['Messiah', 'Cybele', 'Siegfried', 'Norn'], { upTo: 65, skip: 5 }, 80],
        ['p3fes', ['Surt', 'Black Frost'], { upTo: 0, skip: 1 }, 0],
        ['p3fes', ['Chi You', 'Orpheus Telos'], { upTo: 75, skip: 4 }, 90],
        ['p3p', ['Jack Frost', 'King Frost', 'Chi You'], { upTo: 30, skip: 6 }, 86]
    ].map(([game, targets, owned, level]) => {
        const it = load(game), steps = FusionList.build(it.data, targets, registered(it, owned), level);
        return { game, targets, owned, level, totals: plain(FusionList.totals(steps, n => it.personas[n].level)),
            steps: plain(steps).map(s => `${s.kind} ${s.name}${s.from ? ` < ${s.from.map(([how, n]) => `${how} ${n}`).join(' + ')}` : ''}${s.target ? ' *' : ''}`),
            places: plain(steps).filter(s => s.kind === 'get').map(s => it.places[s.name] || '').map(p => [p, FusionList.lateDay(game, p) || '']) };
    });
    if (process.env.UPDATE_FIXTURES) fs.writeFileSync(file, JSON.stringify(cases, null, 1) + '\n');
    assert.deepEqual(cases, JSON.parse(fs.readFileSync(file, 'utf8')));
});
