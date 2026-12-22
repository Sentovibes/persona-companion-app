// Writes the daily fusion puzzles, 364 per game. The best score is proven by trying every order of fusions.
// Run after changing Personas, fusion charts or special fusions: node tools/build-puzzles.mjs
// Existing puzzles that still work are kept, so a past day's puzzle does not change. --check only reports.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { indexFusionData, fusePair, fusionLevel } from '../platform/core/src/fusion.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = p => JSON.parse(fs.readFileSync(path.join(root, 'docs', p), 'utf8').replace(/^\uFEFF/, ''));
const app = fs.readFileSync(path.join(root, 'docs/app.js'), 'utf8');
const constant = name => {
    const at = app.indexOf(`const ${name} = {`);
    return vm.runInNewContext(`(${app.slice(app.indexOf('{', at), app.indexOf('\n};', at) + 2)})`);
};
const PERSONAS = constant('PERSONA_PATHS'), CHARTS = constant('FUSION_CHART_PATHS'), SPECIALS = constant('SPECIAL_PATHS'), DLC = constant('DLC_NAMES_BY_GAME');
const GEMS = { p5: 'data/fusion-charts/p5-gem-chart.json', p5r: 'data/fusion-charts/p5r-gem-chart.json' };
export const GAMES = Object.keys(PERSONAS);
export const DAYS = 364;

/** Everyone gets the same puzzle, so DLC and Episode Aigis Personas never take part. */
export function loadIndex(game) {
    const pool = Object.fromEntries(Object.entries(json(PERSONAS[game])).filter(([name, p]) => !p.isDlc && !DLC[game]?.has(name) && !p.episodeAigis));
    return indexFusionData(game, pool, json(SPECIALS[game]), json(CHARTS[game]), GEMS[game] ? json(GEMS[game]) : null);
}

/** Fewest fusions to every Persona the hand can reach: name -> { depth, ways, steps }. Fused Personas are used up. */
export function solve(hand, fuse) {
    const best = new Map(), memo = new Map(), seen = new Set();
    const pair = (a, b) => {
        const key = a < b ? `${a}|${b}` : `${b}|${a}`;
        if (!memo.has(key)) memo.set(key, fuse(a, b));
        return memo.get(key);
    };
    const visit = (cards, steps) => {
        for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
            const made = pair(cards[i], cards[j]);
            if (!made || cards.includes(made)) continue;
            const next = cards.filter((_, k) => k !== i && k !== j).concat(made), path = [...steps, [cards[i], cards[j]]];
            const known = best.get(made);
            const state = path.length + ':' + [...next].sort().join('|');
            if (!known || path.length < known.depth) best.set(made, { depth: path.length, ways: 1, steps: path });
            else if (path.length === known.depth && !seen.has(state)) known.ways++;
            if (seen.has(state)) continue;
            seen.add(state);
            if (next.length > 1) visit(next, path);
        }
    };
    visit(hand, []);
    return best;
}

/** Day 0 is Thursday, January 1, 2026: two fusions on Monday and Tuesday, four at the weekend, three otherwise. */
export const parFor = day => [3, 3, 4, 4, 2, 2, 3][day % 7];

function random(seed) { // mulberry32
    return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function works(puzzle, par, index) {
    if (!puzzle || puzzle.hand.some(n => !index.personaMap[n]) || puzzle.hand.includes(puzzle.target)) return false;
    return solve(puzzle.hand, (a, b) => fusePair(index, a, b)).get(puzzle.target)?.depth === par;
}

function make(day, index, recent) {
    const par = parFor(day), rnd = random(day * 7919 + index.gameId.split('').reduce((n, c) => n * 31 + c.charCodeAt(0), 7));
    const all = Object.entries(index.personaMap).filter(([n, p]) => !index.gemNames.has(n) && !index.specialData[n] && fusionLevel(p) < 80);
    for (let tries = 0; tries < 4000; tries++) {
        const middle = 8 + rnd() * 50, spread = tries < 1500 ? 9 : 16;
        const near = all.filter(([, p]) => Math.abs(fusionLevel(p) - middle) <= spread).map(([n]) => n);
        const hand = [];
        while (near.length && hand.length < par + 2) hand.push(near.splice(Math.floor(rnd() * near.length), 1)[0]);
        if (hand.length < par + 2) continue;
        const reach = [...solve(hand, (a, b) => fusePair(index, a, b))]
            .filter(([name, r]) => r.depth === par && !recent.has(name) && !hand.includes(name) && fusionLevel(index.personaMap[name]) < 85)
            .sort((a, b) => a[1].ways - b[1].ways || (a[0] < b[0] ? -1 : 1));
        if (reach.length) return { target: reach[0][0], hand, steps: reach[0][1].steps };
    }
    throw new Error(`No puzzle for ${index.gameId} day ${day}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const check = process.argv.includes('--check');
    let changed = 0;
    for (const game of GAMES) {
        const file = `data/puzzles/${game}.json`, index = loadIndex(game);
        const old = fs.existsSync(path.join(root, 'docs', file)) ? json(file) : [];
        const recent = [];
        const list = Array.from({ length: DAYS }, (_, day) => {
            const keep = works(old[day], parFor(day), index);
            if (!keep) changed++;
            const puzzle = keep ? old[day] : make(day, index, new Set(recent));
            recent.push(puzzle.target);
            if (recent.length > 45) recent.shift();
            return puzzle;
        });
        if (!check) for (const dir of ['docs', 'app/src/main/assets']) {
            fs.mkdirSync(path.join(root, dir, 'data/puzzles'), { recursive: true });
            fs.writeFileSync(path.join(root, dir, file), '[\n' + list.map(p => JSON.stringify(p)).join(',\n') + '\n]\n');
        }
    }
    console.log(`${GAMES.length * DAYS} puzzles, ${changed} ${check ? 'no longer work' : 'written'}`);
    if (check && changed) process.exitCode = 1;
}
