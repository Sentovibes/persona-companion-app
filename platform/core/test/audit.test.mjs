import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  VALID_GAMES,
  fusePair,
  indexFusionData,
  createMemoryVaultStore,
  createVaultService,
  createPersonaToolkit
} from '../src/index.js';
import { createFsDataLoader } from '../src/node.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DATA_DIR = path.join(ROOT, 'docs/data');
const dataLoader = createFsDataLoader(DATA_DIR);

function makeToolkit() {
  const vaultService = createVaultService(createMemoryVaultStore());
  return { vaultService, toolkit: createPersonaToolkit({ dataLoader, vaultService }) };
}

test('Audit 1: Fusion accuracy, hop-by-hop verification, and requiredDlc tags across P3R, P4G, and P5R', async () => {
  const { toolkit } = makeToolkit();

  // Known benchmark: P3R & P5R Siegfried reverse recipes (non-DLC pairs are real and verified)
  const p3rSieg = await toolkit.callTool('fuse_personas', { game: 'p3r', target: 'Siegfried', includeDlc: false, limit: 5 });
  assert.ok(p3rSieg.totalRecipes > 100);
  const sieg = await toolkit.callTool('fuse_personas', { game: 'p5r', target: 'Siegfried', includeDlc: false, limit: 5 });
  assert.ok(sieg.totalRecipes > 30);
  assert.equal(sieg.verification.optimality, 'exact');
  for (const r of sieg.recipes) {
    assert.deepEqual(r.requiredDlc, [], 'Non-DLC query must have empty requiredDlc');
    const check = await toolkit.callTool('fuse_personas', { game: 'p5r', ingredients: r.ingredients.map(i => i.name), includeDlc: false });
    assert.equal(check.result?.name, 'Siegfried', `Reverse recipe ${r.ingredients.map(i => i.name).join(' + ')} must fuse forward to Siegfried`);
  }

  // Known benchmark: P5R Parvati -> Raphael 1-step chain
  const parvati = await toolkit.callTool('find_fusion_path', { game: 'p5r', from: 'Parvati', to: 'Raphael', limit: 3 });
  assert.ok(parvati.paths.length > 0);
  assert.equal(parvati.paths[0].steps, 1);
  assert.equal(parvati.verification.optimality, 'exact');
  assert.ok(Array.isArray(parvati.paths[0].requiredDlc));

  // Hop-by-hop verification across P3R, P4G, and P5R multi-step paths
  const cases = [
    { game: 'p3r', from: 'Orpheus', to: 'Jack Frost', includeDlc: false },
    { game: 'p4g', from: 'Izanagi', to: 'Jack Frost', includeDlc: false },
    { game: 'p5r', from: 'Arsene', to: 'Alice', includeDlc: false }
  ];
  for (const c of cases) {
    const res = await toolkit.callTool('find_fusion_path', c);
    assert.ok(res.paths.length > 0, `Expected path for ${c.game}: ${c.from} -> ${c.to}`);
    assert.deepEqual(res.paths[0].requiredDlc, [], `Non-DLC path in ${c.game} must have empty requiredDlc`);
    const bundle = await dataLoader.getFusionBundle(c.game);
    const idx = indexFusionData(c.game, bundle.personas, bundle.special, bundle.chart, bundle.gemChart);
    for (const step of res.paths[0].chain) {
      assert.equal(fusePair(idx, step.left, step.right), step.result, `${c.game} hop failed: ${step.left} + ${step.right}`);
    }
  }

  // When includeDlc: true uses a DLC itemizer (Kaguya Picaro -> Diarahan), requiredDlc explicitly flags it
  const dlcPlan = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Alice',
    skills: ['Diarahan'],
    includeDlc: true
  });
  const kaguyaPlan = dlcPlan.optimalPlans.find(p => p.skillCards.some(c => c.persona === 'Kaguya Picaro'));
  if (kaguyaPlan) {
    assert.ok(kaguyaPlan.requiredDlc.includes('Kaguya Picaro'), 'Plan using DLC itemizer Kaguya Picaro must list it in requiredDlc');
  }
});

test('Audit 2: Skill inheritance matrix (Passive, Active blocked, Unique rank>=90, Treasure Demon uncraftable)', async () => {
  const { toolkit } = makeToolkit();

  // Passive vs Active blocked on Curse-inheritance Alice
  const alice = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Alice',
    skills: ['Repel Bless', 'Kougaon', 'Diarahan']
  });
  assert.deepEqual(alice.blocked, ['Kougaon', 'Diarahan']);
  assert.equal(alice.inheritanceAudit.find(a => a.skill === 'Repel Bless').inheritable, true);
  assert.equal(alice.inheritanceAudit.find(a => a.skill === 'Kougaon').inheritable, false);
  assert.equal(alice.inheritanceAudit.find(a => a.skill === 'Diarahan').inheritable, false);

  // Exclusive / Unique skill (rank >= 90): Hassou Tobi cannot be inherited onto Titania
  const unique = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Titania',
    skills: ['Hassou Tobi']
  });
  assert.deepEqual(unique.blocked, ['Hassou Tobi']);
  assert.equal(unique.routes.length, 0);
  assert.equal(unique.inheritanceAudit[0].inheritable, false);
  assert.match(unique.inheritanceAudit[0].reason, /Exclusive\/unique/i);

  // Ice-inheritance Jack Frost blocks Fire (Agi)
  const frost = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Jack Frost',
    skills: ['Agi']
  });
  assert.deepEqual(frost.blocked, ['Agi']);
  assert.equal(frost.inheritanceAudit[0].element, 'Fire');
  assert.equal(frost.inheritanceAudit[0].inheritable, false);
  assert.match(frost.inheritanceAudit[0].reason, /Blocked by Ice inheritance/i);
});

test('Audit 3: Explainable diagnostics when constraints block routes, paths, or recipes', async () => {
  const { toolkit } = makeToolkit();

  // 1. 5-way Special Fusion endpoint (Yoshitsune) in find_fusion_path
  const yoshiPath = await toolkit.callTool('find_fusion_path', { game: 'p5r', from: 'Pixie', to: 'Yoshitsune' });
  assert.equal(yoshiPath.totalPathsFound, 0);
  assert.equal(yoshiPath.diagnostics.status, 'no_path_found');
  assert.ok(yoshiPath.diagnostics.constraintsTriggered.some(c => /5-Persona Special Fusion/i.test(c) && /Okuninushi/.test(c)));
  assert.ok(yoshiPath.diagnostics.suggestions.some(s => /fuse_personas/i.test(s)));

  // 2. ownedOnly: true with empty Vault in find_fusion_path
  const ownedPath = await toolkit.callTool('find_fusion_path', { game: 'p5r', from: 'Pixie', to: 'Jack Frost', ownedOnly: true });
  assert.equal(ownedPath.totalPathsFound, 0);
  assert.ok(ownedPath.diagnostics.constraintsTriggered.some(c => /ownedOnly is true/i.test(c)));

  // 3. Blocked skill whose only Skill Card requires Fusion Alarm when allowAlarm: false
  const noAlarmKougaon = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Alice',
    skills: ['Kougaon'],
    allowAlarm: false
  });
  assert.equal(noAlarmKougaon.optimalPlans.length, 0);
  assert.equal(noAlarmKougaon.diagnostics.status, 'no_complete_plan_found');
  assert.ok(noAlarmKougaon.diagnostics.constraintsTriggered.some(c => /Fusion Alarm/i.test(c)));
  assert.ok(noAlarmKougaon.diagnostics.suggestions.some(s => /allowAlarm: true/i.test(s)));

  // 4. fuse_personas with ownedOnly: true and empty Vault
  const ownedRecipes = await toolkit.callTool('fuse_personas', { game: 'p5r', target: 'Siegfried', ownedOnly: true });
  assert.equal(ownedRecipes.totalRecipes, 0);
  assert.equal(ownedRecipes.diagnostics.status, 'no_recipes_found');
  assert.ok(ownedRecipes.diagnostics.constraintsTriggered.some(c => /ownedOnly is true/i.test(c)));

  // 5. fuse_personas on uncraftable Treasure Demon Regent
  const regentRecipes = await toolkit.callTool('fuse_personas', { game: 'p5r', target: 'Regent' });
  assert.equal(regentRecipes.totalRecipes, 0);
  assert.equal(regentRecipes.diagnostics.status, 'no_recipes_found');
  assert.ok(regentRecipes.diagnostics.constraintsTriggered.some(c => /no fusion recipes/i.test(c)));
});

test('Audit 4: Cross-game separation across all 7 games + Episode Aigis', async () => {
  const { toolkit } = makeToolkit();

  for (const game of VALID_GAMES) {
    const search = await toolkit.callTool('search_game_data', { game, query: 'Jack Frost', category: 'personas' });
    assert.equal(search.game, game);
    assert.ok(search.results.some(r => r.name === 'Jack Frost'), `Jack Frost must exist in ${game}`);

    const persona = await toolkit.callTool('get_persona', { game, name: 'Jack Frost' });
    assert.equal(persona.meta.game, game);
    assert.equal(persona.verification.kind, 'database_fact');
    assert.ok(persona.meta.sourceUrls?.length > 0, `${game} missing meta.sourceUrls`);
    for (const url of persona.meta.sourceUrls) {
      const rel = url.replace('https://sentovibes.github.io/persona-companion-app/data/', '');
      assert.ok(fs.existsSync(path.join(DATA_DIR, rel)), `Broken sourceUrl in ${game}: ${url}`);
    }
  }

  // P3R Episode Aigis variant stays tagged p3r_aigis and points to real Aigis dataset
  const aigisJack = await toolkit.callTool('get_persona', { game: 'p3r', name: 'Jack Frost', aigis: true });
  assert.equal(aigisJack.meta.variant, 'p3r_aigis');
  for (const url of aigisJack.meta.sourceUrls) {
    const rel = url.replace('https://sentovibes.github.io/persona-companion-app/data/', '');
    assert.ok(fs.existsSync(path.join(DATA_DIR, rel)), `Broken Aigis sourceUrl: ${url}`);
  }

  // P3P FeMC route returns distinct FeMC social links (Shinjiro in Dorm Lounge vs Male MC Nozomi in Paulownia Mall)
  const femcMoon = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Moon', femc: true });
  const maleMoon = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Moon', femc: false });
  assert.equal(femcMoon.data.Details.Location, 'Dorm Lounge');
  assert.notEqual(maleMoon.data.Details.Location, 'Dorm Lounge');

  // P3R Mayoido weapon fusion + P4G Shuffle Time + P5R Leblanc TV Quiz stay game-isolated
  const mayoido = await toolkit.callTool('get_weapon_fusion', { query: 'Nihil', limit: 3 });
  assert.equal(mayoido.shop, 'Mayoido Antiques');
  const p4gShuffle = await toolkit.callTool('get_negotiation', { game: 'p4g' });
  assert.equal(p4gShuffle.series, 'p4');
  const p5rTv = await toolkit.callTool('get_classroom_answer', { game: 'p5r', date: '5/26' });
  assert.ok((p5rTv.tvQuizzes || []).length > 0, 'P5R 5/26 should include Leblanc TV Quiz');
  const p4gNoTv = await toolkit.callTool('get_classroom_answer', { game: 'p4g', date: '5/26' });
  assert.equal(p4gNoTv.tvQuizzes, undefined, 'P4G must never receive P5R TV Quiz answers');
});

test('Audit 5: API reliability, invalid inputs, limit clamping, and 20-tool contract check', async () => {
  const { toolkit } = makeToolkit();

  // Exact 20 tools with complete MCP annotations
  assert.equal(toolkit.definitions.length, 20);
  for (const def of toolkit.definitions) {
    assert.ok(def.name && def.description && def.inputSchema);
    assert.ok(def.annotations?.title, `${def.name} missing annotations.title`);
    assert.equal(typeof def.annotations?.readOnlyHint, 'boolean', `${def.name} missing readOnlyHint`);
    assert.equal(def.annotations?.openWorldHint, false, `${def.name} must set openWorldHint: false`);
  }

  // Invalid game IDs reject cleanly with descriptive error
  for (const badGame of ['p6', '', '../etc/passwd', null]) {
    await assert.rejects(
      () => toolkit.callTool('get_persona', { game: badGame, name: 'Pixie' }),
      /Invalid game/i
    );
  }

  // Unknown entity names return structured { error } without crashing
  const unknownPersona = await toolkit.callTool('get_persona', { game: 'p5r', name: 'NotARealPersonaXYZ' });
  assert.match(unknownPersona.error, /not found/i);
  const unknownSkill = await toolkit.callTool('get_skill', { game: 'p5r', name: 'NotARealSkillXYZ' });
  assert.match(unknownSkill.error, /not found/i);
  const unknownEnemy = await toolkit.callTool('get_enemy_or_boss', { game: 'p5r', name: 'NotARealEnemyXYZ' });
  assert.match(unknownEnemy.error, /not found/i);

  // Oversized limits clamp safely
  const clamped = await toolkit.callTool('fuse_personas', { game: 'p5r', target: 'Siegfried', limit: 99999 });
  assert.ok(clamped.recipes.length <= 25, 'fuse_personas limit must clamp at <= 25');
});

test('Audit 6: Regressions — playerLevel cap, ownedOnly intermediates, spoiler leaks, allowAlarm itemizers, Rank 1 Auto, Vault dedup & date ranges', async () => {
  const { vaultService, toolkit } = makeToolkit();

  // 1. plan_skill_route strictly enforces playerLevel cap (no Lv. 93 Lucifer when playerLevel=85)
  const cappedAlice = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Alice',
    skills: ['Repel Bless', 'Spell Master', 'Concentrate'],
    playerLevel: 85,
    allowAlarm: false,
    includeDlc: false
  });
  for (const p of cappedAlice.optimalPlans) {
    assert.ok(p.maxLevel <= 85, `optimalPlan exceeded playerLevel 85: maxLevel=${p.maxLevel}`);
    assert.equal(p.needsLevel, 0);
  }
  for (const r of cappedAlice.routes) {
    assert.ok(r.maxLevel <= 85, `route exceeded playerLevel 85: maxLevel=${r.maxLevel}`);
  }
  // 4. allowAlarm: false filters Alarm-only itemizers out of returned itemizers map
  for (const list of Object.values(cappedAlice.itemizers || {})) {
    assert.ok(list.every(item => !item.isAlarm), 'allowAlarm: false must exclude isAlarm itemizers from returned itemizers');
  }
  if (cappedAlice.optimalPlans.length === 0) {
    assert.ok(cappedAlice.diagnostics?.constraintsTriggered.some(c => /playerLevel \(85\)/i.test(c)));
  }

  // 2. find_fusion_path with ownedOnly: true allows unowned intermediate fusions (e.g. Naga / Mothman -> Ose)
  const { syncKey } = await vaultService.createVault();
  await toolkit.callTool('update_progress', {
    game: 'p3r',
    syncKey,
    currentDay: '6/9',
    addOwnedPersonas: ['Pixie', 'Rakshasa', 'Saki Mitama']
  });
  const osePath = await toolkit.callTool('find_fusion_path', {
    game: 'p3r',
    from: 'Rakshasa',
    to: 'Ose',
    ownedOnly: true,
    syncKey
  });
  assert.ok(osePath.totalPathsFound > 0, 'Should find ownedOnly path through unowned intermediate (Naga/Mothman)');
  assert.equal(osePath.paths[0].outOfPocketCostYen, 0, 'All summoned partners in ownedOnly path are owned (¥0 OOP)');

  // 3. No Spoilers Mode hides P3R Aeon at 6/9, P5R Faith ranks 6-10 before 1/13, and Great Seal Nyx text
  const p3rAeon = await toolkit.callTool('get_social_link', { game: 'p3r', arcanaOrName: 'Aeon', syncKey });
  assert.equal(p3rAeon.spoilerHidden, true, 'P3R Aeon must be concealed on 6/9 (unlocks 1/8)');

  const nyxSearch = await toolkit.callTool('search_game_data', { game: 'p3r', query: 'Nyx', syncKey });
  assert.ok(nyxSearch.results.length > 0);
  for (const item of nyxSearch.results) {
    assert.doesNotMatch(JSON.stringify(item), /\bNyx\b/i, `search_game_data leaked "Nyx" in ${item.type}: ${JSON.stringify(item)}`);
  }

  await toolkit.callTool('update_progress', { game: 'p5r', syncKey, currentDay: '7/1' });
  const p5rFaithLate = await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Faith', rank: 8, syncKey });
  assert.equal(p5rFaithLate.spoilerHidden, true, 'P5R Faith Rank 8 must be concealed before 1/13');
  const p5rFaithEarly = await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Faith', rank: 2, syncKey });
  assert.equal(p5rFaithEarly.spoilerHidden, undefined);
  assert.ok(p5rFaithEarly.details, 'P5R Faith Rank 2 should be visible on 7/1');

  // 5. get_social_link rank: 1 resolves "Rank 1: Auto" and falls back cleanly on links starting at Rank 2
  const femcFortune1 = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Fortune', femc: true, rank: 1 });
  assert.ok(femcFortune1.details && femcFortune1.details['Rank 1: Auto'], 'Should resolve "Rank 1: Auto" under Rank Up Progression');
  const p5rChariot1 = await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Chariot', rank: 1 });
  assert.ok(p5rChariot1.details, 'Rank 1 should return automatic-unlock fallback instead of null');

  // 6a. Duplicate SERIES_PREFIX ownedPersonas (p3_p3r_Pixie + p3r_Pixie) deduplicate cleanly in get_progress
  await toolkit.callTool('sync_backup', {
    action: 'import',
    syncKey,
    backup: { ownedPersonas: ['p3_p3r_Pixie', 'p3_p3r_Rakshasa', 'p3_p3r_Saki Mitama'] }
  });
  const prog = await toolkit.callTool('get_progress', { game: 'p3r', syncKey });
  assert.equal(prog.counts.ownedPersonas, 3, 'Duplicate series-prefixed ownedPersonas must collapse to 3, not 6');
  assert.equal(prog.ownedPersonas.length, 3);

  // 6b. Date range input "6/8..6/15" returns clean validation error instead of silently truncating
  const rangeErr = await toolkit.callTool('get_today_plan', { game: 'p3r', date: '6/8..6/15' });
  assert.match(rangeErr.error, /Date ranges/i);

  // 6c. P3R 6/8 guide no longer mentions legacy P3/FES Yukari unavailability
  const p3r68 = await toolkit.callTool('get_today_plan', { game: 'p3r', date: '6/8' });
  assert.doesNotMatch(p3r68.guide.description, /P3\/FES Yukari is unavailable/i);
});

