// Loads the website's fusion data into the shared fusion engine, for the build tools and tests.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { indexFusionData } from '../platform/core/src/fusion.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = p => JSON.parse(fs.readFileSync(path.join(root, 'docs', p), 'utf8').replace(/^\uFEFF/, ''));
const app = fs.readFileSync(path.join(root, 'docs/app.js'), 'utf8');
const constant = name => {
    const at = app.indexOf(`const ${name} = {`);
    return vm.runInNewContext(`(${app.slice(app.indexOf('{', at), app.indexOf('\n};', at) + 2)})`);
};
const PERSONAS = constant('PERSONA_PATHS'), CHARTS = constant('FUSION_CHART_PATHS'), SPECIALS = constant('SPECIAL_PATHS'), DLC = constant('DLC_NAMES_BY_GAME');
const GEMS = { p5: 'data/fusion-charts/p5-gem-chart.json', p5r: 'data/fusion-charts/p5r-gem-chart.json' };

/** A game's fusion index without DLC and Episode Aigis Personas. */
export function loadIndex(game) {
    const pool = Object.fromEntries(Object.entries(json(PERSONAS[game])).filter(([name, p]) => !p.isDlc && !DLC[game]?.has(name) && !p.episodeAigis));
    return indexFusionData(game, pool, json(SPECIALS[game]), json(CHARTS[game]), GEMS[game] ? json(GEMS[game]) : null);
}
