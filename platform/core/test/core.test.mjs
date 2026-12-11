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
      assert.equal(fusePair(idx, a, b) || '', want, `${id}: ${a} + ${b}`);
      assert.equal(fusePair(idx, b, a) || '', want, `${id}: ${b} + ${a}`);
    }
    for (const [a, b, c, want] of fixtures[id].trios) {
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
