// Runs the web app's own code against shared fixtures. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const json = p => JSON.parse(text(p));
const app = text('docs/app.js');
const fixtures = json('tests/fusion-fixtures.json');
const GAMES = {
    p3fes: ['persona3/personas', 'p3-fusion-chart', 'p3-special'],
    p3p: ['persona3/portable_personas', 'p3p-fusion-chart', 'p3-special'],
    p3r: ['persona3/reload_personas', 'p3r-fusion-chart', 'p3r-special'],
    p4: ['persona4/personas', 'p4-base-fusion-chart', 'p4-special'],
    p4g: ['persona4/golden_personas', 'p4-fusion-chart', 'p4-special'],
    p5: ['persona5/personas', 'p5-base-fusion-chart', 'p5-special', 'p5-gem-chart'],
    p5r: ['persona5/royal_personas', 'p5-fusion-chart', 'p5r-special', 'p5r-gem-chart']
};

function section(from, to) {
    const a = app.indexOf(from), b = app.indexOf(to, a);
    assert.ok(a >= 0 && b > a, `app.js no longer contains "${from}" before "${to}"`);
    return app.slice(a, b);
}
function run(code, names) {
    const ctx = vm.createContext({});
    vm.runInContext(`${code}\nglobalThis.out = { ${names} };`, ctx);
    return ctx.out;
}

const engine = run(
    'const S = { fusion: {}, game: "" }; const IS_TRIANGULAR = { p3r: true, p5: true, p5r: true };\n' +
    section('const fusionLevel', 'function calcForwardFusionsFromWeb'),
    'S, indexFusionData, fusePairWeb, fuseTriangleWeb, calcFusionRecipes'
);
const AIGIS = ['persona3/aigis_personas', 'p3r-fusion-chart', 'p3r-special'];
function loadGame(id) {
    const [p, c, s, g] = GAMES[id] || AIGIS;
    const personas = json(`docs/data/${p}.json`);
    Object.entries(personas).forEach(([name, v]) => { v.name = name; });
    engine.S.game = id.split('_')[0];
    engine.S.fusion = engine.indexFusionData(personas, json(`docs/data/special-fusions/${s}.json`),
        json(`docs/data/fusion-charts/${c}.json`), g ? json(`docs/data/fusion-charts/${g}.json`) : null);
    return personas;
}

for (const id of [...Object.keys(GAMES), 'p3r_aigis']) {
    test(`${id} fusion matches the fixtures`, () => {
        loadGame(id);
        for (const [a, b, want] of fixtures[id].pairs) {
            assert.equal(engine.fusePairWeb(a, b) || '', want, `${a} + ${b}`);
            assert.equal(engine.fusePairWeb(b, a) || '', want, `${b} + ${a}`);
        }
        for (const [a, b, c, want] of fixtures[id].trios) {
            assert.equal(engine.fuseTriangleWeb([a, b, c]) || '', want, `${a} + ${b} + ${c}`);
        }
    });
}

test('treasure demons change rank instead of fusing normally', () => {
    loadGame('p5r');
    assert.equal(engine.fusePairWeb('Regent', 'Jack Frost'), 'Nekomata');
});

test('every reverse recipe really produces its Persona', () => {
    const personas = loadGame('p5r');
    const special = json('docs/data/special-fusions/p5r-special.json');
    let checked = 0;
    for (const name of Object.keys(personas).filter((n, i) => i % 12 === 0 && !(n in special))) {
        for (const r of engine.calcFusionRecipes(name).slice(0, 20)) {
            const [a, b] = Array.from(r.personas || r.ingredients || r).map(p => p.name || p);
            assert.equal(engine.fusePairWeb(a, b), name, `${a} + ${b}`);
            checked++;
        }
    }
    assert.ok(checked > 50);
});

const safety = run(
    'const PERSONA_PATHS = { p3r: "x", p5r: "x", p5: "x" }; const inferSeriesForGame = g => g.slice(0, 2);\n' +
    section('const UNSAFE_TEXT', 'async function exportWebBackup') +
    section('function esc(s)', '/* ── Fusion Calculator') +
    section('function requestKey', 'async function getGameRequestsPool'),
    'plainTextSet, cleanRecents, cleanSettings, parseBackupFavoriteToWebKey, esc, requestKey, requestsForGame, markAigis'
);

test('backup values cannot carry markup or unknown games', () => {
    const bad = '<img src=x onerror=alert(1)>';
    assert.equal(safety.parseBackupFavoriteToWebKey(`p5r_${bad}`), null);
    assert.equal(safety.parseBackupFavoriteToWebKey({ gameId: 'p5r', personaName: bad }), null);
    assert.equal(safety.parseBackupFavoriteToWebKey({ gameId: bad, personaName: 'Arsene' }), null);
    assert.equal(safety.parseBackupFavoriteToWebKey('p5_p5r_Arsene'), 'p5r_Arsene');
    assert.equal(safety.cleanRecents([{ gameId: 'p5r', name: bad }, { gameId: bad, name: 'Arsene' }]).length, 0);
    assert.equal(safety.cleanRecents([{ gameId: 'p5r', name: 'Arsene', seriesId: bad }])[0].seriesId, 'p5');
    const settings = safety.cleanSettings({ vhUrl: 'javascript:alert(1)', defaultGame_p5: bad, p3pProtagonist: bad, noSpoilersMode: true });
    assert.deepEqual({ ...settings }, { noSpoilersMode: true });
    assert.deepEqual([...safety.plainTextSet(['p5r_Arsene', bad, 7])], ['p5r_Arsene']);
});

test('an enemy that shares a Persona\'s name has its own favourite', async () => {
    const saved = {};
    const fav = run(
        'const S = { game: "p5r", favorites: new Set(["p5r_Arsene", "p5r_Beguiling Girl", "p5r_Garuda"]), rawData: { personas_p5r: { Arsene: {}, Garuda: {} }, enemies_p5r: { Garuda: {}, "Beguiling Girl": {} } } };\n' +
        'const localStorage = { getItem: k => saved[k] ?? null }; const saved = {};\n' +
        'const saveLocal = (k, v) => { saved[k] = v; }; const isKnownGame = g => g === "p5r";\n' +
        'const ensureGamePersonasLoaded = async () => {}, ensureGameEnemiesLoaded = async () => {};\n' +
        section('const ENEMY_FAV', '// Backup files and stored data are untrusted'),
        'S, saved, isFavorite, favKeyFor, splitWebFavoriteKey, typeOldFavorites'
    );
    // Before the move, an old heart counts for an enemy unless a Persona has the name
    assert.equal(fav.isFavorite('enemy', 'Beguiling Girl'), true);
    assert.equal(fav.isFavorite('enemy', 'Garuda'), false);
    assert.equal(fav.isFavorite('persona', 'Garuda'), true);
    await fav.typeOldFavorites();
    assert.deepEqual([...fav.S.favorites].sort(), ['p5r_Arsene', 'p5r_Garuda', 'p5r_enemy:Beguiling Girl']);
    assert.equal(fav.saved.favs_typed, '1');
    fav.S.favorites.add(fav.favKeyFor('enemy', 'Garuda'));
    assert.equal(fav.isFavorite('enemy', 'Garuda'), true);
    assert.deepEqual({ ...fav.splitWebFavoriteKey('p5r_enemy:Garuda') }, { gameId: 'p5r', name: 'Garuda', enemy: true });
    assert.deepEqual({ ...fav.splitWebFavoriteKey('p5r_Garuda') }, { gameId: 'p5r', name: 'Garuda', enemy: false });
});

test('esc keeps a value inside its quoted handler argument', () => {
    const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    for (const v of ['Hermit\'s "Oath"', "a');alert(1);('", '\\', "\\');x('", 'Emperor & Empress', 'line\nbreak']) {
        assert.ok(!/["<>]/.test(safety.esc(v)));
        assert.equal(vm.runInNewContext(`'${decode(safety.esc(v))}'`), v.replace(/\n/g, ' '));
    }
});

test('P3R and Episode Aigis request ticks are separate', () => {
    const main = json('docs/data/requests/p3r_requests.json');
    const aigis = [...safety.markAigis(json('docs/data/requests/aigis_requests.json'))];
    const keys = [...main, ...aigis].map(r => safety.requestKey('p3r', r));
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(safety.requestKey('p3r', { id: '5' }), 'p3r_req_5', 'existing saved ticks must keep their key');
});

test('each Persona 5 version has its own negotiation list, without bosses', () => {
    const nego = json('docs/data/negotiation/negotiation_data.json').p5;
    for (const [game, key, personas] of [['p5', 'shadows_p5', 'persona5/personas'], ['p5r', 'shadows', 'persona5/royal_personas']]) {
        const foes = json(`docs/data/enemies/${game}_enemies.json`);
        const compendium = json(`docs/data/${personas}.json`);
        const talkable = foes.filter(e => !e.isBoss && !e.isMiniBoss);
        assert.deepEqual(nego[key].map(s => s.name).sort(), talkable.map(e => e.name).sort(), `${game}: exactly the shadows you can talk to`);
        for (const s of nego[key]) {
            const kind = nego.personality_matrix[s.personality];
            assert.ok(kind, `${game} ${s.name}: unknown personality ${s.personality}`);
            assert.deepEqual([s.best, s.ok, s.bad], [kind.best_type, kind.ok_type, kind.bad_type], `${game} ${s.name}: answers match its personality`);
            assert.equal(s.persona_name, talkable.find(e => e.name === s.name).persona_name, `${game} ${s.name}: Persona matches the enemy list`);
            assert.ok(compendium[s.persona_name], `${game} ${s.name}: ${s.persona_name} is in this game's compendium`);
        }
    }
    // The website and the Android screen both pick the list by game
    assert.match(app, /S\.game === 'p5' \? p5\?\.shadows_p5 : p5\?\.shadows/);
    assert.match(text('app/src/main/java/com/persona/companion/ui/screens/NegotiationGuideScreen.kt'), /gameId == "p5" && p5\.has\("shadows_p5"\)/);
});

test('every Persona 5 request opens an enemy that exists', () => {
    for (const id of ['p5', 'p5r']) {
        const names = new Set(json(`docs/data/enemies/${id}_enemies.json`).map(e => e.name));
        const list = [...safety.requestsForGame(json('docs/data/requests/p5r_requests.json'), id)];
        assert.equal(list.length, id === 'p5' ? 26 : 33);
        for (const r of list) for (const n of r.target_enemy.split('|')) assert.ok(names.has(n), `${id} ${r.name}: ${n}`);
    }
});

test('the spoiler reveal does not depend on variables from the rendering code', () => {
    assert.ok(!/onclick="[^"]*renderEnemies\(data/.test(app));
    assert.match(app, /function revealSpoiler\(name\)/);
});

test('web build numbers and offline file lists agree', () => {
    const html = text('docs/index.html'), sw = text('docs/sw.js');
    const v = app.match(/APP_BUILD_VERSION = '(\d+)'/)[1];
    assert.equal(sw.match(/persona-companion-v(\d+)/)[1], v);
    assert.equal(html.match(/CURRENT_VER = '(\d+)'/)[1], v);
    for (const m of [...html.matchAll(/\?v=(\d+)/g), ...sw.matchAll(/\?v=(\d+)/g)]) assert.equal(m[1], v);
    const precache = [...sw.match(/PRECACHE_URLS = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
    const shell = [...app.match(/OFFLINE_SHELL = \[(.*?)\];/)[1].matchAll(/['`]([^'`]+)['`]/g)].map(m => m[1].replace('${APP_BUILD_VERSION}', v));
    assert.deepEqual(shell, precache);
});

test('app.js and planner.js share no top-level names', () => {
    const names = s => [...s.matchAll(/^(?:const|let|class|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
    const taken = new Set(names(app));
    assert.deepEqual(names(text('docs/planner.js')).filter(n => taken.has(n)), []);
});

test('web and Android share the same enemy, request and fusion data', () => {
    for (const dir of ['enemies', 'fusion-charts', 'special-fusions', 'requests']) {
        for (const f of fs.readdirSync(path.join(ROOT, 'docs/data', dir))) {
            assert.deepEqual(json(`docs/data/${dir}/${f}`), json(`app/src/main/assets/data/${dir}/${f}`), `${dir}/${f}`);
        }
    }
});

test('Persona resistances use only the known codes', () => {
    // w weak, s resist, n null, r repel, d drain. A capital S once marked "normal, but instant kills land half as often"
    // in the Persona 4 files, and every screen read it as Resist.
    for (const [game, [personas]] of [...Object.entries(GAMES), ['aigis', AIGIS]]) {
        for (const [name, p] of Object.entries(json(`docs/data/${personas}.json`))) {
            assert.match(p.resists, /^[-wsnrd]+$/, `${game} ${name}: ${p.resists}`);
        }
    }
});

test('every enemy has HP and a valid resist string', () => {
    for (const id of Object.keys(GAMES)) {
        const size = { p3: 10, p4: 8, p5: 10 }[id.slice(0, 2)];
        for (const e of json(`docs/data/enemies/${id}_enemies.json`)) {
            const sum = l => (l || []).reduce((t, x) => t + (x.hp || 0), 0);
            assert.ok(e.hp || sum(e.phases) || sum(e.parts), `${id} ${e.name} has no HP`);
            for (const x of [e, ...(e.parts || []), ...(e.phases || [])]) {
                assert.match(x.resists, new RegExp(`^[-rspdnw]{${size}}$`), `${id} ${e.name} / ${x.name}`);
            }
        }
    }
});

test('every local link on the home page leads to a file', () => {
    for (const [, href] of text('docs/index.html').matchAll(/<a [^>]*href="([^"#:]+)"/g)) {
        const file = path.join(ROOT, 'docs', href.endsWith('/') && !/\.\w+\/$/.test(href) ? href + 'index.html' : href);
        assert.ok(!href.endsWith('.html/') && fs.existsSync(file), href);
    }
});

const planner = text('docs/planner.js');
const forecast = (() => {
    const code = planner.slice(planner.indexOf('const DayPlanner'), planner.indexOf('/* ── Saved progress'));
    return run(code, 'DayPlanner, LinkAvailability, LinkForecast');
})();

test('Today warns about links that can no longer be finished', () => {
    const rules = json('docs/data/guides/link_deadlines.json');
    const months = json('docs/data/guides/day_guides.json').find(g => g.gameId === 'p5r').months;
    const timeline = forecast.DayPlanner.buildTimeline(months, [], []);
    const links = Object.entries(json('docs/data/social-links/p5+p5r_social_links.json')).filter(([a]) => !a.startsWith('EXTRA:'));
    const at = (date, ranks) => Object.fromEntries([...forecast.LinkForecast.forDay('p5r', date, timeline, links, a => ranks[a] || 0, () => false, rules.p5r, 'MALE')].map(f => [f.arcana, f.status]));
    assert.equal(at('11/10', { Councillor: 2 }).Councillor, 'out');
    assert.equal(at('10/10', { Councillor: 8 }).Councillor, 'ok');
    assert.equal(at('11/20', { Councillor: 8 }).Councillor, 'missed');
    assert.equal(at('11/20', { Councillor: 9 }).Councillor, undefined);
    assert.equal(at('5/1', { Tower: 1 }).Tower, undefined);
    assert.equal(at('1/30', { Tower: 2 }).Tower, 'out');
    assert.equal(at('1/30', { Strength: 2 }).Strength, undefined, 'links without a day cost are left out');
});

test('link deadlines name real links and dates', () => {
    const files = { p3fes: 'p3fes', p3p: 'p3p_femc', p3r: 'p3r', p4: 'p4+p4g', p4g: 'p4+p4g', p5: 'p5+p5r', p5r: 'p5+p5r' };
    for (const [id, r] of Object.entries(json('docs/data/guides/link_deadlines.json'))) {
        const links = json(`docs/data/social-links/${files[id]}_social_links.json`);
        assert.ok(forecast.DayPlanner.ordinal(r.lastDay));
        for (const t of r.targets) {
            assert.ok(links[t.arcana]?.Details, `${id} ${t.arcana}`);
            assert.ok(forecast.DayPlanner.ordinal(t.by) && t.rank >= 1 && t.rank <= 10);
        }
    }
    assert.deepEqual(json('docs/data/guides/link_deadlines.json'), json('app/src/main/assets/data/guides/link_deadlines.json'));
});

test('Episode Aigis has the same Personas with its own levels and skills', () => {
    const main = json('docs/data/persona3/reload_personas.json'), aigis = json('docs/data/persona3/aigis_personas.json');
    assert.deepEqual(Object.keys(aigis), Object.keys(main));
    assert.equal(aigis.Orpheus.level, 25);
    assert.equal(aigis.Alice.skills['Growth 2'], 0.4);
    assert.ok(!Object.values(aigis).some(p => /Social Link|Teammate/.test(p.unlock || '')));
    const skills = new Set(Object.values(json('docs/data/skills/p3r_skills.json')).map(s => s.name));
    for (const [n, p] of Object.entries(aigis)) for (const s of Object.keys(p.skills)) assert.ok(skills.has(s), `${n}: ${s}`);
    assert.deepEqual(aigis, json('app/src/main/assets/data/persona3/aigis_personas.json'));
});

test('every function called from markup exists', () => {
    const scripts = [...text('docs/index.html').matchAll(/<script src="([\w-]+\.js)\?/g)].map(m => m[1]);
    assert.ok(scripts.includes('app.js') && scripts.includes('fusion-list.js'));
    const files = scripts.map(f => text(`docs/${f}`)).join('\n');
    const defined = new Set([...files.matchAll(/(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/g)].map(m => m[1]));
    const handlers = (files + text('docs/index.html')).matchAll(/\bon(?:click|input|change|submit|error|keydown)="([^"]*)"/g);
    const called = new Set([...handlers].flatMap(m => [...m[1].matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)\(/g)].map(c => c[1])));
    const inTemplates = [...files.matchAll(/`([A-Za-z_$][\w$]*)\('\$\{/g)].map(m => m[1]);
    const missing = [...called, ...inTemplates].filter(n => !defined.has(n) && !(n in globalThis) && n !== 'if');
    assert.deepEqual(missing, []);
});

test('the arcana filter lists exactly the arcana each game has', () => {
    const pick = name => vm.runInNewContext(`(${app.match(new RegExp(`const ${name} = ([\[{][^;]+);`))[1]})`);
    const base = pick('ARCANA'), extra = pick('EXTRA_ARCANA');
    const files = { p3fes: 'persona3/personas', p3p: 'persona3/portable_personas', p3r: 'persona3/reload_personas', p4: 'persona4/personas', p4g: 'persona4/golden_personas', p5: 'persona5/personas', p5r: 'persona5/royal_personas' };
    for (const [game, file] of Object.entries(files)) {
        const used = new Set(Object.values(JSON.parse(text(`docs/data/${file}.json`))).map(p => p.arcana || p.race));
        assert.deepEqual([...used].sort(), [...base, ...(extra[game] || [])].sort(), game);
    }
});

test('whole-game calendar filters and counts match the shared fixtures', () => {
    // Regenerate after a deliberate change: UPDATE_FIXTURES=1 node --test tests/web.test.mjs
    const P = forecast.DayPlanner;
    const guides = json('docs/data/guides/day_guides.json');
    const out = {};
    for (const g of guides) {
        const timeline = P.buildTimeline(g.months, [], []);
        const from = timeline[Math.floor(timeline.length / 2)].date;
        const counts = {};
        for (const m of g.months) {
            const cells = P.monthGrid(g.gameId, m.month, timeline);
            counts[m.month] = Object.fromEntries(P.CALENDAR_FILTERS.map(f => [f, cells.filter(c => P.matchesFilter(c, f)).length]));
        }
        out[g.gameId] = { from, whole: P.calendarSummary(timeline, null), fromDay: P.calendarSummary(timeline, from), counts };
    }
    const file = 'tests/calendar-fixtures.json';
    if (process.env.UPDATE_FIXTURES) fs.writeFileSync(path.join(ROOT, file), JSON.stringify(out, null, 2) + '\n');
    assert.deepEqual(JSON.parse(JSON.stringify(out)), json(file));
    for (const [id, g] of Object.entries(out)) {
        assert.ok(g.fromDay.daysLeft < g.whole.daysLeft, id);
        assert.ok(g.whole.freeDays > 0 && g.whole.deadlines > 0, id);
    }
});

test('schedules follow the calendar and the edition, the same on the web and the server', async () => {
    // LinkScheduleTest.kt reads the same cases, which come from day-by-day routes and first-hand logs
    const { LinkAvailability } = await import('../platform/core/src/planner.js');
    for (const c of json('tests/schedule-cases.json')) {
        const schedule = json(`docs/data/social-links/${c.file}_social_links.json`)[c.arcana].Details.Schedule;
        const id = `${c.game} ${c.arcana} ${c.date}`;
        assert.equal(forecast.LinkAvailability.meetsOn(c.game, schedule, c.date), c.meets, id);
        assert.equal(LinkAvailability.meetsOn(c.game, schedule, c.date), c.meets, `server ${id}`);
    }
    // Persona 4 and Golden share a file, but each game shows only its own days
    const both = 'Mon, Fri. Golden: Mon, Thu';
    for (const rules of [forecast.LinkAvailability, LinkAvailability]) {
        assert.equal(rules.editionOf('p4', both), 'Mon, Fri');
        assert.equal(rules.editionOf('p4g', both), 'Mon, Thu');
        assert.equal(rules.editionOf('p5r', 'Tue'), 'Tue');
    }
});

test('daytime and evening are kept apart on every guide day, the same on the web, server and Android', async () => {
    // Regenerate after a deliberate change: UPDATE_FIXTURES=1 node --test tests/web.test.mjs
    const { DaySlots } = await import('../platform/core/src/planner.js');
    const P = forecast.DayPlanner;
    const files = { p3fes: 'p3fes', p3p: 'p3p_male', p3r: 'p3r', p4: 'p4+p4g', p4g: 'p4+p4g', p5: 'p5+p5r', p5r: 'p5+p5r' };
    const guides = json('docs/data/guides/day_guides.json');
    assert.deepEqual(guides, json('app/src/main/assets/data/guides/day_guides.json'));
    const out = {};
    for (const g of guides) {
        const timeline = P.buildTimeline(g.months, [], []);
        const links = Object.entries(json(`docs/data/social-links/${files[g.gameId]}_social_links.json`)).filter(([, d]) => d?.Details);
        out[g.gameId] = {};
        for (const day of timeline.filter(d => d.guide)) {
            const id = `${g.gameId} ${day.date}`;
            assert.ok([undefined, 'both', 'day', 'evening', 'none'].includes(day.guide.free), id);
            const slots = P.daySlots(day.guide);
            assert.deepEqual({ ...slots }, DaySlots.of(day.guide), id);
            assert.equal(P.slotText(day.guide), DaySlots.text(day.guide), id);
            const shown = forecast.LinkAvailability.forDay(g.gameId, day, timeline, links, () => 1, () => false);
            if (!slots.evening) assert.ok(!shown.some(o => o.time === 'Evening'), id);
            if (!slots.daytime) assert.ok(!shown.some(o => o.time === 'Daytime'), id);
            out[g.gameId][day.date] = `${slots.known ? '' : '?'}${slots.daytime ? 'D' : '-'}${slots.evening ? 'E' : '-'} ${shown.length}`;
        }
    }
    const file = 'tests/day-slots-fixtures.json';
    if (process.env.UPDATE_FIXTURES) fs.writeFileSync(path.join(ROOT, file), JSON.stringify(out, null, 1) + '\n');
    assert.deepEqual(out, json(file));
    // A story day with a free evening, a full moon, and a day with nothing free
    assert.match(out.p5r['8/25'], /^-E [1-9]/);
    assert.match(out.p3r['7/7'], /^D- [1-9]/);
    assert.match(out.p4g['5/14'], /^-- 0/);
});

test('short links open the game they name, also where a series has the same id', () => {
    const opened = [];
    const S = { screen: 'home' };
    const ctx = vm.createContext({ S, opened, window: { innerWidth: 400 }, sessionStorage: { removeItem() {}, getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {} },
        navigate: to => opened.push(to), openPersonaLink: (sec, name) => { opened.push(`${S.game}/${sec}/${name}`); return true; }, switchGame: id => { S.game = id; } });
    const series = section('const SERIES = [', '\n];') + '\n];';
    vm.runInContext(series.replace('const SERIES', 'var SERIES') + '\n' + section('function applyHash(', '\n}\n') + '\n}\n', ctx);
    for (const link of ['p5/personas/Arsene', 'p4/fusion/Izanagi', 'p5r/personas/Arsene']) {
        opened.length = 0;
        ctx.applyHash('#' + link);
        assert.equal(opened.at(-1), link);
    }
});

test('the offline list names every file the way the browser asks for it', () => {
    const listed = new Set(json('docs/offline-files.json').files.map(([f]) => f));
    const wanted = [...new Set([...app.matchAll(/['"`](?:\.\/)?(data\/[\w+./-]+\.json)['"`]/g)].map(m => new URL(m[1], 'https://x/').pathname.slice(1)))];
    assert.ok(wanted.some(f => f.includes('+')) && wanted.length > 30);
    assert.deepEqual(wanted.filter(f => !listed.has(f)), []);
});

test('quests with the same number are ticked for one giver only, and older ticks still count', () => {
    const quests = json('docs/data/guides/quest_guides.json');
    const S = { game: 'p4g', guidesData: { quest: quests }, completedRequests: new Set() };
    const code = section('function requestKey(', 'function markAigis(') + section('const CHECKLIST_GIVERS', 'function toggleQuestDone(') + section('function toggleQuestDone(', '\n    saveLocal(') + '\n}\nthis.done = isQuestDone; this.toggle = toggleQuestDone;';
    const ctx = vm.createContext({ S });
    vm.runInContext(code, ctx);
    const givers = quests.filter(g => g.gameId === 'p4g' && g.quests.some(q => String(q.id) === '1') && g.giver !== 'Inaba Residents');
    assert.ok(givers.length > 1);
    const done = () => givers.filter(g => ctx.done({ ...g.quests.find(q => String(q.id) === '1'), giverName: g.giver })).map(g => g.giver);
    ctx.toggle(givers[0].giver, '1');
    assert.deepEqual(done(), [givers[0].giver]);
    assert.ok([...S.completedRequests].every(k => k.startsWith('p4g_quest_')));
    S.completedRequests = new Set(['p4g_quest_1']);
    assert.equal(done().length, givers.length);
    ctx.toggle(givers[0].giver, '1');
    assert.deepEqual(done(), givers.slice(1).map(g => g.giver));

    // Inaba's quests are the request checklist, so both show the same tick
    S.completedRequests = new Set(['p4g_req_2']);
    const inaba = id => ctx.done({ id, giverName: 'Inaba Residents' });
    assert.ok(inaba('2') && !inaba('3'));
    ctx.toggle('Inaba Residents', '3'); ctx.toggle('Inaba Residents', '2');
    assert.deepEqual([...S.completedRequests], ['p4g_req_3']);
    S.completedRequests = new Set(['p4g_quest_Inaba Residents:4']);
    assert.ok(inaba('4'));
    ctx.toggle('Inaba Residents', '4');
    assert.equal(S.completedRequests.size, 0);
});

test('quests that share the request checklist have the same numbers there', () => {
    const files = { p5: 'p5r' };
    const shared = json('docs/data/guides/quest_guides.json').filter(g => ['Elizabeth', 'Theodore', 'Inaba Residents', 'Mementos Targets'].includes(g.giver));
    assert.equal(shared.length, 8);
    for (const g of shared) {
        const ids = new Set(json(`docs/data/requests/${files[g.gameId] || g.gameId}_requests.json`).filter(r => g.gameId !== 'p5' || !r.royalOnly).map(r => String(r.id)));
        assert.deepEqual(g.quests.filter(q => !ids.has(String(q.id))).map(q => q.id), [], `${g.gameId} ${g.giver}`);
    }
});

test('every script on the page can load', () => {
    const files = [...text('docs/index.html').matchAll(/<script[^>]*\ssrc="([^":?]+\.js)/g)].map(m => 'docs/' + m[1]);
    assert.ok(files.includes('docs/app.js') && files.includes('docs/dungeons.js'));
    for (const f of [...files, 'docs/sw.js']) assert.doesNotThrow(() => new vm.Script(text(f), { filename: f }), f);
    // They share one global scope, so the same const in two files stops the second one
    assert.doesNotThrow(() => new vm.Script(files.map(text).join('\n;\n')), 'a name is declared in two files');
});

// The same cases as SearchTextTest.kt
test('list searches ignore punctuation, accents and word order', () => {
    const ctx = vm.createContext({});
    vm.runInContext(section('function foldText(', 'function renderGlobalSearchResults(') + '\nthis.match = textMatch;', ctx);
    for (const [query, name, expected] of [
        ['queens', "Queen's Necklace", true], ['jack o', "Jack-o'-Lantern", true], ['jackfrost', 'Jack Frost', true],
        ['cu chulainn', 'Cú Chulainn', true], ['queen’s', "Queen's Necklace", true], ['frost black', 'Black Frost', true],
        ['  Agi ', 'Agidyne', true], ['', 'Agidyne', true], ['frost fire', 'Black Frost', false], ['t o', 'Black Frost', false]
    ]) assert.equal(ctx.match(query, name), expected, `${query} / ${name}`);
    assert.equal(ctx.match('agi magician', 'Agidyne', 'Magician'), true);
    assert.equal(ctx.match('theart', 'Agi', 'the arts'), false);
});
