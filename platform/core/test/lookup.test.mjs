import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_BATCH_REQUESTS,
  MAX_VAULT_BYTES,
  cleanPreferences,
  createMemoryVaultStore,
  createPersonaToolkit,
  createVaultService,
  decodeEnemyResists,
  emptyBackupPayload,
  handleMcpMessage,
  mergeBackups
} from '../src/index.js';
import { createFsDataLoader } from '../src/node.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const dataLoader = createFsDataLoader(path.join(ROOT, 'docs/data'));

function makeToolkit(loader = dataLoader, serviceOptions) {
  const vaultService = createVaultService(createMemoryVaultStore(), serviceOptions);
  return { vaultService, toolkit: createPersonaToolkit({ dataLoader: loader, vaultService }) };
}

/** The real game data, with a small enemy list and boss guide list written for these tests. */
function withFights(enemies, guides) {
  return makeToolkit({ ...dataLoader, getEnemies: async () => enemies, getBossGuides: async () => guides });
}
const enemy = (name, level, area, extra = {}) => ({ name, level, area, hp: 100, sp: 10, resists: '----------', skills: [], ...extra });
const guide = (name, level) => ({ name, level, location: 'Somewhere', weaknesses: 'None', resistances: 'None', strategy: `How to beat ${name}.`, buildPrep: null });
const boss = { isBoss: true };

test('get_social_link finds characters of the game that was asked about, and only those', async () => {
  const { toolkit } = makeToolkit();
  const link = (game, arcanaOrName, more = {}) => toolkit.callTool('get_social_link', { game, arcanaOrName, revealSpoilers: true, ...more });

  // Full names, family names and first names of the game's own characters
  for (const [game, name, arcana] of [
    ['p5r', 'Igor', 'Fool'], ['p5r', 'Goro Akechi', 'Justice'], ['p5r', 'akechi', 'Justice'], ['p5r', 'Sumire', 'Faith'],
    ['p5r', 'Takuto Maruki', 'Councillor'], ['p5r', 'Caroline', 'Strength'], ['p5', 'Ryuji Sakamoto', 'Chariot'],
    ['p4g', 'Tohru Adachi', 'Jester'], ['p4g', 'Marie', 'Aeon'], ['p4', 'Kou', 'Strength (Basketball)'], ['p4', 'Yosuke Hanamura', 'Magician'],
    ['p3r', 'Yuko', 'Strength'], ['p3r', 'Kenji', 'Magician'], ['p3r', 'Bunkichi', 'Hierophant'], ['p3r', 'Aigis', 'Aeon'],
    ['p3fes', 'Yukari Takeba', 'Lovers']
  ]) {
    const res = await link(game, name);
    assert.equal(res.arcana, arcana, `${game} "${name}"`);
    assert.equal(typeof res.character, 'string');
  }
  assert.match((await link('p5r', 'Igor')).character, /Igor/);

  // Characters of other games are not answered with whatever link shares their Arcana
  for (const [game, name] of [['p4g', 'Ryuji'], ['p4g', 'Akechi'], ['p3r', 'Ryuji'], ['p3r', 'Nanako'], ['p5r', 'Yukari'], ['p5r', 'Mitsuru'], ['p3p', 'Marie'], ['p3fes', 'Takemi']]) {
    const res = await link(game, name);
    assert.match(res.error || '', /not found/, `${game} has no "${name}"`);
    assert.equal(res.arcana, undefined);
  }

  // Words that only appear somewhere in a link's text are not an answer
  for (const query of ['the', 'phone', 'a', '\\', 'null', 'rank', 'Shinjiro', 'film festival']) {
    assert.match((await link('p3r', query)).error || '', /not found/, `p3r "${query}"`);
  }
  // Empty input is an error, not the first link
  for (const empty of ['', '   ', undefined, null, 5]) {
    const res = await link('p5r', empty);
    assert.match(res.error || '', /arcanaOrName/);
    assert.equal(res.arcana, undefined);
  }

  // "EXTRA:" blocks in the data are never served as links
  for (const query of ['EXTRA: Koromaru Evening Walks', 'EXTRA: Film Festival Invitations', 'EXTRA', 'Koromaru Evening Walks']) {
    const res = await link('p3r', query);
    assert.ok(res.error, `p3r "${query}" must not resolve`);
    assert.doesNotMatch(JSON.stringify(res), /"arcana":"EXTRA/);
  }

  // Words that fit two links answer the first and name the other
  const dojima = await link('p4g', 'Dojima');
  assert.equal(dojima.arcana, 'Hierophant');
  assert.deepEqual(dojima.otherMatches.map(o => o.arcana), ['Justice']);
  assert.match(dojima.note, /Justice/);
  const strength = await link('p4', 'Strength');
  assert.equal(strength.arcana, 'Strength (Basketball)');
  assert.deepEqual(strength.otherMatches, [{ arcana: 'Strength (Soccer)', character: 'Daisuke Nagase' }]);
  assert.equal((await link('p4', 'Soccer')).arcana, 'Strength (Soccer)');
  assert.equal((await link('p5r', 'Justice')).otherMatches, undefined);

  // Version-exclusive and route-exclusive links still explain themselves
  assert.match((await link('p4', 'Tohru Adachi')).error, /Persona 4 Golden/);
  assert.match((await link('p5', 'Kasumi Yoshizawa')).error, /Persona 5 Royal/);
  assert.match((await link('p3p', 'Akihiko', { femc: false })).error, /exclusive to.*Female/);
  assert.equal((await link('p3p', 'Akihiko Sanada', { femc: true })).arcana, 'Star');
});

test('update_progress warns about Episode Aigis outside Persona 3 Reload and about names that are not links', async () => {
  const { toolkit, vaultService } = makeToolkit();
  const { syncKey, vaultId } = await vaultService.createVault();
  const request = (await dataLoader.getRequests('p5r'))[0].name;

  const res = await toolkit.callTool('update_progress', { game: 'p5r', syncKey, episodeAigis: true, completeRequests: [request] });
  assert.equal(res.ok, true);
  assert.ok(res.warnings.some(w => /episodeAigis/.test(w) && /Persona 3 Reload/.test(w) && /Persona 5 Royal/.test(w)), res.warnings.join(' | '));
  const stored = (await vaultService.resolveVault({ vaultId })).payload.completedRequests;
  assert.equal(stored.length, 1);
  assert.equal(stored[0].episodeAigis, false, 'the flag is not stored for a game without Episode Aigis');

  // In Persona 3 Reload the flag is real and raises no warning
  const p3rRequest = (await dataLoader.getRequests('p3r', { aigis: true }))[0].name;
  const p3r = await toolkit.callTool('update_progress', { game: 'p3r', syncKey, episodeAigis: true, completeRequests: [p3rRequest] });
  assert.equal(p3r.warnings, undefined);
  assert.ok((await vaultService.resolveVault({ vaultId })).payload.completedRequests.some(r => r.gameId === 'p3r' && r.episodeAigis === true));

  const extra = await toolkit.callTool('update_progress', {
    game: 'p3r', syncKey, setLinkRanks: { 'EXTRA: Koromaru Evening Walks': 5, Yuko: 3, Chariot: 2, Nonsense: 4 }
  });
  assert.equal(extra.warnings.length, 2);
  for (const warning of extra.warnings) {
    assert.match(warning, /Ignored unknown Arcana/);
    assert.match(warning, /Valid: Fool, Magician/);
    assert.doesNotMatch(warning.split('Valid:')[1], /EXTRA/, 'the list of valid names has no "EXTRA:" entries');
  }
  assert.deepEqual(extra.progress.socialLinkRanks, { Strength: 3, Chariot: 2 });

  // A name that fits two links is not saved to a guessed one
  const vague = await toolkit.callTool('update_progress', { game: 'p4', syncKey, setLinkRanks: { Strength: 4, 'Kou Ichijo': 2, Ryuji: 6 } });
  assert.ok(vague.warnings.some(w => /fits more than one link/.test(w) && /Strength \(Soccer\)/.test(w)));
  assert.ok(vague.warnings.some(w => /unknown Arcana "Ryuji"/.test(w)));
  assert.deepEqual(vague.progress.socialLinkRanks, { 'Strength (Basketball)': 2 });
});

test('recommend_personas and prepare_for_boss count Nuclear and Psychic skills against Nuke and Psy weaknesses', async () => {
  const { toolkit } = makeToolkit();
  for (const [element, flag] of [['Nuke', /\(Nuke\)$/], ['Psy', /\(Psy\)$/]]) {
    for (const game of ['p5', 'p5r']) {
      const target = (await dataLoader.getEnemies(game)).find(e => {
        const weak = Object.entries(decodeEnemyResists(game, e.resists)).filter(([, v]) => v === 'Wk').map(([k]) => k);
        return weak.length === 1 && weak[0] === element;
      });
      assert.ok(target, `${game} has an enemy weak only to ${element}`);
      const rec = await toolkit.callTool('recommend_personas', { game, counterEnemy: target.name, revealSpoilers: true, limit: 20 });
      assert.deepEqual(rec.counterTarget.weaknesses, [element]);
      const exploiters = rec.recommendations.filter(p => p.exploitsWeakness);
      assert.ok(exploiters.length > 0, `${game} ${target.name}: someone must exploit ${element}`);
      assert.ok(exploiters.every(p => p.exploitsWeakness.every(hit => flag.test(hit))));
      const prep = await toolkit.callTool('prepare_for_boss', { game, boss: target.name, revealSpoilers: true, playerLevel: 99 });
      assert.ok([...prep.yourPersonas, ...prep.fuseNext].some(p => p.exploitsWeakness), `${game} ${target.name}: the boss helper suggests a ${element} user`);
    }
  }
});

test('an exact name always beats a partial one, and a partial match says that it is one', async () => {
  const { toolkit } = makeToolkit();
  const exact = await toolkit.callTool('get_persona', { game: 'p5r', name: 'Arsene' });
  assert.equal(exact.name, 'Arsene');
  assert.equal(exact.matchedBy, undefined);
  assert.equal(exact.note, undefined);

  const partial = await toolkit.callTool('get_persona', { game: 'p5r', name: 'Arsen' });
  assert.equal(partial.name, 'Arsene');
  assert.equal(partial.matchedBy, 'partial');
  assert.match(partial.note, /No Persona is called "Arsen"/);

  // The name as typed wins over a nickname and over longer names that contain it
  for (const [game, name] of [['p5r', 'Jack Frost'], ['p5r', 'King Frost'], ['p4g', 'Izanagi'], ['p3r', 'Orpheus']]) {
    const res = await toolkit.callTool('get_persona', { game, name });
    assert.equal(res.name, name);
    assert.equal(res.matchedBy, undefined);
  }
  const nickname = await toolkit.callTool('get_persona', { game: 'p5r', name: 'yoshi' });
  assert.equal(nickname.name, 'Yoshitsune');
  assert.equal(nickname.matchedBy, undefined);

  const skill = await toolkit.callTool('get_skill', { game: 'p5r', name: 'Agidyn', revealSpoilers: true });
  assert.equal(skill.name, 'Agidyne');
  assert.equal(skill.matchedBy, 'partial');
  assert.equal((await toolkit.callTool('get_skill', { game: 'p5r', name: 'Agi', revealSpoilers: true })).matchedBy, undefined);
});

test('enemy lookup: same-name enemies are listed, an area picks one, and a partial match is flagged', async () => {
  const { toolkit } = withFights([
    enemy('Maya', 5, 'Thebel 2-10'),
    enemy('Cowardly Maya', 33, 'Monad 1-5'),
    enemy('Cowardly Maya', 2, 'Thebel 1-15'),
    enemy('Cowardly Maya', 12, 'The Answer - Malebolge 3'),
    enemy('Ose', 45, 'Casino')
  ], []);
  const find = (name, more = {}) => toolkit.callTool('get_enemy_or_boss', { game: 'p3fes', name, revealSpoilers: true, ...more });

  const first = await find('Cowardly Maya');
  assert.equal(first.enemy.level, 33, 'the first entry is still the one answered');
  assert.deepEqual(first.otherMatches, [
    { name: 'Cowardly Maya', area: 'Thebel 1-15', level: 2 },
    { name: 'Cowardly Maya', area: 'The Answer - Malebolge 3', level: 12 }
  ]);
  assert.match(first.note, /3 enemies are called "Cowardly Maya"/);
  assert.match(first.note, /pass area/);
  assert.equal(first.matchedBy, undefined);

  assert.equal((await find('Cowardly Maya', { area: 'Thebel 1-15' })).enemy.level, 2);
  const byPart = await find('cowardly maya', { area: 'malebolge' });
  assert.equal(byPart.enemy.level, 12);
  assert.deepEqual(byPart.otherMatches.map(o => o.level), [33, 2]);
  const missed = await find('Cowardly Maya', { area: 'Tziah' });
  assert.equal(missed.enemy.level, 33);
  assert.match(missed.note, /None of them is in the area/);

  // "Maya" is its own enemy: the longer names that contain it do not get in the way
  const maya = await find('Maya');
  assert.equal(maya.enemy.level, 5);
  assert.equal(maya.otherMatches, undefined);
  assert.equal(maya.note, undefined);

  const partial = await find('Coward');
  assert.equal(partial.enemy.name, 'Cowardly Maya');
  assert.equal(partial.matchedBy, 'partial');
  assert.match(partial.note, /No enemy or boss is called "Coward"/);

  // The other tools pass the choice through
  const rec = await toolkit.callTool('recommend_personas', { game: 'p3fes', counterEnemy: 'Cowardly Maya', counterEnemyArea: 'Thebel 1-15', revealSpoilers: true });
  assert.equal(rec.counterTarget.level, 2);
  assert.equal(rec.counterTarget.otherMatches.length, 2);
  const prep = await toolkit.callTool('prepare_for_boss', { game: 'p3fes', boss: 'Cowardly Maya', area: 'Thebel 1-15', revealSpoilers: true });
  assert.equal(prep.boss.level, 2);
  assert.equal(prep.otherMatches.length, 2);
  const prepPartial = await toolkit.callTool('prepare_for_boss', { game: 'p3fes', boss: 'Coward', revealSpoilers: true });
  assert.equal(prepPartial.matchedBy, 'partial');
});

test('a boss guide is paired with an enemy only when it is the same fight', async () => {
  const { toolkit } = withFights([
    enemy('Ose', 45, "Niijima's Palace"),
    enemy('Jose', 90, 'Mementos', boss),
    enemy('Goro Akechi', 61, "Shido's Palace", boss),
    enemy('Goro Akechi (Duel)', 52, 'Mementos', boss),
    enemy('Magic Hand', 4, 'Thebel 7-21'),
    enemy('Magic Hand', 4, 'Thebel 11F', { isMiniBoss: true }),
    enemy('Ice Raven', 32, 'Yabbashah'),
    enemy('Ruthless Ice Raven', 5, 'Thebel 5F', { isMiniBoss: true }),
    enemy('Shadow Yosuke', 6, 'Twisted Shopping District', boss),
    enemy('Jin Shirato', 74, 'Tartarus 258F', boss),
    enemy('Emperor & Empress', 16, 'Tartarus entrance', boss),
    enemy('Priestess', 10, 'Monorail', boss),
    enemy('Priestess (Vision Quest)', 60, 'Vision Quest', boss),
    enemy('Marie', 77, 'Hollow Forest', boss),
    enemy('Kusumi-no-Okami', 77, 'Hollow Forest', boss),
    enemy('???', 90, 'Abyss', boss)
  ], [
    guide('Priestess (Arcana Boss)', 10),
    guide('Jose (Mementos Superboss)', 90),
    guide('Goro Akechi (Confidant Duel)', 52),
    guide('Black Mask (Goro Akechi)', 61),
    guide('Barbaric Beast Wheel & Magic Hand (Tartarus Guardian)', 7),
    guide('Ruthless Ice Raven (Tartarus Guardian)', 5),
    guide("Yosuke's Shadow", 6),
    guide('Jin (Solo Battle)', 74),
    guide('Empress & Emperor (Arcana Bosses)', 16),
    guide("Kusumi-no-Okami (Marie's Hollow Forest Boss)", 77)
  ]);
  const pair = async (name, more = {}) => {
    const res = await toolkit.callTool('get_enemy_or_boss', { game: 'p5r', name, revealSpoilers: true, ...more });
    return [res.enemy ? `${res.enemy.name} L${res.enemy.level}` : null, res.bossGuide?.name || null];
  };

  // The words of one name inside another are not the same fight
  assert.deepEqual(await pair('Ose'), ['Ose L45', null]);
  assert.deepEqual(await pair('Jose'), ['Jose L90', 'Jose (Mementos Superboss)']);
  assert.deepEqual(await pair('???'), ['??? L90', null]);
  assert.deepEqual(await pair('Ice Raven'), ['Ice Raven L32', null]);
  assert.deepEqual(await pair('Ruthless Ice Raven'), ['Ruthless Ice Raven L5', 'Ruthless Ice Raven (Tartarus Guardian)']);

  // A boss fought twice gets the guide for the fight at its own level, whichever way it is asked for
  assert.deepEqual(await pair('Goro Akechi'), ['Goro Akechi L61', 'Black Mask (Goro Akechi)']);
  assert.deepEqual(await pair('Goro Akechi (Duel)'), ['Goro Akechi (Duel) L52', 'Goro Akechi (Confidant Duel)']);
  assert.deepEqual(await pair('Black Mask'), ['Goro Akechi L61', 'Black Mask (Goro Akechi)']);
  assert.deepEqual(await pair('Goro Akechi (Confidant Duel)'), ['Goro Akechi (Duel) L52', 'Goro Akechi (Confidant Duel)']);

  // The guardian has the guide; the roaming Shadow with the same name does not
  assert.deepEqual(await pair('Magic Hand'), ['Magic Hand L4', null]);
  assert.deepEqual(await pair('Magic Hand', { area: 'Thebel 11F' }), ['Magic Hand L4', 'Barbaric Beast Wheel & Magic Hand (Tartarus Guardian)']);

  // Different spellings of one fight still meet
  assert.deepEqual(await pair('Shadow Yosuke'), ['Shadow Yosuke L6', "Yosuke's Shadow"]);
  assert.deepEqual(await pair("Yosuke's Shadow"), ['Shadow Yosuke L6', "Yosuke's Shadow"]);
  assert.deepEqual(await pair('Jin Shirato'), ['Jin Shirato L74', 'Jin (Solo Battle)']);
  assert.deepEqual(await pair('Emperor & Empress'), ['Emperor & Empress L16', 'Empress & Emperor (Arcana Bosses)']);
  assert.deepEqual(await pair('Emperor'), ['Emperor & Empress L16', 'Empress & Emperor (Arcana Bosses)']);
  assert.deepEqual(await pair('Priestess'), ['Priestess L10', 'Priestess (Arcana Boss)']);
  assert.deepEqual(await pair('Priestess (Vision Quest)'), ['Priestess (Vision Quest) L60', null]);
  assert.deepEqual(await pair('Marie'), ['Marie L77', "Kusumi-no-Okami (Marie's Hollow Forest Boss)"]);
  assert.deepEqual(await pair('Kusumi-no-Okami'), ['Kusumi-no-Okami L77', "Kusumi-no-Okami (Marie's Hollow Forest Boss)"]);

  // prepare_for_boss describes one fight: Ose is not handed Jose's level or strategy
  const ose = await toolkit.callTool('prepare_for_boss', { game: 'p5r', boss: 'Ose', revealSpoilers: true });
  assert.equal(ose.boss.name, 'Ose');
  assert.equal(ose.boss.level, 45);
  assert.equal(ose.team.strategy, null);
  const akechi = await toolkit.callTool('prepare_for_boss', { game: 'p5r', boss: 'Goro Akechi', revealSpoilers: true });
  assert.equal(akechi.boss.level, 61);
  assert.match(akechi.team.strategy, /Black Mask/);
  const rec = await toolkit.callTool('recommend_personas', { game: 'p5r', counterEnemy: 'Ose', revealSpoilers: true });
  assert.equal(rec.counterTarget.name, 'Ose');
  assert.equal(rec.counterTarget.level, 45);
});

test('get_negotiation serves the original Persona 5 shadows to p5 and the Royal ones to p5r', async () => {
  const { toolkit } = makeToolkit();
  const p5 = await toolkit.callTool('get_negotiation', { game: 'p5' });
  const p5r = await toolkit.callTool('get_negotiation', { game: 'p5r' });
  const names = res => res.data.shadows.map(s => s.name);

  assert.ok(names(p5).includes('Troublesome Maid'));
  assert.ok(!names(p5).includes('Troublesome Housemaid'));
  assert.ok(p5.data.shadows.every(s => !/laboratory/i.test(s.area || '')), 'the Laboratory is a Royal area');
  assert.ok(names(p5r).includes('Troublesome Housemaid'));
  assert.ok(!names(p5r).includes('Troublesome Maid'));
  assert.ok(p5r.data.shadows.some(s => /laboratory/i.test(s.area || '')));
  assert.notEqual(p5.data.shadows.length, p5r.data.shadows.length);

  // The same split when searching by name
  assert.equal((await toolkit.callTool('get_negotiation', { game: 'p5', query: 'Troublesome Maid' })).shadows[0].name, 'Troublesome Maid');
  assert.equal((await toolkit.callTool('get_negotiation', { game: 'p5', query: 'Troublesome Housemaid' })).totalMatches, 0);
  assert.equal((await toolkit.callTool('get_negotiation', { game: 'p5r', query: 'Troublesome Housemaid' })).shadows[0].name, 'Troublesome Housemaid');
  assert.equal((await toolkit.callTool('get_negotiation', { game: 'p5', query: 'Laboratory' })).totalMatches, 0);

  // The helper keys of the data file never reach a caller
  for (const game of ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r']) {
    for (const query of [undefined, 'Pixie', 'zzzz']) {
      const text = JSON.stringify(await toolkit.callTool('get_negotiation', { game, query }));
      assert.doesNotMatch(text, /shadows_p5|mechanics_p5/, `${game} ${query}`);
    }
  }
});

test('mergeBackups stores only the settings both apps use and cleans recents and favourites', () => {
  assert.deepEqual(emptyBackupPayload().preferences, {});
  assert.deepEqual(cleanPreferences({
    p3p_protagonist: 'femc', no_spoilers_mode: false, show_dlc: 'False', show_episode_aigis: 'yes',
    default_game_p3: 'p5r', default_game_p4: 'p4g', default_game_p5: 'none', theme: 'dark', constructor: 'x'
  }), { p3p_protagonist: 'FEMC', no_spoilers_mode: 'false', show_dlc: 'false', default_game_p4: 'p4g', default_game_p5: 'none' });
  for (const junk of [null, 'text', 7, [], [['p3p_protagonist', 'FEMC']]]) assert.deepEqual(cleanPreferences(junk), {});
  // The newer spelling wins over the older one when a backup carries both
  assert.deepEqual(cleanPreferences({ show_dlc: 'false', showDlc: true }), { show_dlc: 'false' });

  const stored = mergeBackups(emptyBackupPayload(), { preferences: { show_dlc: 'false', custom: 'kept before' } });
  assert.deepEqual(stored.preferences, { show_dlc: 'false' });
  const merged = mergeBackups(stored, { preferences: { no_spoilers_mode: 'false' } });
  assert.deepEqual(merged.preferences, { show_dlc: 'false', no_spoilers_mode: 'false' });
  // A vault saved before this rule is cleaned the next time it is written
  const old = { ...emptyBackupPayload(), preferences: { show_dlc: 'true', junk: 'x'.repeat(1000) }, recentPersonas: [{ gameId: 'p5r', name: 'Arsene', timestamp: 'soon' }, 'x'] };
  const rewritten = mergeBackups(old, {});
  assert.deepEqual(rewritten.preferences, { show_dlc: 'true' });
  assert.deepEqual(rewritten.recentPersonas, []);

  const recents = mergeBackups({}, {
    recentEnemies: [
      { seriesId: 'p3', gameId: 'p3r', name: 'Cowardly Maya', timestamp: 1700000000000.9 },
      { seriesId: 'wrong', gameId: 'p4g', name: 'Magic Hand', timestamp: 5 },
      { gameId: 'p3r_aigis', name: 'Abyss enemy', timestamp: 6 },
      { gameId: 'p5r', name: 'Jack Frost', timestamp: -1 },
      { gameId: 'p5r', name: 'Jack Frost', timestamp: null },
      { gameId: 'p5r', name: ['Jack Frost'], timestamp: 7 },
      { gameId: 'p5r', name: 'line\nbreak', timestamp: 8 }
    ]
  }).recentEnemies;
  assert.deepEqual(recents, [
    { seriesId: 'p3', gameId: 'p3r', name: 'Cowardly Maya', timestamp: 1700000000000 },
    { seriesId: 'p4', gameId: 'p4g', name: 'Magic Hand', timestamp: 5 },
    { seriesId: 'p3', gameId: 'p3r_aigis', name: 'Abyss enemy', timestamp: 6 }
  ]);
});

test('the vault service asks before every new vault, and refuses a document above its ceiling', async () => {
  let allowed = 2;
  const { vaultService, toolkit } = makeToolkit(dataLoader, { canCreate: async () => allowed-- > 0 });
  await vaultService.createVault();
  const viaTool = await toolkit.callTool('update_progress', { game: 'p5r', createIfMissing: true });
  assert.match(viaTool.syncKey, /^pc_/);
  await assert.rejects(vaultService.createVault(), err => err.status === 429 && /rate limit/i.test(err.message));
  await assert.rejects(toolkit.callTool('update_progress', { game: 'p5r', createIfMissing: true }), err => err.status === 429);
  await assert.rejects(vaultService.resolveVault({ platform: 'discord', platformUserId: '1', autoCreate: true }), err => err.status === 429);
  // Without a gate (the local servers) nothing is limited
  const local = makeToolkit().vaultService;
  for (let i = 0; i < 8; i++) await local.createVault();

  // Stored once in the slot and once at the top level, this is about 1.9 MB
  const owned = tag => Array.from({ length: 8000 }, (_, i) => `p5r_${tag} ${i} ${'n'.repeat(100)}`);
  const slot = (id, tag) => ({ playthroughs: { p5r: { active: id, slots: [{ id, name: id, progress: { ownedPersonas: owned(tag) } }] } } });
  await assert.rejects(local.createVault(slot('main', 'A')), err => err.status === 413 && /Nothing was saved/.test(err.message));
  const { vaultId } = await local.createVault();
  await assert.rejects(local.importBackup(vaultId, slot('main', 'A')), err => err.status === 413);
  assert.equal((await local.resolveVault({ vaultId })).version, 1);
  assert.ok(MAX_VAULT_BYTES < 2_000_000);

  // Errors a caller can act on carry a status; a wrong key is 401 whatever its type
  for (const syncKey of ['pc_nope', 42, {}, ['x']]) {
    await assert.rejects(local.resolveVault({ syncKey }), err => err.status === 401 && err.message === 'Invalid vault sync key.');
  }
  await assert.rejects(local.deleteVault(null), err => err.status === 401);
  await assert.rejects(toolkit.callTool('get_persona', { game: 'p9', name: 'Arsene' }), err => err.status === 400);
  await assert.rejects(toolkit.callTool('no_such_tool', {}), err => err.status === 404);
});

test('the MCP handler caps batches and keeps unplanned error text to itself', async () => {
  const { toolkit } = makeToolkit();
  const ping = id => ({ jsonrpc: '2.0', id, method: 'ping' });
  const ok = await handleMcpMessage(toolkit, Array.from({ length: MAX_BATCH_REQUESTS }, (_, i) => ping(i)));
  assert.equal(ok.length, MAX_BATCH_REQUESTS);
  const refused = await handleMcpMessage(toolkit, Array.from({ length: MAX_BATCH_REQUESTS + 1 }, (_, i) => ping(i)));
  assert.equal(Array.isArray(refused), false);
  assert.equal(refused.error.code, -32600);
  assert.match(refused.error.message, /Batch too large: 21 messages, at most 20/);
  const nested = await handleMcpMessage(toolkit, [[ping(1)], ping(2)]);
  assert.equal(nested[0].error.code, -32600);
  assert.deepEqual(nested[1], { jsonrpc: '2.0', id: 2, result: {} });

  const failing = { ...toolkit, callTool: async () => { throw new TypeError("Cannot read properties of undefined (reading 'secret_table')"); } };
  const call = { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'get_persona', arguments: { game: 'p5r', name: 'Arsene' } } };
  const hidden = await handleMcpMessage(failing, call);
  assert.equal(hidden.result.isError, true);
  assert.equal(JSON.parse(hidden.result.content[0].text).error, 'Tool failed.');
  const shown = await handleMcpMessage(toolkit, { ...call, params: { name: 'get_persona', arguments: { game: 'p9', name: 'Arsene' } } });
  assert.match(JSON.parse(shown.result.content[0].text).error, /Invalid game "p9"/);
  // Arguments that are not an object are treated as none
  const noArgs = await handleMcpMessage(toolkit, { ...call, params: { name: 'get_persona', arguments: 'p5r' } });
  assert.equal(noArgs.result.isError, true);
});
