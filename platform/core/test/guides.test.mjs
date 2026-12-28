// Social stats, dungeon guides and endings. The case files in tests/ are shared with the website and the Android app.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DungeonGuide, SocialStats, VALID_GAMES, createMemoryVaultStore, createPersonaToolkit, createVaultService } from '../src/index.js';
import { createFsDataLoader } from '../src/node.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const shared = name => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', name), 'utf8').replace(/^\uFEFF/, ''));
const dataLoader = createFsDataLoader(path.join(ROOT, 'docs/data'));
const setup = () => createPersonaToolkit({ dataLoader, vaultService: createVaultService(createMemoryVaultStore()) });
/** What a client receives: fields that are undefined are not sent. */
const sent = v => JSON.parse(JSON.stringify(v));

async function player(progress) {
  const toolkit = setup();
  const { syncKey, ...saved } = await toolkit.callTool('update_progress', { createIfMissing: true, ...progress });
  assert.ok(saved.ok);
  return { saved: sent(saved), call: async (tool, args) => sent(await toolkit.callTool(tool, { syncKey, ...args })) };
}

test('stat needs read the same as on the website and Android', async () => {
  for (const c of shared('social-stats-cases.json').cases) {
    const guide = await dataLoader.getSocialStats(c.game, { femc: c.guide === 'p3p_femc' });
    const at = JSON.stringify(c);
    assert.equal(SocialStats.nextNeed(guide, c.saved, c.game, c.link, c.rank), c.list || '', at);
    assert.equal(SocialStats.blockedToday(guide, c.saved, c.game, c.link, c.rank), c.today || '', at);
  }
});

test('dungeon enemies, best elements, dates and ticks match the website and Android', async () => {
  const lists = {};
  for (const game of VALID_GAMES) lists[game] = { dungeons: await dataLoader.getDungeons(game), enemies: await dataLoader.getEnemies(game) };
  const fixtures = shared('dungeon-fixtures.json');
  assert.equal(fixtures.length, VALID_GAMES.reduce((n, g) => n + lists[g].dungeons.length, 0));
  for (const want of fixtures) {
    const { dungeons, enemies } = lists[want.game], d = dungeons.find(x => x.name === want.name), foes = DungeonGuide.foes(d, enemies);
    const at = `${want.game} ${want.name}`;
    assert.deepEqual([foes.bosses, foes.minis, foes.shadows].map(l => l.map(e => e.name)), [want.bosses, want.minis, want.shadows], at);
    assert.deepEqual([...foes.bosses, ...foes.minis].map(e => DungeonGuide.weakText(want.game, e)), want.weak, at);
    assert.equal(DungeonGuide.bestText(want.game, foes.shadows), want.best, at);
    for (const [day, text] of Object.entries(want.status)) assert.equal(DungeonGuide.status(d, day === 'none' ? null : day), text, `${at} ${day}`);
    assert.deepEqual(d.steps.map(s => ({
      key: DungeonGuide.stepKey(want.game, d, s),
      shadows: DungeonGuide.stepShadows(d, s, foes.shadows).map(e => e.name),
      fights: (s.fights || []).map(f => { const e = DungeonGuide.fightEnemy(d, s, f.enemy, enemies); return `${e.name} ${e.level}`; })
    })), want.steps, at);
  }
  for (const want of shared('dungeon-today-fixtures.json')) {
    const { dungeons } = lists[want.game], ticks = new Set();
    if (want.ticked) dungeons.forEach((d, i) => d.steps.forEach((s, n) => { if (!i || !n) ticks.add(DungeonGuide.stepKey(want.game, d, s)); }));
    const now = DungeonGuide.current(want.game, dungeons, want.day, ticks);
    assert.deepEqual({ name: now?.dungeon.name ?? null, done: now?.done ?? 0, total: now?.total ?? 0, next: now?.next ?? null, daysLeft: now?.daysLeft ?? null },
      { name: want.name, done: want.done, total: want.total, next: want.next, daysLeft: want.daysLeft }, `${want.game} ${want.day}`);
  }
});

test('stats are saved by level or level name, and what cannot be saved is said', async () => {
  const { saved, call } = await player({ game: 'p5r', setStats: { charm: 3, Guts: 'staunch', Knowledge: '2', Proficiency: 1, Courage: 4, Kindness: 9 } });
  assert.deepEqual(saved.progress.socialStats, { Knowledge: 2, Guts: 3, Proficiency: 1, Kindness: 1, Charm: 3 });
  assert.equal(saved.warnings.length, 2);
  assert.match(saved.warnings[0], /no stat called "Courage".*Knowledge, Guts, Proficiency, Kindness, Charm/);
  assert.match(saved.warnings[1], /Kindness goes from 1 to 5/);

  // It never goes down, and the player is told
  const lower = await call('update_progress', { game: 'p5r', setStats: { Charm: 2, Guts: 4 } });
  assert.deepEqual([lower.progress.socialStats.Charm, lower.progress.socialStats.Guts], [3, 4]);
  assert.match(lower.warnings.join(), /Charm is still 3/);

  // Several games at once, each with its own stats and level names
  await call('update_progress', { game: 'p5r', batch: [{ game: 'p3p', p3pProtagonist: 'FEMC', setStats: { Charm: 'Queen Bee' } }, { game: 'p4g', setStats: { Diligence: 5, Guts: 2 } }] });
  const all = await call('get_progress', {});
  assert.deepEqual(all.games.p3p.socialStats, { Academics: 1, Charm: 4, Courage: 1 });
  assert.equal(all.games.p4g.socialStats.Diligence, 5);
  assert.equal(all.games.p5r.socialStats.Charm, 3);
  // The saved backup holds them the way the app reads them
  assert.equal((await call('sync_backup', { action: 'export' })).backup.socialStats.p5r_Guts, 4);
  for (const bad of [null, 'Charm', 5, ['Charm'], { Charm: null }, { Charm: {} }, { Charm: -1 }, { Charm: 2.5 }, { __proto__: { Charm: 5 } }]) {
    const r = await call('update_progress', { game: 'p5r', setStats: bad });
    assert.equal(r.progress.socialStats.Charm, 3, JSON.stringify(bad));
  }
});

test('a link says which stats its ranks ask for', async () => {
  const { call } = await player({ game: 'p5r', currentDay: '6/20', setLinkRanks: { Priestess: 5 }, setStats: { Charm: 3 } });
  const link = await call('get_social_link', { game: 'p5r', arcanaOrName: 'Makoto' });
  assert.deepEqual(link.statNeeds.map(n => `${n.rank} ${n.stat} ${n.level}`), ['1 Knowledge 3', '6 Charm 5']);
  assert.ok(link.statNeeds.every(n => n.levelName));
  assert.equal(link.nextStatNeed, 'Needs Charm 5 for rank 6, you have 3');
  assert.deepEqual((await call('get_social_link', { game: 'p5r', arcanaOrName: 'Makoto', rank: 6 })).statNeeds.map(n => n.stat), ['Charm']);
  assert.equal((await call('get_social_link', { game: 'p5r', arcanaOrName: 'Makoto', rank: 7 })).statNeeds, undefined);
  // Without a save the need is there, but nothing about what the player has
  assert.equal(sent(await setup().callTool('get_social_link', { game: 'p3r', arcanaOrName: 'Yukari' })).nextStatNeed, 'Needs Charm 6');

  const enough = await call('update_progress', { game: 'p5r', setStats: { Charm: 5 } });
  assert.ok(enough.ok);
  assert.equal((await call('get_social_link', { game: 'p5r', arcanaOrName: 'Makoto' })).nextStatNeed, undefined);
});

test('today names the stat that stops a free link, and the dungeon that is open', async () => {
  const { call } = await player({ game: 'p5r', currentDay: '6/27', setLinkRanks: { Priestess: 5 }, setStats: { Charm: 3 } });
  let seen = 0;
  for (let day = 21; day <= 30; day++) {
    const plan = await call('get_today_plan', { game: 'p5r', date: `6/${day}` });
    assert.equal(plan.dungeon.name, "Kaneshiro's Palace");
    assert.equal(plan.dungeon.areasDone, 0);
    for (const l of plan.availableLinks) {
      if (l.arcana !== 'Priestess') continue;
      seen++;
      assert.equal(l.statNeed, 'Needs Charm 5 for rank 6, you have 3');
    }
  }
  assert.ok(seen, 'Makoto is free on one of these days');
  assert.equal((await call('get_today_plan', { game: 'p5r', date: '4/12' })).dungeon, undefined);
});

test('every dungeon and every area can be looked up, in a readable size', async () => {
  const toolkit = setup();
  const ask = async args => sent(await toolkit.callTool('get_dungeon_or_ending', { topic: 'dungeon', revealSpoilers: true, ...args }));
  for (const game of VALID_GAMES) {
    const list = await ask({ game });
    const dungeons = await dataLoader.getDungeons(game);
    assert.deepEqual(list.dungeons.map(d => d.name), dungeons.map(d => d.name));
    for (const d of dungeons) {
      const overview = await ask({ game, name: d.name });
      assert.equal(overview.name, d.name);
      assert.deepEqual(overview.areas.map(a => a.title), d.steps.map(s => s.title));
      assert.ok(JSON.stringify(overview).length < 14000, `${game} ${d.name} overview is ${JSON.stringify(overview).length}`);
      for (const s of d.steps) {
        const area = await ask({ game, name: d.name, area: s.title });
        assert.equal(area.area, s.title);
        assert.deepEqual(area.route, s.do);
        assert.equal(area.fights?.length || 0, s.fights?.length || 0);
        assert.ok((area.fights || []).every(f => f.enemy && f.weakness), `${game} ${d.name} ${s.title}`);
        assert.ok(JSON.stringify(area).length < 9000, `${game} ${d.name} ${s.title} is ${JSON.stringify(area).length}`);
      }
    }
  }
});

test('dungeons are found by what players call them', async () => {
  const toolkit = setup();
  const ask = async (game, args) => sent(await toolkit.callTool('get_dungeon_or_ending', { game, topic: 'dungeon', revealSpoilers: true, ...args }));
  for (const [game, asked, name] of [
    ['p5r', 'kamoshida palace', "Kamoshida's Palace"], ['p5', 'the casino', "Niijima's Palace"], ['p5r', "Sae\u2019s palace", "Niijima's Palace"],
    ['p5', 'Pyramid', "Futaba's Palace"], ['p5r', 'Mementos', 'Mementos'], ['p5r', 'depths of mementos', 'Depths of Mementos'],
    ['p4g', 'bathhouse', 'Steamy Bathhouse'], ['p4', 'yukiko castle', "Yukiko's Castle"], ['p3r', 'Arqa', 'Arqa Block'], ['p3fes', 'monad', 'Monad'], ['p3fes', 'caina', 'The Answer: Caina']
  ]) assert.equal((await ask(game, { name: asked })).name, name, `${game} ${asked}`);
  // A floor alone is enough
  assert.deepEqual([(await ask('p3r', { area: '47F' })).name, (await ask('p3r', { area: 'floor 47' })).area], ['Arqa Block', '47F: fifth gatekeeper']);
  assert.equal((await ask('p4g', { name: 'Void Quest', area: '5' })).area, 'Chapters 4 to 6');
  // Several fit: they are named, nothing is guessed
  const several = await ask('p3r', { name: 'Monad' });
  assert.deepEqual(several.dungeons.map(d => d.name), ['Monad Doors', 'Monad Passages and Monad Depths', 'Monad Chambers']);
  for (const [args, message] of [[{ name: 'Junes' }, /No dungeon "Junes".*Kamoshida's Palace/], [{ name: 'Kamoshida', area: 'moon' }, /No area "moon" in Kamoshida's Palace.*safe|areas:/], [{ area: '999F' }, /No area "999F"/], [{ area: 'next' }, /No in-game date is saved/]]) {
    assert.match((await ask('p5r', args)).error, message);
  }
  for (const topic of [undefined, 'link', '']) assert.match((await toolkit.callTool('get_dungeon_or_ending', { game: 'p5r', topic })).error, /topic must be/);
});

test('"next" goes on from the areas ticked off in the app', async () => {
  const { call } = await player({ game: 'p5r', currentDay: '4/20' });
  const d = (await dataLoader.getDungeons('p5r'))[0];
  const key = i => DungeonGuide.stepKey('p5r', d, d.steps[i]);
  assert.equal((await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon', area: 'next' })).area, d.steps[0].title);
  await call('sync_backup', { action: 'import', backup: { dungeonSteps: [key(0), key(1)] } });
  const next = await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon', area: 'next' });
  assert.deepEqual([next.name, next.area, next.nextArea, next.status], [d.name, d.steps[2].title, d.steps[3].title, 'Open now, 11 days left']);
  const overview = await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon', name: 'Kamoshida' });
  assert.deepEqual([overview.areasDone, overview.nextArea, overview.areas.map(a => a.done || false).slice(0, 3)], [2, d.steps[2].title, [true, true, false]]);
  const list = await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon' });
  assert.deepEqual([list.current.name, list.current.areasDone, list.current.daysLeft], [d.name, 2, 11]);
  assert.deepEqual(list.dungeons.map(x => x.areasDone ?? null), [2, ...Array(list.dungeons.length - 1).fill(null)]);
});

test('areas finished in a chat are the ticks the app shows', async () => {
  const { saved, call } = await player({ game: 'p5r', currentDay: '6/25', completeDungeonAreas: { bank: ['Front Hall 1F', 'story visit (6/20)', 'moon', 'vault'], Junes: ['all'], Kamoshida: ['all'] } });
  const [first, , bank] = await dataLoader.getDungeons('p5r');
  const keys = (await call('sync_backup', { action: 'export' })).backup.dungeonSteps;
  assert.deepEqual([...keys].sort(), [...first.steps.map(s => DungeonGuide.stepKey('p5r', first, s)), ...bank.steps.slice(0, 2).map(s => DungeonGuide.stepKey('p5r', bank, s))].sort());
  assert.equal(saved.progress.counts.dungeonAreasCompleted, first.steps.length + 2);
  assert.equal(saved.warnings.length, 3);
  assert.match(saved.warnings.join(' | '), /no area called "moon" in bank.*"vault" fits several areas.*no dungeon called "Junes"/);
  assert.equal((await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon', area: 'next' })).area, 'Front Hall 2F');
  // Raw ticks from a caller are not taken, and a wrong shape changes nothing
  for (const bad of [{ dungeonSteps: ['p5r|x|y'] }, { completeDungeonAreas: ['Mementos'] }, { completeDungeonAreas: null }, { completeDungeonAreas: { Mementos: null } }]) {
    assert.equal((await call('update_progress', { game: 'p5r', ...bad })).progress.counts.dungeonAreasCompleted, first.steps.length + 2, JSON.stringify(bad));
  }
  const both = await call('update_progress', { game: 'p5r', batch: [{ game: 'p3r', completeDungeonAreas: { Thebel: ['all'] } }] });
  assert.ok(both.ok);
  assert.ok((await call('get_progress', { game: 'p3r' })).counts.dungeonAreasCompleted > 5);
});

test('No Spoilers Mode keeps later dungeons, hidden bosses and ending choices back', async () => {
  const { call } = await player({ game: 'p5r', currentDay: '5/1' });
  const early = await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon' });
  assert.deepEqual(early.dungeons.map(d => d.name).slice(0, 1), ["Kamoshida's Palace"]);
  assert.doesNotMatch(JSON.stringify(early), /Madarame|Kaneshiro|Okumura|Shido|Maruki|Qliphoth/);
  assert.equal(early.dungeons.length + early.concealed, 11);
  for (const name of ['Maruki', 'Shido', 'Kaneshiro']) {
    const r = await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon', name });
    assert.equal(r.spoilerHidden, true);
    assert.doesNotMatch(JSON.stringify(r), new RegExp(name));
    assert.equal((await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon', name, revealSpoilers: true })).name, `${name}'s Palace`);
  }
  // An unknown name does not list the hidden ones either
  assert.doesNotMatch((await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon', name: 'Junes' })).error, /Maruki|Shido/);
  assert.doesNotMatch(JSON.stringify(await call('search_game_data', { game: 'p5r', query: 'Maruki', category: 'dungeons' })), /"name":"Maruki/);

  // A dungeon opens with its story date
  await call('update_progress', { game: 'p5r', currentDay: '10/30' });
  const casino = await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon', name: 'casino' });
  assert.equal(casino.name, "Niijima's Palace");
  const fights = [];
  for (const a of casino.areas) fights.push(...((await call('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon', name: 'casino', area: a.title })).fights || []));
  assert.deepEqual(fights.filter(f => f.enemy === '[Spoiler Boss]'), [{ enemy: '[Spoiler Boss]' }], 'the boss is known on 11/19');

  // Nobody without a save gets the late ones by accident
  const guest = sent(await setup().callTool('get_dungeon_or_ending', { game: 'p5r', topic: 'dungeon' }));
  assert.doesNotMatch(JSON.stringify(guest), /Maruki|Shido|Qliphoth/);

  for (const game of VALID_GAMES) {
    const raw = await dataLoader.getEndings(game);
    const quiet = await call('get_dungeon_or_ending', { game, topic: 'ending' }), text = JSON.stringify(quiet);
    assert.equal(quiet.endings.length, raw.length);
    for (const e of raw) {
      assert.ok(!text.includes(e.summary), e.name);
      if (e.safeName) assert.ok(!text.includes(JSON.stringify(e.name)), e.name);
      for (const s of e.steps) assert.ok(!text.includes(s.text.slice(0, 40)), `${game} ${e.id} ${s.date}`);
    }
    const open = await call('get_dungeon_or_ending', { game, topic: 'ending', revealSpoilers: true });
    assert.deepEqual(open.endings.map(e => e.choices.map(c => c.choose)), raw.map(e => e.steps.map(s => s.text)));
  }
});

test('an ending compares its ranks with the save', async () => {
  const { call } = await player({ game: 'p5r', currentDay: '11/10', setLinkRanks: { Councillor: 7, Justice: 10 } });
  const ask = name => call('get_dungeon_or_ending', { game: 'p5r', topic: 'ending', name });
  const [ending, ...rest] = (await ask('true ending')).endings;
  assert.equal(rest.length, 0);
  assert.deepEqual(ending.needs, [{ link: 'Councillor', character: 'Takuto Maruki', rank: 9, by: '11/17', status: 'Rank 9 by 11/17. You have rank 7' }]);
  assert.deepEqual(ending.choices.map(c => c.date), ['11/20', '12/24', '1/9', '2/2']);
  assert.equal((await ask('true')).endings.length, 1);
  assert.equal((await ask('bad ending')).endings.length, 3);
  assert.equal((await ask('extra scene')).endings[0].needs[1].status, 'Rank 8 reached');
  assert.match((await ask('pancake')).error, /No ending "pancake".*True ending/);
  await call('update_progress', { game: 'p5r', currentDay: '12/1' });
  const late = (await ask('the true ending')).endings[0];
  assert.deepEqual([late.needs[0].status, late.needs[0].tooLate], ['Rank 9 was due by 11/17', true]);
  assert.deepEqual(late.choices.map(c => c.passed || false), [true, false, false, false]);
  // Without a save nothing is said about the player's ranks
  const guest = sent(await setup().callTool('get_dungeon_or_ending', { game: 'p4g', topic: 'ending', name: 'epilogue' }));
  assert.deepEqual(guest.endings[0].needs[0].rank, 10);
  assert.equal(guest.endings[0].needs[0].status, undefined);
});

test('search finds dungeons by name, by room and by what lies in them', async () => {
  const toolkit = setup();
  const find = async (game, query, extra = {}) => sent(await toolkit.callTool('search_game_data', { game, query, category: 'dungeons', ...extra })).results;
  assert.deepEqual((await find('p5r', 'Kamoshida palace')).map(r => r.name), ["Kamoshida's Palace"]);
  assert.deepEqual(await find('p5r', 'Nightwatch Armor'), [{ type: 'dungeon', name: "Kamoshida's Palace", opens: '4/18', areas: ['Central Hall 2F, over the chandeliers'] }]);
  assert.equal((await find('p3r', 'Caina')).length, 0);
  assert.equal((await find('p3r', 'Caina', { aigis: true }))[0].name, 'Caina');
  assert.equal(sent(await toolkit.callTool('search_game_data', { game: 'p5r', query: 'Kamoshida palace' })).results[0].type, 'dungeon');
  assert.match(sent(await toolkit.callTool('search_game_data', { game: 'p5r', query: 'true ending' })).note, /get_dungeon_or_ending/);
});
