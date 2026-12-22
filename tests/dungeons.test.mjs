// Dungeon guides, against fixtures the Android tests also use. Run with: node --test tests/*.test.mjs
// Regenerate the fixtures after a deliberate change: UPDATE_FIXTURES=1 node --test tests/dungeons.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^\uFEFF/, '');
const json = p => JSON.parse(text(p));
const FIXTURES = 'tests/dungeon-fixtures.json';
const GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];
const planner = text('docs/planner.js'), source = text('docs/dungeons.js'), party = text('docs/party-planner.js');
const between = (s, from, to) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from)));
const ctx = vm.createContext({});
vm.runInContext(`
    ${between(planner, 'const DayPlanner', '})();')}})();
    ${between(source, 'const DungeonGuide', '})();')}})();
    ${between(party, 'const BOSS_ELEMENTS', 'function bossElementsInText')}
    globalThis.out = { DayPlanner, DungeonGuide, bossEnemyAffinities, bossNormalizeElement };`, ctx);
const { DungeonGuide, DayPlanner, bossEnemyAffinities, bossNormalizeElement } = ctx.out;
const weak = (game, e) => Object.entries(bossEnemyAffinities(game, e.resists)).filter(([, v]) => v === 'Wk').map(([k]) => k);

const SKILLS = Object.fromEntries([...text('docs/app.js').match(/const SKILL_PATHS = \{([\s\S]*?)\};/)[1].matchAll(/(\w+):\s*'\.\/([^']+)'/g)].map(m => [m[1], m[2]]));
const elementsOf = game => {
    const map = {};
    Object.values(json(`docs/${SKILLS[game]}`)).forEach(s => { if (s?.name && s.element) map[s.name] = s.element; });
    return e => (e.skills || []).map(n => bossNormalizeElement(game, map[n])).filter(Boolean);
};
const LOOT = ['chest', 'locked', 'seed', 'key', 'item'];
const words = x => typeof x === 'string' && x.trim().length > 0;

for (const game of GAMES) test(`${game}: dungeon guides are complete and match the game's data`, () => {
    assert.equal(text(`docs/data/dungeons/${game}.json`), text(`app/src/main/assets/data/dungeons/${game}.json`), 'the app has the same guides');
    const list = json(`docs/data/dungeons/${game}.json`), enemies = json(`docs/data/enemies/${game}_enemies.json`);
    assert.ok(list.length >= 6);
    assert.equal(new Set(list.map(d => d.name)).size, list.length);
    for (const d of list) {
        const at = `${game} ${d.name}`;
        assert.ok(d.steps?.length && d.summary, at);
        assert.ok(d.areaMatch.length && d.areaMatch.every(a => enemies.some(e => (e.area || '').split(' / ').some(x => x.startsWith(a)))), at);
        for (const k of ['opens', 'deadline']) if (d[k]) assert.ok(/^\d{1,2}\/\d{1,2}$/.test(d[k]) && DayPlanner.ordinal(d[k]) !== null, `${at} ${k}`);
        if (d.opens && d.deadline) assert.ok(DayPlanner.ordinal(d.opens) <= DayPlanner.ordinal(d.deadline), at);
        if (d.levelMin) assert.ok(d.levelMin <= d.levelMax, at);
        const all = JSON.stringify(d);
        assert.ok(!('unsure' in d) && !/https?:|\uFFFD|\u2014/.test(all), at);
        for (const x of [...(d.tips || []), ...(d.bring || []), ...(d.plan ? [d.plan] : [])]) assert.ok(words(x), at);
        const keys = d.steps.map(s => DungeonGuide.stepKey(game, d, s));
        assert.equal(new Set(keys).size, keys.length, `${at}: two areas would share a tick`);
        for (const k of keys) assert.match(k, /^(p3fes|p3p|p3r|p4g?|p5r?)\|[a-z0-9-]+\|[a-z0-9-]+$/);
        for (const k of keys) assert.ok(k.length <= 160, k);
        for (const s of d.steps) {
            const here = `${at}, ${s.title}`;
            assert.ok(words(s.title) && s.do?.length && s.do.every(words), here);
            for (const f of s.fights || []) assert.ok(enemies.some(e => e.name === f.enemy) && (!('tip' in f) || words(f.tip)), `${here}: ${f.enemy}`);
            for (const p of s.puzzles || []) assert.ok(words(p.where) && p.answer?.length && p.answer.every(words), here);
            if ('rest' in s) assert.ok(words(s.rest), here);
            if (s.floors) assert.ok(s.floors.length === 2 && s.floors[0] <= s.floors[1], here);
        }
        for (const x of DungeonGuide.allLoot(d)) assert.ok(words(x.what) && words(x.where) && LOOT.includes(x.kind), `${at}: ${x.what}`);
    }
});

function compute() {
    const days = ['4/10', '4/18', '5/1', '7/8', '9/20', '11/19', '12/24', '1/20', null];
    return GAMES.flatMap(game => {
        const enemies = json(`docs/data/enemies/${game}_enemies.json`), elements = elementsOf(game);
        return json(`docs/data/dungeons/${game}.json`).map(d => {
            const f = DungeonGuide.foes(d, enemies), best = DungeonGuide.bestElements(f.shadows, e => weak(game, e));
            return {
                game, name: d.name, bosses: f.bosses.map(e => e.name), minis: f.minis.map(e => e.name), shadows: f.shadows.map(e => e.name),
                weak: [...f.bosses, ...f.minis].map(e => DungeonGuide.weakText(e, x => weak(game, x))),
                best: best.length ? DungeonGuide.bestText(best, f.shadows.length) : '',
                attacks: DungeonGuide.attackElements(f.shadows, elements),
                level: DungeonGuide.middleLevel(d), day: DungeonGuide.planDay(d, '9/20'), loot: DungeonGuide.allLoot(d).length,
                steps: d.steps.map(s => ({ key: DungeonGuide.stepKey(game, d, s), shadows: DungeonGuide.stepShadows(d, s, f.shadows).map(e => e.name),
                    fights: (s.fights || []).map(x => { const e = DungeonGuide.fightEnemy(d, s, x.enemy, enemies); return `${e.name} ${e.level}`; }) })),
                status: Object.fromEntries(days.map(t => [t || 'none', DungeonGuide.status(d, t)]))
            };
        });
    });
}

test('enemies, best elements and dates match the fixtures', () => {
    const now = JSON.parse(JSON.stringify(compute()));
    if (process.env.UPDATE_FIXTURES) fs.writeFileSync(path.join(ROOT, FIXTURES), JSON.stringify(now, null, 1) + '\n');
    assert.deepEqual(now, json(FIXTURES));
    const first = now.find(d => d.name === "Kamoshida's Palace" && d.game === 'p5r');
    assert.equal(first.status['4/10'], 'Opens in 8 days');
    assert.equal(first.status['5/1'], 'Open now, last day');
    assert.equal(first.status['7/8'], 'Deadline passed');
    assert.ok(first.bosses.includes('Shadow Kamoshida'));
});

// The first dungeon is finished and every other one has its first area ticked.
const TODAY = 'tests/dungeon-today-fixtures.json';
function computeToday() {
    return GAMES.flatMap(game => {
        const dungeons = json(`docs/data/dungeons/${game}.json`), ticks = new Set();
        dungeons.forEach((d, i) => d.steps.forEach((s, n) => { if (!i || !n) ticks.add(DungeonGuide.stepKey(game, d, s)); }));
        return ['4/2', '4/25', '6/1', '7/10', '9/20', '10/20', '12/24', '1/20'].flatMap(day => [new Set(), ticks].map(t => {
            const at = DungeonGuide.current(game, dungeons, day, t);
            return { game, day, ticked: t.size > 0, name: at?.dungeon.name ?? null, done: at?.done ?? 0, total: at?.total ?? 0, next: at?.next ?? null, daysLeft: at?.daysLeft ?? null };
        }));
    });
}

test('Today shows the dungeon to go on with', () => {
    const now = JSON.parse(JSON.stringify(computeToday()));
    if (process.env.UPDATE_FIXTURES) fs.writeFileSync(path.join(ROOT, TODAY), JSON.stringify(now, null, 1) + '\n');
    assert.deepEqual(now, json(TODAY));
    const at = (game, day, ticked) => now.find(r => r.game === game && r.day === day && r.ticked === ticked);
    assert.equal(at('p5r', '4/2', false).name, null);
    assert.equal(at('p5r', '4/25', false).name, "Kamoshida's Palace");
    assert.equal(at('p5r', '4/25', false).daysLeft, 6);
    assert.notEqual(at('p5r', '4/25', true).name, "Kamoshida's Palace");
    assert.equal(at('p3r', '6/1', false).name, 'Arqa Block');
});

test('a guardian is not mistaken for an ordinary enemy with the same name', () => {
    const at = (game, name, step) => json(FIXTURES).find(d => d.game === game && d.name === name).steps.find(s => s.key.endsWith('|' + step)).fights;
    assert.ok(at('p3fes', 'Harabah Block', '171f-first-guardians').includes('Judgement Sword 54'));
    assert.ok(at('p4', "Yukiko's Castle", '6f-and-7f').includes('Avenger Knight 15'));
    assert.ok(at('p4', "Yukiko's Castle", '5f-warp-doors-and-the-glass-key').includes('Avenger Knight 11'));
});

test('areas know which enemies live on their floors', () => {
    const d = { areaMatch: ['Magatsu Inaba', 'Magatsu Mandala'] };
    const shadows = ['Magatsu Inaba 1, 2', 'Magatsu Mandala 4-6', 'Magatsu Inaba 1, 2, Magatsu Mandala 1-6 (Rare)', 'Magatsu Mandala 1-3, Su', 'Heaven 5'].map(area => ({ area }));
    const at = (floors, zone) => plain(DungeonGuide.stepShadows(d, { floors, zone }, shadows).map(e => shadows.indexOf(e)));
    const plain = v => JSON.parse(JSON.stringify(v));
    assert.deepEqual(at([5, 6], 'Magatsu Mandala'), [1, 2]);
    assert.deepEqual(at([1, 2], 'Magatsu Inaba'), [0, 2]);
    assert.deepEqual(at([3, 4]), [1, 2, 3]);
    assert.deepEqual(at(undefined, 'Magatsu Mandala'), [1, 2, 3]);
    assert.deepEqual(plain(DungeonGuide.stepShadows(d, {}, shadows)), []);
});
