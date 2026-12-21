// Route planner (docs/route-planner.js) for every game. Android checks the same fixtures in RoutePlannerParityTest.kt.
// Regenerate after a deliberate change: UPDATE_FIXTURES=1 node --test tests/route-planner.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^\uFEFF/, '');
const json = p => JSON.parse(text(p));

const planner = text('docs/planner.js');
const ctx = vm.createContext({});
vm.runInContext(`${planner.slice(0, planner.indexOf('/* ── Saved progress'))}\n${text('docs/route-planner.js').split('/* ── Screen')[0]}\nglobalThis.out = { DayPlanner, LinkAvailability, RoutePlanner };`, ctx);
const { DayPlanner, RoutePlanner } = ctx.out;

const FILES = { p3fes: 'p3fes', p3p: 'p3p_male', p3p_femc: 'p3p_femc', p3r: 'p3r', p4: 'p4+p4g', p4g: 'p4+p4g', p5: 'p5+p5r', p5r: 'p5+p5r' };
const guides = json('docs/data/guides/day_guides.json'), rules = json('docs/data/guides/link_deadlines.json');

function setup(id) {
    const game = id.split('_')[0];
    const timeline = DayPlanner.buildTimeline(guides.find(g => g.gameId === game).months, [], []);
    const links = Object.entries(json(`docs/data/social-links/${FILES[id]}_social_links.json`))
        .filter(([a, d]) => !a.startsWith('EXTRA:') && !(d['P5R Exclusive'] && game === 'p5') && !(d['P4G Exclusive'] && game === 'p4'))
        .map(([a, d]) => game === 'p5' && d['P5R Reworked'] ? [a, { ...d, Details: undefined }] : [a, d]);
    const run = (from, rankOf, options) => RoutePlanner.plan(game, from, timeline, links, rankOf,
        { rules: rules[game], protagonist: id === 'p3p_femc' ? 'FEMC' : 'MALE', ...options });
    return { game, timeline, links, run };
}
const MID = { p3: '7/10', p4: '7/12', p5: '7/13' };

test('plans are the same on the web and Android', () => {
    const line = p => ({
        visits: p.visits.map(v => `${v.date}${v.slot[0]} ${v.arcana} ${v.rank}${v.up ? '+' : ''}${v.loose ? '~' : ''}`).join('; '),
        links: p.links.map(l => `${l.arcana} ${l.reaches}/${l.goal} ${l.finish || '-'} ${l.by}`).join('; '),
        dungeon: p.dungeon.join(' '), noTime: p.noTime.join(' '), open: `${p.openDaytimes} ${p.openEvenings}`
    });
    const out = {};
    for (const id of Object.keys(FILES)) {
        const { timeline, links, run } = setup(id);
        out[id] = {
            start: line(run(timeline[0].date, () => 0, {})),
            middle: line(run(MID[id.slice(0, 2)], a => a.includes('(') ? 0 : a.length % 5, { pace: 'casual', dungeonDays: 4, skip: [links[3][0]], isPinned: a => a.startsWith('S') }))
        };
    }
    const file = 'tests/route-planner-fixtures.json';
    if (process.env.UPDATE_FIXTURES) fs.writeFileSync(path.join(ROOT, file), JSON.stringify(out, null, 1) + '\n');
    assert.deepEqual(out, json(file));
});

test('a plan never double-books, breaks a deadline or uses a taken half of the day', () => {
    for (const id of Object.keys(FILES)) {
        const { game, timeline, links, run } = setup(id);
        for (const pace of ['best', 'casual']) {
            const plan = run(timeline[0].date, () => 0, { pace });
            const used = new Set(), byDate = new Map(timeline.map(d => [d.date, d]));
            const ends = new Map(plan.links.map(l => [l.arcana, DayPlanner.ordinal(l.by)]));
            const rank = new Map();
            for (const v of plan.visits) {
                const at = `${id} ${v.date} ${v.slot} ${v.arcana}`;
                assert.ok(!used.has(v.date + v.slot), at); used.add(v.date + v.slot);
                assert.ok(DayPlanner.daySlots(byDate.get(v.date).guide)[v.slot], at);
                assert.ok(DayPlanner.ordinal(v.date) <= ends.get(v.arcana), at);
                assert.ok(v.rank >= (rank.get(v.arcana) || 0) && v.rank <= 10, at); rank.set(v.arcana, v.rank);
                const days = ctx.out.LinkAvailability.meetsOn(game, new Map(links).get(v.arcana).Details.Schedule, v.date);
                if (!v.loose && !/\(Auto\)/.test(new Map(links).get(v.arcana).Details.Schedule)) assert.notEqual(days, false, at);
            }
        }
    }
});

test('every link fits in a perfect run, apart from the one with too few days', () => {
    for (const id of Object.keys(FILES)) {
        const { timeline, run } = setup(id);
        const short = run(timeline[0].date, () => 0, {}).links.filter(l => !l.finish).map(l => l.arcana);
        assert.deepEqual([...short], id === 'p3p_femc' ? ['Fortune'] : [], id);
    }
});

test('leaving a link out, saved ranks and the last day are respected', () => {
    const { run } = setup('p5r');
    assert.ok(!run('4/18', () => 0, { skip: ['Death'] }).visits.some(v => v.arcana === 'Death'));
    assert.ok(!run('4/18', a => a === 'Death' ? 10 : 0, {}).links.some(l => l.arcana === 'Death'));
    // Ann's rank 1 is part of the story, so planning starts at rank 2
    assert.equal(run('4/18', () => 0, {}).visits.find(v => v.arcana === 'Lovers').rank, 2);
    assert.equal(run('nonsense', () => 0, {}), null);
    assert.equal(run('2/3', () => 0, {}).visits.filter(v => DayPlanner.ordinal(v.date) < DayPlanner.ordinal('2/3')).length, 0);
});
