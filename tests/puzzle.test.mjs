// Daily fusion puzzle and recap card, against fixtures the Android tests also use. Run with: node --test tests/*.test.mjs
// Regenerate the fixtures after a deliberate change: UPDATE_FIXTURES=1 node --test tests/puzzle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { GAMES, DAYS, parFor, solve } from '../tools/build-puzzles.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^\uFEFF/, '');
const json = p => JSON.parse(text(p));
const FIXTURES = 'tests/puzzle-fixtures.json';
const app = text('docs/app.js'), puzzle = text('docs/puzzle.js'), recap = text('docs/recap.js');
const between = (s, from, to) => {
    const a = s.indexOf(from), b = s.indexOf(to, a);
    assert.ok(a >= 0 && b > a, `missing "${from}" before "${to}"`);
    return s.slice(a, b);
};
const plain = v => JSON.parse(JSON.stringify(v));

const ctx = vm.createContext({});
vm.runInContext(`
    const S = { game: 'open', fusion: { mine: true } };
    ${between(app, 'const PERSONA_PATHS', 'const P3R_PERSONAS')}
    ${between(app, 'const DLC_NAMES_BY_GAME', '/* ── Personas & Compendium')}
    ${between(app, 'const FUSION_CHART_PATHS', '/* Loads the open game')}
    ${between(app, 'const fusionLevel', 'function calcFusionRecipes')}
    ${between(puzzle, 'const DailyPuzzle', 'const puzzleView')}
    const puzzleView = {};
    ${between(puzzle, 'function puzzleFuse', 'async function loadPuzzleData')}
    ${between(recap, 'const Recap', 'const recapView')}
    globalThis.out = { S, DailyPuzzle, Recap, puzzleFuse, indexFusionData, isDlcPersona, PERSONA_PATHS, SPECIAL_PATHS, FUSION_CHART_PATHS, GEM_CHART_PATHS, fusionLevel, fusionArcana };`, ctx);
const web = ctx.out;
const data = p => json(p.replace('./', 'docs/'));

for (const game of GAMES) test(`${game}: every puzzle can be solved in its best score and no fewer`, () => {
    const puzzles = json(`docs/data/puzzles/${game}.json`);
    assert.equal(text(`docs/data/puzzles/${game}.json`), text(`app/src/main/assets/data/puzzles/${game}.json`), 'the app has the same puzzles');
    assert.equal(puzzles.length, DAYS);
    const pool = Object.fromEntries(Object.entries(data(web.PERSONA_PATHS[game])).filter(([n, p]) => !web.isDlcPersona(game, n, p) && !p.episodeAigis).map(([n, p]) => [n, { ...p, name: n }]));
    const index = web.indexFusionData(pool, data(web.SPECIAL_PATHS[game]), data(web.FUSION_CHART_PATHS[game]), web.GEM_CHART_PATHS[game] ? data(web.GEM_CHART_PATHS[game]) : null);
    const fuse = (a, b) => web.puzzleFuse(a, b, game, index);
    puzzles.forEach((p, day) => {
        assert.equal(p.steps.length, parFor(day), `${game} day ${day}`);
        assert.equal(solve(p.hand, fuse).get(p.target)?.depth, p.steps.length, `${game} day ${day}`);
        let cards = p.hand;
        for (const [a, b] of p.steps) {
            assert.ok(cards.includes(a) && cards.includes(b), `${game} day ${day}: ${a} + ${b}`);
            cards = web.DailyPuzzle.handAfter(cards, [[a, b, fuse(a, b)]]);
        }
        assert.ok(cards.includes(p.target), `${game} day ${day}`);
    });
    assert.deepEqual(plain(web.S), { game: 'open', fusion: { mine: true } }, 'the open game is put back');
});

const PROGRESS = {
    p5r: { ownedPersonas: ['p5r_Arsene', 'p5r_Jack Frost', 'p5r_Pixie', 'p5r_Izanagi', 'p5r_Nobody'], requestNames: [0, 3], maxedSocialLinks: ['p5r_Sun'], socialLinkRanks: { p5r_Sun: 10, p5r_Moon: 10, p5r_Star: 4 }, completedDayTasks: ['p5r|4/12', 'p5r|4/13'], currentDay: '5/3' },
    p5: { ownedPersonas: ['p5_Arsene'], requestNames: [1], maxedSocialLinks: [], socialLinkRanks: {}, completedDayTasks: [], currentDay: null },
    p3r: { ownedPersonas: ['p3r_Orpheus', 'p3r_aigis:Pixie', 'p3r_Thor'], requestNames: [0], maxedSocialLinks: ['p3r_Fool'], socialLinkRanks: {}, completedDayTasks: [], currentDay: '1/31' },
    p4g: { ownedPersonas: [], requestNames: [], maxedSocialLinks: [], socialLinkRanks: {}, completedDayTasks: [], currentDay: null }
};
const REQUESTS = { p5r: 'p5r', p5: 'p5r', p3r: 'p3r', p4g: 'p4g' };

function compute() {
    const D = web.DailyPuzzle, local = (y, m, d) => new Date(y, m - 1, d, 13);
    const dates = [[2026, 1, 1], [2026, 3, 30], [2026, 12, 22], [2025, 12, 31], [2028, 2, 29], [2027, 1, 1]];
    const saves = [null, { last: 9, streak: 4, best: 7 }, { last: 10, streak: 8, best: 8 }, { last: 7, streak: 5, best: 5 }];
    return {
        days: dates.map(([y, m, d]) => ({ date: [y, m, d], index: D.dayIndex(local(y, m, d)) })),
        streaks: saves.map(s => ({ saved: s, day: 10, after: D.streakAfter(s, 10), live: D.liveStreak(s, 10) })),
        shares: [[355, 'Persona 5 Royal', 2, 2], [0, 'Persona 4', 5, 3], [9, 'Persona 3 Reload', 9, 4]].map(a => ({ args: a, text: D.shareText(...a) })),
        recaps: Object.entries(PROGRESS).map(([game, p]) => {
            const all = json(`docs/data/requests/${REQUESTS[game]}_requests.json`).filter(r => game !== 'p5' || !r.royalOnly);
            const personas = Object.entries(data(web.PERSONA_PATHS[game])).map(([name, x]) => ({ name, level: web.fusionLevel(x), arcana: web.fusionArcana(x), dlc: web.isDlcPersona(game, name, x) }));
            const { requestNames, ...rest } = p, names = requestNames.map(i => all[i].name);
            return { game, progress: { ...rest, requests: names }, stats: web.Recap.stats({ ...rest, requestKeys: names }, personas, all.map(r => r.name)) };
        })
    };
}

test('days, streaks, share text and recap totals match the fixtures', () => {
    const now = plain(compute());
    if (process.env.UPDATE_FIXTURES) fs.writeFileSync(path.join(ROOT, FIXTURES), JSON.stringify(now, null, 1) + '\n');
    assert.deepEqual(now, json(FIXTURES));
    assert.deepEqual(now.streaks.map(s => s.after.streak), [1, 5, 8, 1]);
    const p5r = now.recaps[0].stats;
    assert.equal(p5r.personas, 4, 'unknown names are not counted');
    assert.equal(p5r.links, 2, 'a link marked maxed and at rank 10 counts once');
    assert.equal(now.recaps[2].stats.personas, 2, 'Episode Aigis has its own compendium');
});
