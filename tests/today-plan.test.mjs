// Customize Today and endings (docs/today-plan.js, data/guides/endings.json). Android checks the same cases in TodayPlanTest.kt.
// Regenerate after a deliberate change: UPDATE_FIXTURES=1 node --test tests/today-plan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const json = p => JSON.parse(text(p));
const plain = v => JSON.parse(JSON.stringify(v));

const planner = text('docs/planner.js'), app = text('docs/app.js');
const store = {};
const ctx = vm.createContext({ localStorage: { getItem: k => store[k] ?? null } });
vm.runInContext(`${planner.slice(0, planner.indexOf('/* ── Saved progress'))}
const S = { game: 'p5r', settings: { p3pProtagonist: 'MALE' } };
const PLANNER_GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];
${app.slice(app.indexOf('function getSlPrefKey'), app.indexOf('function togglePinSl'))}
${app.slice(app.indexOf('function linkEntries'), app.indexOf('async function buildSocialLinksScreen'))}
const saveLocal = (k, v) => { globalThis.saved[k] = v; };
${text('docs/today-plan.js').split('/* ── Today card')[0]}
${text('docs/route-planner.js').split('/* ── Screen')[0]}
globalThis.out = { S, DayPlanner, LinkForecast, RoutePlanner, TodayPlan, linkEntries, todayPrefs, saveTodayPrefs, allTodayPrefs, restoreTodayPrefs };`, Object.assign(ctx, { saved: store }));
const { S, DayPlanner, LinkForecast, RoutePlanner, TodayPlan, linkEntries, todayPrefs, saveTodayPrefs, allTodayPrefs, restoreTodayPrefs } = ctx.out;

const FILES = { p3fes: ['p3fes'], p3p: ['p3p_male', 'p3p_femc'], p3r: ['p3r'], p4: ['p4+p4g'], p4g: ['p4+p4g'], p5: ['p5+p5r'], p5r: ['p5+p5r'] };
const linksOf = (game, file) => linkEntries(json(`docs/data/social-links/${file}_social_links.json`), game);
const endings = json('docs/data/guides/endings.json'), deadlines = json('docs/data/guides/link_deadlines.json'), guides = json('docs/data/guides/day_guides.json');

test('every ending has sources, real dates and links that exist in its game', () => {
    assert.equal(text('docs/data/guides/endings.json'), text('app/src/main/assets/data/guides/endings.json'));
    assert.deepEqual(Object.keys(endings), Object.keys(FILES));
    for (const [game, list] of Object.entries(endings)) {
        assert.equal(new Set(list.map(e => e.id)).size, list.length, game);
        assert.ok(list.some(e => e.kind === 'true') && list.some(e => e.kind === 'bad'), game);
        const dates = new Set(guides.find(g => g.gameId === game).months.flatMap(m => m.days.map(d => DayPlanner.normalize(d.date))));
        const arcana = new Set(FILES[game].flatMap(f => linksOf(game, f).map(([a]) => a)));
        for (const e of list) {
            const at = `${game} ${e.id}`;
            assert.ok(new Set(e.sources).size >= 2 && e.sources.every(s => s.startsWith('https://')), at);
            assert.ok(e.steps.length, at);
            assert.ok(!JSON.stringify(e).includes('\u2014'), at);
            assert.ok(!/adachi|akechi|maruki|marie|sae|namatame|ryoji|god|hospital|culprit/i.test(TodayPlan.endingName(e, true)), `${at}: the name gives the story away`);
            e.steps.forEach(s => assert.ok(dates.has(s.date), `${at}: ${s.date} is not in the day guide`));
            e.links.forEach(l => {
                assert.ok(arcana.has(l.arcana), `${at}: ${l.arcana}`);
                assert.ok(l.rank >= 1 && l.rank <= 10 && DayPlanner.ordinal(l.by) !== null, at);
                // One deadline per link, or the route would only see the first
                deadlines[game].targets.filter(t => t.arcana === l.arcana).forEach(t => assert.equal(t.rank, l.rank, at));
            });
        }
    }
});

test('saved settings are cleaned', () => {
    const p = TodayPlan.clean({ hidden: ['guide', 'nope', 'guide'], goals: ['Chariot', '<b>', 4], romance: 'Priestess', deadlinesOff: 7, ending: '"' });
    assert.deepEqual(plain(p), { hidden: ['guide'], goals: ['Chariot'], romance: 'Priestess', deadlinesOff: [], ending: '' });
    assert.equal(TodayPlan.count(p), 3);
    assert.equal(TodayPlan.count(TodayPlan.clean(null)), 0);
    assert.ok(!TodayPlan.shows(p, 'guide') && TodayPlan.shows(p, 'links'));
    assert.ok(TodayPlan.aims(p, 'Chariot') && TodayPlan.aims(p, 'Priestess') && !TodayPlan.aims(p, 'Star'));
});

test('settings are kept per game and per P3P protagonist, and survive a backup', () => {
    saveTodayPrefs({ ending: 'true' });
    S.game = 'p3p'; saveTodayPrefs({ goals: ['Star'] });
    S.settings.p3pProtagonist = 'FEMC';
    assert.deepEqual(plain(todayPrefs().goals), []);
    const backup = plain(allTodayPrefs());
    assert.deepEqual(Object.keys(backup).sort(), ['p3p_male_today', 'p5r_today']);
    store.today_prefs = JSON.stringify({ p4_today: { ending: 'bad_12_3' }, p5r_today: { ending: 'normal' } });
    assert.equal(restoreTodayPrefs({ ...backup, junk: { ending: 'x' }, p4g_today: 'broken' }), 2);
    assert.deepEqual(plain(Object.entries(allTodayPrefs()).map(([k, v]) => [k, v.ending])), [['p3p_male_today', ''], ['p4_today', 'bad_12_3'], ['p5r_today', 'true']]);
    assert.deepEqual([null, [], 'x', undefined].map(restoreTodayPrefs), [0, 0, 0, 0]);
    store.today_prefs = '{broken';
    S.game = 'p5r'; S.settings.p3pProtagonist = 'MALE';
    assert.equal(todayPrefs().ending, '');
});

test('rules and views are the same on the web and Android', () => {
    const cases = {
        romance: Object.fromEntries(Object.entries(FILES).flatMap(([g, files]) => files.map(f => [`${g} ${f}`, TodayPlan.romanceArcana(linksOf(g, f))]))),
        plannable: Object.fromEntries(Object.entries(FILES).flatMap(([g, files]) => files.map(f => [`${g} ${f}`, TodayPlan.plannable(linksOf(g, f)).map(([a]) => a).join(' | ')]))),
        endings: Object.fromEntries(Object.entries(endings).flatMap(([g, list]) => list.map(e => {
            const from = e.steps[0].date;
            return [`${g} ${e.id}`, {
                targets: TodayPlan.rules(deadlines[g], e).targets.map(t => `${t.arcana} ${t.rank} ${t.by} ${t.why}${t.continues ? ' +' : ''}`),
                steps: TodayPlan.endingSteps(e, from).map(s => s.date),
                needs: e.links.flatMap(l => [[0, l.by], [l.rank, l.by], [2, '12/30']].map(([r, d]) => TodayPlan.endingNeed(l, r, d).text)),
                names: [TodayPlan.endingName(e, false), TodayPlan.endingName(e, true)],
                shown: TodayPlan.visible(['Star', 'Councillor', 'Jester', 'Moon', 'Sun'], TodayPlan.clean({ goals: ['Star'], romance: 'Moon' }), a => a === 'Sun', e, 'MALE')
            }];
        })))
    };
    const file = 'tests/today-plan-cases.json';
    if (process.env.UPDATE_FIXTURES) fs.writeFileSync(path.join(ROOT, file), JSON.stringify(cases, null, 1) + '\n');
    assert.deepEqual(plain(cases), json(file));
    assert.equal(cases.romance['p5r p5+p5r'].length, 10);
    assert.deepEqual(plain(cases.romance['p3p p3p_femc']), ['Justice', 'Fortune', 'Star'], 'a line about romance manga is not a romance');
    assert.ok(cases.romance['p4g p4+p4g'].includes('Sun (Band)'));
});

test('an ending adds its deadlines, keeps the earlier date and can not be muted', () => {
    const base = { lastDay: '2/1', targets: [{ arcana: 'Justice', rank: 8, by: '11/18', why: 'x' }, { arcana: 'Faith', rank: 5, by: '12/17', why: 'y', continues: true }] };
    const ending = { id: 'a', links: [{ arcana: 'Justice', rank: 8, by: '11/17' }, { arcana: 'Faith', rank: 5, by: '12/22' }, { arcana: 'Star', rank: 3, by: '9/1' }] };
    assert.deepEqual(plain(TodayPlan.rules(base, ending).targets), [
        { arcana: 'Justice', rank: 8, by: '11/17', why: 'Needed for your ending' }, base.targets[1], { arcana: 'Star', rank: 3, by: '9/1', why: 'Needed for your ending' }]);
    assert.equal(base.targets[0].by, '11/18');
    assert.equal(TodayPlan.rules(null, ending), null);
    const p = TodayPlan.clean({ deadlinesOff: base.targets.map(TodayPlan.targetKey) });
    const found = [{ arcana: 'Justice', goal: 8, by: '11/18' }, { arcana: 'Justice', goal: 10, by: '2/1' }, { arcana: 'Faith', goal: 5, by: '12/17' }];
    assert.deepEqual(plain(TodayPlan.warnings(found, p, base, null, 'MALE')), [found[1]]);
    assert.equal(TodayPlan.warnings(found, p, base, ending, 'MALE').length, 3);
    assert.equal(TodayPlan.warnings(found, TodayPlan.clean(null), base, null, 'MALE').length, 3);
});

test('endings and goals show only for the right protagonist, and an old goal can not empty Today', () => {
    const all = [{ id: 'a' }, { id: 'b', protagonist: 'FEMC' }];
    assert.deepEqual(plain(TodayPlan.endings(all, 'MALE').map(e => e.id)), ['a']);
    assert.equal(TodayPlan.chosenEnding(all, { ending: 'b' }, 'MALE'), null);
    const names = ['Star', 'Moon'], none = () => false;
    assert.deepEqual(plain(TodayPlan.visible(names, TodayPlan.clean({ goals: ['Gone'] }), none, null, 'MALE')), names);
    assert.deepEqual(plain(TodayPlan.visible(names, TodayPlan.clean({ goals: ['Moon'] }), none, null, 'MALE')), ['Moon']);
});

test('the route finishes the ending first when time is short', () => {
    const timeline = DayPlanner.buildTimeline(guides.find(g => g.gameId === 'p5r').months, [], []);
    const links = linksOf('p5r', 'p5+p5r'), ending = endings.p5r.find(e => e.id === 'true_akechi');
    const needed = ending.links.map(l => l.arcana);
    const rules = TodayPlan.rules(deadlines.p5r, ending);
    const plan = RoutePlanner.plan('p5r', '4/18', timeline, links, () => 0, { rules, protagonist: 'MALE', isPinned: a => needed.includes(a), pace: 'casual', dungeonDays: 4 });
    ending.links.forEach(l => {
        const done = plan.links.find(x => x.arcana === l.arcana);
        assert.ok(done.finish && DayPlanner.ordinal(done.finish) <= DayPlanner.ordinal(l.by), `${l.arcana} ${done.finish}`);
    });
    const jester = RoutePlanner.plan('p4g', '10/31', DayPlanner.buildTimeline(guides.find(g => g.gameId === 'p4g').months, [], []), linksOf('p4g', 'p4+p4g'), () => 5,
        { rules: TodayPlan.rules(deadlines.p4g, endings.p4g.find(e => e.id === 'accomplice')), protagonist: 'MALE' }).links.find(l => l.arcana === 'Jester');
    assert.ok(!jester || jester.by === '10/31', 'the earlier date reaches the route');
    const warned = LinkForecast.forDay('p5r', '10/20', timeline, links, () => 0, a => needed.includes(a), rules, 'MALE').map(f => f.arcana);
    needed.forEach(a => assert.ok(warned.includes(a), a));
});
