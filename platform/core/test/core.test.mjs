import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  VALID_GAMES,
  Shops,
  ItemFilters,
  fusePair,
  fuseTriangle,
  indexFusionData,
  createMemoryVaultStore,
  createVaultService,
  createPersonaToolkit
} from '../src/index.js';
import { createFsDataLoader } from '../src/node.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DATA_DIR = path.join(ROOT, 'docs/data');
const readFixture = name => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', name), 'utf8').replace(/^\uFEFF/, ''));

const dataLoader = createFsDataLoader(DATA_DIR);

test('platform/core fusion matches 100% of tests/fusion-fixtures.json across all 8 variants', async () => {
  const fixtures = readFixture('fusion-fixtures.json');
  for (const id of [...VALID_GAMES, 'p3r_aigis']) {
    const isAigis = id === 'p3r_aigis';
    const base = isAigis ? 'p3r' : id;
    const bundle = await dataLoader.getFusionBundle(base, { aigis: isAigis });
    const idx = indexFusionData(base, bundle.personas, bundle.special, bundle.chart, bundle.gemChart);
    for (const [a, b, want] of fixtures[id].pairs) {
      // Two Treasure Demons cannot fuse in P5/P5R (legacy fixtures predated this guard).
      if (idx.gemNames.has(a) && idx.gemNames.has(b)) {
        assert.equal(fusePair(idx, a, b), null, `${id}: Treasure Demon pair ${a} + ${b} must return null`);
        assert.equal(fusePair(idx, b, a), null, `${id}: Treasure Demon pair ${b} + ${a} must return null`);
        continue;
      }
      assert.equal(fusePair(idx, a, b) || '', want, `${id}: ${a} + ${b}`);
      assert.equal(fusePair(idx, b, a) || '', want, `${id}: ${b} + ${a}`);
    }
    for (const [a, b, c, want] of fixtures[id].trios) {
      // Legacy p3-special.json omitted Orpheus Telos; platform/core restores its true 6-way Special Fusion
      // so triangle fusion intentionally cannot produce Orpheus Telos in p3fes/p3p.
      if ((id === 'p3fes' || id === 'p3p') && want === 'Orpheus Telos') {
        assert.equal(fuseTriangle(idx, [a, b, c]), null, `${id}: ${a} + ${b} + ${c} must not triangle-fuse Special Orpheus Telos`);
        continue;
      }
      assert.equal(fuseTriangle(idx, [a, b, c]) || '', want, `${id}: ${a} + ${b} + ${c}`);
    }
  }
});

test('platform/core Shops matches tests/shops-fixtures.json', async () => {
  const fixtures = readFixture('shops-fixtures.json');
  for (const [game, expected] of Object.entries(fixtures.guides || {})) {
    const items = await dataLoader.getItems(game);
    const guides = Shops.guide(game, items);
    for (const [shopName, groupChecks] of Object.entries(expected)) {
      const shop = guides.find(g => g.shop === shopName);
      assert.ok(shop, `Missing shop ${shopName} in ${game}`);
      for (const [groupTitle, itemNames] of Object.entries(groupChecks)) {
        const g = shop.groups.find(x => x.title === groupTitle);
        assert.ok(g, `Missing group ${groupTitle} in ${game}/${shopName}`);
        for (const itemName of itemNames) {
          assert.ok(g.entries.some(e => e.item.name === itemName), `Missing ${itemName} in ${game}/${shopName}/${groupTitle}`);
        }
      }
    }
  }
});

test('platform/core ItemFilters matches tests/item-filters-fixtures.json', () => {
  const fixtures = readFixture('item-filters-fixtures.json');
  for (const c of fixtures.sources || []) {
    assert.deepEqual(ItemFilters.sources(c.item), c.want, c.item.name);
  }
  for (const c of fixtures.equip || []) {
    assert.equal(ItemFilters.equip(c.item), c.want, c.item.name);
  }
});

test('VaultService optimistic locking merges parallel updates without clobbering', async () => {
  const baseStore = createMemoryVaultStore();
  let forcedConflict = true;
  // Wrap compareAndSwap to simulate a race on the first concurrent write
  const racyStore = {
    ...baseStore,
    async compareAndSwap(args) {
      if (forcedConflict && args.expectedVersion === 1) {
        forcedConflict = false;
        // Inject a competing write that bumps version to 2
        const current = await baseStore.getById(args.vaultId);
        current.payload.ownedPersonas.push('p5r_Yoshitsune');
        await baseStore.compareAndSwap({
          vaultId: args.vaultId,
          expectedVersion: 1,
          payload: current.payload,
          updatedAt: Date.now()
        });
        return false; // Force retry in mutateVault!
      }
      return baseStore.compareAndSwap(args);
    }
  };

  const vaultService = createVaultService(racyStore);
  const created = await vaultService.createVault();
  const updated = await vaultService.applyProgressPatch(created.vaultId, 'p5r', {
    currentDay: '6/14',
    setLinkRanks: { Chariot: 7 }
  });

  assert.equal(updated.version, 3);
  const summary = vaultService.summarizeGame(updated.payload, 'p5r');
  assert.equal(summary.currentDay, '6/14');
  assert.equal(summary.socialLinkRanks.Chariot, 7);
  assert.ok(summary.ownedPersonas.includes('Yoshitsune'), 'Competing write must survive optimistic retry');
});

test('VaultService monotonic merge never lowers Confidant ranks', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const { vaultId } = await vaultService.createVault();
  await vaultService.applyProgressPatch(vaultId, 'p5r', { setLinkRanks: { Chariot: 8 } });
  const afterLower = await vaultService.applyProgressPatch(vaultId, 'p5r', { setLinkRanks: { Chariot: 4 } });
  assert.equal(afterLower.payload.socialLinkRanks.p5r_Chariot, 8);
});

test('Unified 12-tool toolkit works end-to-end with Day-by-Day Vault & Spoilers', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const toolkit = createPersonaToolkit({ dataLoader, vaultService });

  // 1. Mint a new vault via update_progress
  const created = await toolkit.callTool('update_progress', {
    game: 'p5r',
    currentDay: '4/12',
    setLinkRanks: { Chariot: 3 },
    addOwnedPersonas: ['Pixie', 'Jack Frost'],
    createIfMissing: true
  });
  assert.equal(created.ok, true);
  assert.ok(created.syncKey.startsWith('pc_'));
  const syncKey = created.syncKey;

  // 2. Today plan uses saved date 4/12 and includes classroom answer
  const today = await toolkit.callTool('get_today_plan', { game: 'p5r', syncKey });
  assert.equal(today.date, '4/12');
  assert.ok(today.classroomAnswers.length > 0);
  assert.match(today.classroomAnswers[0].Answer, /Villains/i);

  // 3. Spoilers are hidden at 4/12 for late-game boss Maruki
  const spoilerBoss = await toolkit.callTool('get_enemy_or_boss', { game: 'p5r', name: 'Maruki', syncKey });
  assert.equal(spoilerBoss.spoilerHidden, true);

  // 4. Advance day & check progress
  const advanced = await toolkit.callTool('update_progress', { game: 'p5r', advanceDay: true, syncKey });
  assert.equal(advanced.progress.currentDay, '4/13');
  assert.ok(advanced.progress.completedDays.includes('4/12'));

  // 5. Forward fusion & skill route planner
  const fused = await toolkit.callTool('fuse_personas', { game: 'p5r', ingredients: ['Regent', 'Jack Frost'] });
  assert.equal(fused.result.name, 'Nekomata');

  const blockedRoute = await toolkit.callTool('plan_skill_route', { game: 'p5r', target: 'Jack Frost', skills: ['Agi'], syncKey });
  assert.deepEqual(blockedRoute.blocked, ['Agi']);

  const naturalRoute = await toolkit.callTool('plan_skill_route', { game: 'p5r', target: 'Pixie', skills: ['Tarukaja'], syncKey });
  assert.equal(naturalRoute.naturalSkills[0].skill, 'Tarukaja');

  const route = await toolkit.callTool('plan_skill_route', { game: 'p5r', target: 'Lilith', skills: ['Agi'], syncKey });
  assert.ok(route.routes.length > 0);

  // 6. Export & re-import backup round-trip
  const exported = await toolkit.callTool('sync_backup', { action: 'export', syncKey });
  assert.equal(exported.backup.schemaVersion, 1);
  assert.equal(exported.backup.currentDays.p5r, '4/13');
});

test('Batch update_progress, shorthand aliases, get_weapon_fusion, and rotate_sync_key', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const toolkit = createPersonaToolkit({ dataLoader, vaultService });

  // 1. Atomic batch update in a single write (version 1 -> 2)
  const created = await vaultService.createVault();
  const batched = await toolkit.callTool('update_progress', {
    game: 'p5r',
    syncKey: created.syncKey,
    currentDay: '5/10',
    batch: [
      { advanceDay: 2, setLinkRanks: { Chariot: 5 } },
      { addOwnedPersonas: ['Yoshitsune'], setLinkRanks: { Lovers: 4 } }
    ]
  });
  assert.equal(batched.version, 2, 'Entire batch must execute in a single atomic write');
  assert.equal(batched.progress.currentDay, '5/12');
  assert.equal(batched.progress.socialLinkRanks.Chariot, 5);
  assert.equal(batched.progress.socialLinkRanks.Lovers, 4);
  assert.ok(batched.progress.ownedPersonas.includes('Yoshitsune'));

  // 2. Alias & typo tolerance
  const yoshi = await toolkit.callTool('search_game_data', { game: 'p5r', query: 'Yoshi', category: 'personas' });
  assert.ok(yoshi.results.some(r => r.name === 'Yoshitsune'));
  const lantern = await toolkit.callTool('get_persona', { game: 'p5r', name: 'jack o lantern' });
  assert.equal(lantern.name, "Jack-o'-Lantern");
  const akechi = await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Akechi', revealSpoilers: true });
  assert.equal(akechi.arcana, 'Justice');

  // 3. Mayoido Antiques weapon fusion + Heart Item link
  const weapons = await toolkit.callTool('get_weapon_fusion', { query: 'Nihil', limit: 5 });
  assert.equal(weapons.shop, 'Mayoido Antiques');
  assert.ok(weapons.total > 50);
  assert.ok(weapons.recipes[0].isNihil);

  // 4. Sync key rotation revokes old key and preserves save data
  const rotated = await toolkit.callTool('rotate_sync_key', { syncKey: created.syncKey });
  assert.equal(rotated.ok, true);
  assert.notEqual(rotated.syncKey, created.syncKey);
  await assert.rejects(() => toolkit.callTool('get_progress', { game: 'p5r', syncKey: created.syncKey }), /Invalid vault sync key/);
  const afterRotate = await toolkit.callTool('get_progress', { game: 'p5r', syncKey: rotated.syncKey });
  assert.equal(afterRotate.currentDay, '5/12');
});

test('find_fusion_path finds valid 1-to-4-step chains including 2-way Special endpoints and respects DLC + owned weighting', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const toolkit = createPersonaToolkit({ dataLoader, vaultService });

  // Verify Pixie -> Alice (Alice is 2-way Special: Belial + Nebiros) with includeDlc: false
  const t0 = performance.now();
  const aliceRes = await toolkit.callTool('find_fusion_path', {
    game: 'p5r',
    from: 'Pixie',
    to: 'Alice',
    includeDlc: false,
    limit: 3
  });
  const elapsedMs = performance.now() - t0;
  assert.equal(aliceRes.from, 'Pixie');
  assert.equal(aliceRes.to, 'Alice');
  assert.equal(aliceRes.includeDlc, false);
  assert.ok(aliceRes.paths.length > 0, 'Should find multi-step path into 2-way Special Fusion Alice');
  assert.ok(elapsedMs < 250, `Expected fast pathfinder, took ${elapsedMs.toFixed(1)}ms`);

  // Verify every single hop in the returned chain actually fuses via fusePair & uses no DLC
  const bundle = await dataLoader.getFusionBundle('p5r');
  const idx = indexFusionData('p5r', bundle.personas, bundle.special, bundle.chart, bundle.gemChart);
  for (const step of aliceRes.paths[0].chain) {
    assert.equal(fusePair(idx, step.left, step.right), step.result, `Invalid fusion hop: ${step.left} + ${step.right} != ${step.result}`);
    assert.ok(!bundle.personas[step.right]?.dlc, `DLC partner ${step.right} leaked when includeDlc: false`);
  }

  // Vault DLC preference persistence (preferences.show_dlc = "false") + outOfPocketCostYen weighting
  const { syncKey } = await vaultService.createVault();
  const saved = await toolkit.callTool('update_progress', {
    game: 'p5r',
    syncKey,
    includeDlc: false,
    addOwnedPersonas: ['Pixie', 'Jack Frost', 'Arsene', 'Agathion']
  });
  assert.equal(saved.progress.includeDlc, false);

  // Subsequent find_fusion_path without explicit includeDlc inherits Vault setting
  const inheritedPath = await toolkit.callTool('find_fusion_path', {
    game: 'p5r',
    from: 'Pixie',
    to: 'Jack Frost',
    syncKey
  });
  assert.equal(inheritedPath.includeDlc, false);
  assert.ok(inheritedPath.paths.length > 0);
  assert.ok(inheritedPath.paths[0].outOfPocketCostYen < inheritedPath.paths[0].totalSummonCostYen, 'Owned Personas should reduce outOfPocketCostYen');

  // P3R DLC detection via `unlock: "Downloadable Content: ..."`
  const p3rPersonas = await dataLoader.getPersonas('p3r');
  const p3rNoDlc = await toolkit.callTool('fuse_personas', {
    game: 'p3r',
    target: 'Jack Frost',
    includeDlc: false,
    limit: 20
  });
  assert.equal(p3rNoDlc.includeDlc, false);
  for (const r of p3rNoDlc.recipes) {
    for (const ing of r.ingredients) {
      assert.doesNotMatch(String(p3rPersonas[ing]?.unlock || ''), /^Downloadable Content/i, `P3R DLC ${ing} leaked`);
    }
  }
});

test('Smart v1.2 tools: get_skill, get_requests, get_negotiation, recommend_personas, fuse_personas modes, and rich get_today_plan', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const toolkit = createPersonaToolkit({ dataLoader, vaultService });
  const { syncKey } = await vaultService.createVault();

  await toolkit.callTool('update_progress', {
    game: 'p5r',
    syncKey,
    currentDay: '5/10',
    includeDlc: false,
    addOwnedPersonas: ['Pixie', 'Arsene', 'Jack Frost', 'Agathion'],
    setLinkRanks: { Chariot: 3, Lovers: 2 },
    completeRequests: ['Beware the Clingy Ex-boyfriend!']
  });

  // 1. get_skill: learners + Electric Chair itemizers
  const skill = await toolkit.callTool('get_skill', { game: 'p5r', name: 'Arms Master', syncKey });
  assert.equal(skill.name, 'Arms Master');
  assert.ok(skill.learnedBy.length > 0);
  assert.ok(skill.skillCardItemizers.length > 0);

  // 2. get_requests: pendingOnly filters out completed requests
  const allReqs = await toolkit.callTool('get_requests', { game: 'p5r', query: 'Clingy', syncKey });
  assert.equal(allReqs.total, 1);
  assert.equal(allReqs.requests[0].completed, true);
  const pendingReqs = await toolkit.callTool('get_requests', { game: 'p5r', query: 'Clingy', pendingOnly: true, syncKey });
  assert.equal(pendingReqs.total, 0);

  // 3. get_negotiation: Shadow personality lookup
  const neg = await toolkit.callTool('get_negotiation', { game: 'p5r', query: 'Upbeat' });
  assert.equal(neg.personality, 'Upbeat');
  assert.ok(neg.guide);

  // 4. recommend_personas: immunity filter + DLC Vault inheritance + spoiler-safe counterEnemy
  const physRec = await toolkit.callTool('recommend_personas', {
    game: 'p5r',
    nullOrBetter: ['Phys'],
    maxLevel: 45,
    syncKey
  });
  assert.equal(physRec.includeDlc, false);
  assert.ok(physRec.recommendations.length > 0);
  assert.ok(physRec.recommendations.every(r => ['Nu', 'Rp', 'Dr'].includes(r.affinities.Phys)));

  const spoilerCounter = await toolkit.callTool('recommend_personas', {
    game: 'p5r',
    counterEnemy: 'Maruki',
    syncKey
  });
  assert.equal(spoilerCounter.spoilerHidden, true);

  // 5. fuse_personas: from, craftableFromOwned, and buildTree
  const fromRes = await toolkit.callTool('fuse_personas', { game: 'p5r', from: 'Pixie', limit: 5, syncKey });
  assert.equal(fromRes.mode, 'forward_from');
  assert.ok(fromRes.fusions.length > 0);

  const craftable = await toolkit.callTool('fuse_personas', { game: 'p5r', craftableFromOwned: true, syncKey });
  assert.equal(craftable.mode, 'craftable_from_owned');
  assert.ok(craftable.craftable.length > 0);

  const treeRes = await toolkit.callTool('fuse_personas', { game: 'p5r', target: 'Alice', buildTree: true, syncKey });
  assert.equal(treeRes.mode, 'tree');
  assert.equal(treeRes.tree.name, 'Alice');
  assert.equal(treeRes.tree.ingredients.length, 2);

  // 6. get_today_plan now includes availableLinks + unlockingRequests
  const today = await toolkit.callTool('get_today_plan', { game: 'p5r', syncKey });
  assert.equal(today.date, '5/10');
  assert.ok(Array.isArray(today.availableLinks) && today.availableLinks.length > 0);
  assert.ok(Array.isArray(today.unlockingRequests));
});

test('Global hybrid skill-build optimizer (optimalPlans) and verification/traceability envelopes', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const toolkit = createPersonaToolkit({ dataLoader, vaultService });

  // 1. Alice build with Skills that have Electric Chair / Alarm itemizers
  const aliceBuild = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Alice',
    skills: ['Spell Master', 'Repel Bless']
  });
  assert.ok(Array.isArray(aliceBuild.optimalPlans) && aliceBuild.optimalPlans.length > 0, 'Should produce globally optimized hybrid plans');
  assert.equal(aliceBuild.verification.kind, 'bounded_optimization');
  assert.equal(aliceBuild.verification.optimality, 'exact_within_depth_and_beam');
  assert.equal(aliceBuild.verification.summonCostModel.type, 'level_formula_estimate');
  assert.equal(aliceBuild.meta.engineVersion, '1.6.0');
  assert.equal(aliceBuild.meta.variant, 'p5r');

  // 2. allowAlarm: false excludes any Fusion Alarm skill cards
  const noAlarmBuild = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Alice',
    skills: ['Spell Master', 'Repel Bless'],
    allowAlarm: false
  });
  assert.equal(noAlarmBuild.allowAlarm, false);
  assert.ok(noAlarmBuild.optimalPlans.every(p => !p.requiresFusionAlarm), 'allowAlarm: false must exclude Alarm-only plans');

  // 3. Owning Alice in Vault unlocks 0-fusion skill_cards_on_owned_target strategy
  const { syncKey } = await vaultService.createVault();
  await toolkit.callTool('update_progress', {
    game: 'p5r',
    syncKey,
    addOwnedPersonas: ['Alice', 'Tsukiyomi Picaro', 'Raphael']
  });
  const ownedAliceBuild = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Alice',
    skills: ['Spell Master', 'Repel Bless'],
    syncKey
  });
  assert.ok(
    ownedAliceBuild.optimalPlans.some(p => p.strategy === 'skill_cards_on_owned_target' && p.fusions === 0),
    'Owning target Persona should unlock 0-fusion skill card application strategy'
  );
  assert.ok(
    ownedAliceBuild.optimalPlans[0].outOfPocketCostYen < aliceBuild.optimalPlans[0].compendiumCostYen,
    'Owned Personas should strictly reduce outOfPocketCostYen'
  );

  // 4. Reverse fusion includes owned outOfPocketCostYen and exact verification label
  const siegfried = await toolkit.callTool('fuse_personas', { game: 'p5r', target: 'Siegfried', limit: 3 });
  assert.equal(siegfried.verification.kind, 'deterministic_calculation');
  assert.equal(siegfried.verification.optimality, 'exact');
  assert.equal(typeof siegfried.recipes[0].outOfPocketCostYen, 'number');

  // 5. Database facts vs heuristic recommendations are cleanly distinguished
  const pixie = await toolkit.callTool('get_persona', { game: 'p5r', name: 'Pixie' });
  assert.equal(pixie.verification.kind, 'database_fact');
  assert.deepEqual(pixie.meta.dataSources, ['personas']);

  const bossPrep = await toolkit.callTool('prepare_for_boss', { game: 'p4g', boss: "Yosuke's Shadow", playerLevel: 5, revealSpoilers: true });
  assert.equal(bossPrep.verification.kind, 'heuristic_recommendation');
  assert.equal(bossPrep.verification.optimality, 'ranked_heuristic');
  assert.equal(bossPrep.verification.summonCostModel.type, 'level_formula_estimate');

  // 6. find_fusion_path distinguishes exact (<=2 steps) vs bounded (3-4 steps)
  const longPath = await toolkit.callTool('find_fusion_path', { game: 'p5r', from: 'Pixie', to: 'Alice', includeDlc: false });
  assert.equal(longPath.verification.optimality, 'exact_within_depth_and_beam');
  assert.equal(longPath.verification.summonCostModel.type, 'level_formula_estimate');

  // 7. inheritanceAudit clearly explains Passive bypass (Repel Bless) vs blocked active skills (Kougaon, Diarahan)
  const mixedAlice = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Alice',
    skills: ['Repel Bless', 'Kougaon', 'Diarahan']
  });
  assert.deepEqual(mixedAlice.blocked, ['Kougaon', 'Diarahan']);
  const repelAudit = mixedAlice.inheritanceAudit.find(a => a.skill === 'Repel Bless');
  const kougaonAudit = mixedAlice.inheritanceAudit.find(a => a.skill === 'Kougaon');
  assert.equal(repelAudit.element, 'Passive');
  assert.equal(repelAudit.inheritable, true);
  assert.match(repelAudit.reason, /Passive skills bypass/i);
  assert.equal(kougaonAudit.element, 'Bless');
  assert.equal(kougaonAudit.inheritable, false);
  assert.equal(mixedAlice.optimalPlans[0].strategy, 'hybrid_fusion_and_cards');
  assert.deepEqual(mixedAlice.optimalPlans[0].fusedSkills, ['Repel Bless']);
  assert.deepEqual(mixedAlice.optimalPlans[0].skillCards.map(c => c.skill).sort(), ['Diarahan', 'Kougaon']);
});



test('a patch leaves preferences alone and P3P ranks land on the right route', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const preferences = { p3p_protagonist: 'FEMC', no_spoilers_mode: 'false', show_dlc: 'false', show_episode_aigis: 'true' };
  const { vaultId } = await vaultService.createVault({ preferences, socialLinkRanks: { p3p_femc_Magician: 6, p3p_male_Sun: 3 } });
  const { payload } = await vaultService.applyProgressPatch(vaultId, 'p3p', { setLinkRanks: { Star: 4 }, pinLinks: ['Moon'] });
  assert.deepEqual(payload.preferences, preferences);
  assert.deepEqual(payload.socialLinkRanks, { p3p_femc_Magician: 6, p3p_male_Sun: 3, p3p_femc_Star: 4 });
  assert.deepEqual(payload.pinnedSocialLinks, ['p3p_femc_Moon']);
  assert.deepEqual(vaultService.summarizeGame(payload, 'p3p').socialLinkRanks, { Magician: 6, male_Sun: 3, Star: 4 });
});

test('social stats merge upwards, follow un-ticks and never take bad values', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const stats = { p5r_Charm: 3, p5r_Guts: 6, p5r_Kindness: 1, p5r_Courage: 3, p4g_Expression: 5, p3p_Courage: 6, p5r_Knowledge: '4', bad: 2 };
  const { vaultId, payload: first } = await vaultService.createVault({ socialStats: stats });
  const kept = { p5r_Charm: 3, p4g_Expression: 5, p3p_Courage: 6 };
  assert.deepEqual(first.socialStats, kept);
  // An older app that does not know stats, then a device with a lower and a new one
  await vaultService.importBackup(vaultId, { socialLinkRanks: { p5r_Sun: 4 } });
  let { payload } = await vaultService.importBackup(vaultId, { socialStats: { p5r_Charm: 2, p5r_Guts: 4 } });
  assert.deepEqual(payload.socialStats, { ...kept, p5r_Guts: 4 });
  assert.deepEqual(vaultService.summarizeGame(payload, 'p5r').socialStats, { Knowledge: 1, Guts: 4, Proficiency: 1, Kindness: 1, Charm: 3 });
  assert.equal(vaultService.summarizeGame(payload, 'p4').socialStats, undefined);
  // One device lowers Charm from 3 to 2
  ({ payload } = await vaultService.importBackup(vaultId, { socialStats: { p5r_Charm: 2 }, removed: { 'p5r/main/0/socialStats': { p5r_Charm: '3' } } }));
  assert.deepEqual(payload.socialStats, { ...kept, p5r_Charm: 2, p5r_Guts: 4 });
});

test('Haru needs Proficiency at rank 2 in Persona 5 and at rank 4 in Royal', async () => {
  const needs = async (game, rank) => (await dataLoader.getSocialLinks(game)).Empress['Rank Up Progression'][rank];
  assert.match((await needs('p5', 'Rank 2')).Requirements, /Proficiency Lv 5/);
  assert.equal((await needs('p5', 'Rank 4')).Requirements, undefined);
  assert.equal((await needs('p5r', 'Rank 2')).Requirements, undefined);
  assert.match((await needs('p5r', 'Rank 4')).Requirements, /Proficiency Lv 5/);
  for (const game of ['p5', 'p5r']) assert.ok(!JSON.stringify(await dataLoader.getSocialLinks(game)).includes('"P5 Requirements"'));
});

test('an assistant patch goes to the active playthrough only, and a date can be moved back', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const { vaultId } = await vaultService.createVault({
    currentDays: { p5r: '4/20' },
    playthroughs: { p5r: { active: 'ng2', slots: [
      { id: 'main', name: 'First', progress: { ownedPersonas: ['p5_p5r_Arsene'], currentDay: '12/20', completedQuests: ['p5r_quest_1'],
        completedRequests: [{ gameId: 'p5r', name: 'A Request', isCompleted: true, episodeAigis: false }] } },
      { id: 'ng2', name: 'Second', run: 2, undo: { currentDay: '9/9' } }
    ] } }
  });
  await vaultService.applyProgressPatch(vaultId, 'p5r', { addOwnedPersonas: ['Pixie'], currentDay: '5/1' });
  const { payload } = await vaultService.applyProgressPatch(vaultId, 'p5r', { currentDay: '4/25', allowBacktrackDate: true });
  const [main, second] = payload.playthroughs.p5r.slots;
  assert.deepEqual(main.progress.ownedPersonas, ['p5r_Arsene']);
  assert.equal(main.progress.currentDay, '12/20');
  assert.equal(main.progress.completedRequests.length, 1);
  assert.deepEqual(main.progress.completedQuests, ['p5r_quest_1']);
  assert.deepEqual(second.progress.ownedPersonas, ['p5r_Pixie']);
  assert.equal(second.run, 2);
  assert.equal(second.undo.currentDay, '9/9');
  assert.equal(payload.currentDays.p5r, '4/25');
  assert.deepEqual(payload.ownedPersonas, ['p5r_Pixie']);
});

test('saved builds and planner levels travel in the vault, and bad ones are dropped', async () => {
  const vaultService = createVaultService(createMemoryVaultStore());
  const { payload } = await vaultService.createVault({
    personaBuilds: { 'p5r/Arsene': { role: 'damage', skills: ['Eiha'] }, 'p5r/Pixie': { role: 'healer', skills: null }, 'zz/X': { role: 'damage' }, 'p5r/Bad': { role: 'x' } },
    plannerLevels: { p5r: 40, p3r_aigis: 70, p4: 100, nope: 5 }
  });
  assert.deepEqual(payload.personaBuilds, { 'p5r/Arsene': { role: 'damage', skills: ['Eiha'] }, 'p5r/Pixie': { role: 'healer' } });
  assert.deepEqual(payload.plannerLevels, { p5r: 40, p3r_aigis: 70 });
});

test('get_today_plan says which half of the day is free and only offers links that fit', async () => {
  const toolkit = createPersonaToolkit({ dataLoader, vaultService: createVaultService(createMemoryVaultStore()) });
  const plan = (game, date) => toolkit.callTool('get_today_plan', { game, date, noSpoilers: false });
  const story = await plan('p5r', '8/25');
  assert.deepEqual(story.freeTime, { daytime: false, evening: true, summary: 'Free in the evening, daytime is taken' });
  assert.ok(story.availableLinks.length > 0 && story.availableLinks.every(l => l.time !== 'Daytime'));
  const moon = await plan('p3r', '7/7');
  assert.equal(moon.freeTime.evening, false);
  assert.ok(moon.availableLinks.length > 0 && moon.availableLinks.every(l => l.time !== 'Evening'));
  const exam = await plan('p5r', '5/11');
  assert.deepEqual([exam.freeTime.daytime, exam.freeTime.evening, exam.availableLinks.length], [null, null, 0]);
});
