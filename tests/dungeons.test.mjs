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
    globalThis.out = { DayPlanner, DungeonGuide, bossEnemyAffinities };`, ctx);
const { DungeonGuide, DayPlanner, bossEnemyAffinities } = ctx.out;
const weak = (game, e) => Object.entries(bossEnemyAffinities(game, e.resists)).filter(([, v]) => v === 'Wk').map(([k]) => k);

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
        assert.ok(!('unsure' in d) && !/https?:|�/.test(JSON.stringify(d)), at);
        for (const [k, need] of [['steps', ['title', 'text']], ['treasure', ['where', 'what']], ['puzzles', ['where', 'answer']], ['seeds', ['where', 'color']]]) {
            for (const x of d[k] || []) for (const n of need) assert.ok(typeof x[n] === 'string' && x[n].trim(), `${at} ${k}.${n}`);
        }
        for (const x of [...(d.tips || []), ...(d.safeRooms || [])]) assert.equal(typeof x, 'string', at);
    }
});

function compute() {
    const days = ['4/10', '4/18', '5/1', '7/8', '9/20', '11/19', '12/24', '1/20', null];
    return GAMES.flatMap(game => {
        const enemies = json(`docs/data/enemies/${game}_enemies.json`);
        return json(`docs/data/dungeons/${game}.json`).map(d => {
            const f = DungeonGuide.foes(d, enemies), best = DungeonGuide.bestElements(f.shadows, e => weak(game, e));
            return {
                game, name: d.name, bosses: f.bosses.map(e => e.name), minis: f.minis.map(e => e.name), shadows: f.shadows.map(e => e.name),
                weak: [...f.bosses, ...f.minis].map(e => DungeonGuide.weakText(e, x => weak(game, x))),
                best: best.length ? DungeonGuide.bestText(best, f.shadows.length) : '',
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
