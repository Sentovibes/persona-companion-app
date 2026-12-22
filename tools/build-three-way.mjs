// Lists the cheapest three-way recipes for Personas that few two-way fusions make. The fusion shopping list
// needs them, and searching for them takes seconds on a phone. P3R, P5 and P5R have no three-way fusion.
// Run after changing Personas, fusion charts or special fusions: node tools/build-three-way.mjs
// tests/fusion-list.test.mjs checks the result.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadIndex } from './build-puzzles.mjs';
import { calcFusionRecipes, calcTriangleRecipes } from '../platform/core/src/fusion.js';

const FEW = 12, KEEP = 24;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = {};
for (const game of ['p3fes', 'p3p', 'p4', 'p4g']) {
    const index = loadIndex(game);
    out[game] = Object.fromEntries(Object.keys(index.personaMap).sort()
        .filter(name => !(name in index.specialData) && calcFusionRecipes(index, name).length <= FEW)
        .map(name => [name, calcTriangleRecipes(index, name, KEEP).map(r => r.map(p => p.name))])
        .filter(([, recipes]) => recipes.length));
}
const text = JSON.stringify(out, null, 1).replace(/\[\s+("[^\]]*?")\s+\]/g, (_, a) => `[${a.replace(/\s*\n\s*/g, ' ')}]`) + '\n';
for (const base of ['docs/data', 'app/src/main/assets/data']) fs.writeFileSync(path.join(root, base, 'fusion-charts/three-way.json'), text);
console.log(Object.entries(out).map(([g, r]) => `${g}: ${Object.keys(r).length} Personas`).join('\n'));
