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
  const femcMoon = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Moon', femc: true, revealSpoilers: true });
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
  const femcFortune1 = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Fortune', femc: true, rank: 1, revealSpoilers: true });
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

test('Audit 7: 16 cross-game stress-test regressions (Specials, Gems, Exclusive skills, Boss aliases, Negotiation, Spoilers, Vault & Hygiene)', async () => {
  const { toolkit, vaultService } = makeToolkit();
  // 1. P3FES & P3P Orpheus Telos is a 6-way Special Fusion (not triangle-fusable)
  for (const g of ['p3fes', 'p3p']) {
    const ot = await toolkit.callTool('fuse_personas', { game: g, target: 'Orpheus Telos', includeTriangle: true });
    assert.equal(ot.isSpecial, true, `${g} Orpheus Telos must be a Special Fusion`);
    assert.equal(ot.recipes.length, 1);
    assert.deepEqual(
      ot.recipes[0].ingredients.map(i => i.name),
      ['Thanatos', 'Asura', 'Chi You', 'Metatron', 'Helel', 'Messiah']
    );
  }

  // 2. P5 & P5R Treasure Demon + Treasure Demon fusion returns null
  for (const g of ['p5', 'p5r']) {
    const gemFuse = await toolkit.callTool('fuse_personas', { game: g, ingredients: ['Regent', "Queen's Necklace"] });
    assert.equal(gemFuse.result, null, `${g} Treasure Demon + Treasure Demon must not fuse`);
  }

  // 3 & 9. Exclusive skills blocked outside P5R + case-insensitive skill lookup
  const p3rExcl = await toolkit.callTool('plan_skill_route', {
    game: 'p3r',
    target: 'Siegfried',
    skills: ['Sinful Shell', 'Morning Star']
  });
  for (const audit of p3rExcl.inheritanceAudit) {
    assert.equal(audit.inheritable, false, `P3R ${audit.skill} must be non-inheritable exclusive`);
    assert.match(audit.reason, /exclusive|unique/i);
  }

  const p4gExcl = await toolkit.callTool('plan_skill_route', {
    game: 'p4g',
    target: 'Izanagi',
    skills: ['Hassou Tobi', 'Die For Me!', 'Morning Star'] // Note capital 'F' in 'Die For Me!'
  });
  for (const audit of p4gExcl.inheritanceAudit) {
    assert.equal(audit.inheritable, false, `P4G ${audit.skill} must be non-inheritable exclusive`);
    assert.notEqual(audit.element, 'Unknown', `Case-insensitive lookup must resolve ${audit.skill}`);
  }
  assert.ok(p4gExcl.inheritanceAudit.some(a => a.skill === 'Die for Me!'), 'Die For Me! should canonicalize to Die for Me!');

  // 4. P4G Shadow Yukiko matches Yukiko's Shadow boss guide and excludes Fire-weak counters
  const yukiko = await toolkit.callTool('prepare_for_boss', { game: 'p4g', boss: 'Shadow Yukiko', revealSpoilers: true });
  assert.ok(yukiko.team.strategy, 'Shadow Yukiko must resolve Yukiko\'s Shadow guide');
  assert.ok(yukiko.boss.weaknesses.includes('Ice'));
  assert.ok(yukiko.boss.attackElements.includes('fire'), 'Must infer Fire attacks from guide');
  for (const p of [...yukiko.yourPersonas, ...yukiko.fuseNext]) {
    assert.notEqual(p.affinities?.Fire, 'Wk', `Recommended counter ${p.name} must not be Weak to Fire`);
  }

  // 5. find_fusion_path never uses target Persona as an ingredient in its own fusion chain
  const arsenePath = await toolkit.callTool('find_fusion_path', {
    game: 'p5r',
    from: 'Orpheus',
    to: 'Arsene',
    includeDlc: false
  });
  assert.ok(arsenePath.paths.length > 0);
  for (const path of arsenePath.paths) {
    for (const step of path.chain) {
      assert.notEqual(step.left, 'Arsene', 'Target Arsene must never be used as left ingredient');
      assert.notEqual(step.right, 'Arsene', 'Target Arsene must never be used as right ingredient');
    }
  }

  // 6. get_negotiation filters P5/P5R shadows by query, splits P5 vs P5R, and excludes bosses/Mementos targets
  const p5Jack = await toolkit.callTool('get_negotiation', { game: 'p5', query: 'Jack Frost' });
  assert.equal(p5Jack.totalMatches, 1);
  assert.equal(p5Jack.shadows[0].persona_name, 'Jack Frost');

  const p5All = await toolkit.callTool('get_negotiation', { game: 'p5' });
  const p5Shadows = p5All.data.shadows;
  assert.ok(p5Shadows.length > 50);
  assert.ok(p5Shadows.every(s => !/^(Shadow |Justine|Caroline|Lavenza)/i.test(s.name)), 'Must exclude bosses & Mementos targets');
  assert.ok(p5Shadows.every(s => s.arcana !== 'Councillor' && s.arcana !== 'Faith'), 'Vanilla P5 must not leak Councillor/Faith arcanas');
  assert.ok(p5Shadows.every(s => s.persona_name !== 'Hastur' && s.persona_name !== 'Fafnir'), 'Vanilla P5 must not leak Royal Personas');

  // 7. get_negotiation for P3FES / P3P uses classic Shuffle Time (no P3R Theurgy/Arcana Burst/Monad/J-Q-K)
  for (const g of ['p3fes', 'p3p']) {
    const shuf = await toolkit.callTool('get_negotiation', { game: g });
    assert.equal(shuf.series, 'p3_classic');
    const serialized = JSON.stringify(shuf.data);
    assert.doesNotMatch(serialized, /Theurgy|Arcana Burst|Monad Passage|Rank J|Rank Q|Rank K/i, `${g} Shuffle Time must not leak P3R mechanics`);
  }

  // 8. prepare_for_boss never suggests unfusable Treasure Demons (e.g. Queen's Necklace) in fuseNext
  const madarame = await toolkit.callTool('prepare_for_boss', { game: 'p5', boss: 'Shadow Madarame', revealSpoilers: true });
  for (const p of madarame.fuseNext) {
    assert.notEqual(p.name, "Queen's Necklace", 'Unfusable Treasure Demon must not appear in fuseNext');
    assert.ok(p.recipe && p.recipe.ingredients.length >= 2, `fuseNext entry ${p.name} must have a valid recipe`);
  }

  // 10 & 11 & 12 & 13. Spoilers on 12/25 upcoming & Great Seal get_skill + Confidant unlock/cutoff + Arcana validation + Invalid date
  const { syncKey } = await vaultService.createVault();
  await toolkit.callTool('update_progress', { game: 'p5r', syncKey, currentDay: '12/25', noSpoilersMode: true });
  const dec25 = await toolkit.callTool('get_today_plan', { game: 'p5r', date: '12/25', syncKey });
  assert.doesNotMatch(JSON.stringify(dec25.upcoming), /Maruki/i, '12/25 upcoming must mask 3rd-semester Maruki Palace spoiler');

  const may1 = await toolkit.callTool('get_today_plan', { game: 'p5r', date: '5/1' });
  const may1Arcanas = new Set(may1.availableLinks.map(l => l.arcana));
  for (const locked of ['Emperor', 'Priestess', 'Fortune', 'Hermit', 'Hanged', 'Hanged Man', 'Sun']) {
    assert.ok(!may1Arcanas.has(locked), `P5R ${locked} must not be available on 5/1 before unlock date`);
  }
  const jan15 = await toolkit.callTool('get_today_plan', { game: 'p5r', date: '1/15' });
  assert.ok(!jan15.availableLinks.some(l => l.arcana === 'Sun'), 'P5R Sun must not appear on 1/15 past 11/13 deadline');
  assert.match(JSON.stringify(jan15.upcoming), /Maruki/i, '1/15 upcoming should show 2/2 Maruki Palace deadline after 1/9 reveal');

  await toolkit.callTool('update_progress', { game: 'p3r', syncKey, currentDay: '6/9', noSpoilersMode: true });
  const greatSeal = await toolkit.callTool('get_skill', { game: 'p3r', name: 'Great Seal', syncKey });
  assert.equal(greatSeal.spoilerHidden, true, 'get_skill must conceal Great Seal on 6/9 under No Spoilers Mode');
  assert.doesNotMatch(JSON.stringify(greatSeal), /\bNyx\b/i);

  const badLinkPatch = await toolkit.callTool('update_progress', {
    game: 'p5r',
    syncKey,
    setLinkRanks: { Chariot: 99, FakeArcana: 5, Lovers: 3 }
  });
  assert.ok(badLinkPatch.warnings?.length >= 2, 'Should return warnings for FakeArcana and out-of-range Chariot: 99');
  assert.equal(badLinkPatch.progress.socialLinkRanks.FakeArcana, undefined, 'FakeArcana must not persist');
  assert.equal(badLinkPatch.progress.socialLinkRanks.Chariot, undefined, 'Out-of-range Chariot: 99 must not persist');
  assert.equal(badLinkPatch.progress.socialLinkRanks.Lovers, 3, 'Valid Lovers: 3 should persist');

  // Legacy invalid Arcana keys imported from older backups are auto-scrubbed during merge/export
  await toolkit.callTool('sync_backup', {
    action: 'import',
    syncKey,
    backup: { socialLinkRanks: { p5r_FakeArcana: 5, p5r_Death: 4 } }
  });
  const cleanedProg = await toolkit.callTool('get_progress', { game: 'p5r', syncKey });
  assert.equal(cleanedProg.socialLinkRanks.FakeArcana, undefined, 'Legacy p5r_FakeArcana must be auto-scrubbed');
  assert.equal(cleanedProg.socialLinkRanks.Death, 4, 'Valid imported p5r_Death must remain');

  const badDate = await toolkit.callTool('get_today_plan', { game: 'p5r', date: '13/45' });
  assert.match(badDate.error, /Invalid in-game date/i, 'Invalid date 13/45 must return explicit invalid-date error');

  // 14. get_persona diacritic normalization ("Arsène") and isDlc flag ("Kaguya")
  const arsene = await toolkit.callTool('get_persona', { game: 'p5r', name: 'Arsène' });
  assert.equal(arsene.name, 'Arsene');
  assert.equal(arsene.isDlc, false);
  const kaguya = await toolkit.callTool('get_persona', { game: 'p5r', name: 'Kaguya' });
  assert.equal(kaguya.isDlc, true);

  // 15. find_fusion_path steps: 0 includes meta/verification & sync_backup export canonicalizes ownedPersonas
  const selfPath = await toolkit.callTool('find_fusion_path', { game: 'p5r', from: 'Pixie', to: 'Pixie' });
  assert.equal(selfPath.totalPathsFound, 1);
  assert.equal(selfPath.paths[0].steps, 0);
  assert.ok(selfPath.meta && selfPath.verification, 'steps: 0 self-path must include meta and verification');

  await toolkit.callTool('update_progress', { game: 'p3r', syncKey, addOwnedPersonas: ['Orpheus'] });
  await toolkit.callTool('sync_backup', { action: 'import', syncKey, backup: { ownedPersonas: ['p3_p3r_Orpheus'] } });
  const exported = await toolkit.callTool('sync_backup', { action: 'export', syncKey });
  assert.deepEqual(
    exported.backup.ownedPersonas.filter(k => /Orpheus$/.test(k)),
    ['p3r_Orpheus'],
    'sync_backup export must canonicalize p3_p3r_Orpheus and p3r_Orpheus to a single entry'
  );
  assert.equal(exported.backup.socialLinkRanks.p5r_FakeArcana, undefined, 'sync_backup export must omit legacy p5r_FakeArcana');

  // 16. Dataset hygiene: P4G Shuffle Time, P3FES Priestess no "special" resist, Amakuni no "For .", P3P Request #3 comma separator
  const p4gShuf = await toolkit.callTool('get_negotiation', { game: 'p4g' });
  const p4gText = JSON.stringify(p4gShuf.data);
  assert.doesNotMatch(p4gText, /Black Frost|Trumpeter|Beelzebub|Yatsufusa|Victory Cry|Morning Star|Slash\/Strike|Twin Phys|Power Phys|Tempest Phys/i);
  assert.match(p4gText, /Twin Slash \(Light Phys 2x\)/);
  assert.match(p4gText, /Power Slash \(Medium Phys\)/);
  assert.match(p4gText, /Tempest Slash \(1-2x Heavy Phys\)/);

  const priestess = await toolkit.callTool('prepare_for_boss', { game: 'p3fes', boss: 'Priestess', revealSpoilers: true });
  assert.ok(!priestess.boss.attackElements.includes('special'), 'Priestess attackElements must exclude "special"');
  assert.doesNotMatch(priestess.checklist.join(' '), /Guard against.*\bspecial\b/i);

  const amakuni = await toolkit.callTool('get_weapon_fusion', { aigis: false, query: 'Amakuni' });
  assert.ok(amakuni.recipes.length > 0);
  assert.doesNotMatch(amakuni.recipes[0].effect, /\bFor\s*\.$/i, 'Amakuni effect must not end with dangling "For ."');

  const p3pReq = await toolkit.callTool('get_requests', { game: 'p3p', query: 'Dark Jacket' });
  assert.ok(p3pReq.requests.length > 0);
  assert.equal(p3pReq.requests[0].reward, 'Dark Jacket x1 (male) / Angora Sweater x1 (female)');
});

test('Audit 8: P3P Male vs. FeMC route isolation (8 swapped links, character queries, spoilers, schedules, requests & Vault)', async () => {
  const { toolkit, vaultService } = makeToolkit();
  const { syncKey } = await vaultService.createVault();
  await toolkit.callTool('update_progress', { game: 'p3p', syncKey, currentDay: '6/9', noSpoilersMode: true });

  const SWAPS = [
    ['Magician', 'Kenji', 'Junpei'],
    ['Chariot', 'Kazushi', 'Rio'],
    ['Justice', 'Chihiro', 'Ken'],
    ['Hermit', 'Maya', 'Saori'],
    ['Fortune', 'Keisuke', 'Ryoji'],
    ['Strength', 'Yuko', 'Koromaru'],
    ['Moon', 'Nozomi', 'Shinjiro'],
    ['Star', 'Mamoru', 'Akihiko']
  ];

  // 1. All 8 swapped Social Links isolate cleanly in both directions + Rank 1 works
  for (const [arcana, maleName, femcName] of SWAPS) {
    const male = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: arcana, femc: false, revealSpoilers: true });
    const femc = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: arcana, femc: true, revealSpoilers: true });
    assert.equal(male.route, 'Male');
    assert.equal(femc.route, 'FeMC');
    assert.ok(male.character.includes(maleName) && !JSON.stringify(male).includes(femcName), `${arcana} Male must resolve ${maleName} without ${femcName}`);
    assert.ok(femc.character.includes(femcName) && !JSON.stringify(femc).includes(maleName), `${arcana} FeMC must resolve ${femcName} without ${maleName}`);

    const r1m = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: arcana, femc: false, rank: 1, revealSpoilers: true });
    const r1f = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: arcana, femc: true, rank: 1, revealSpoilers: true });
    assert.ok(r1m.details && !r1m.error);
    assert.ok(r1f.details && !r1f.error);
  }

  // 2. Character-name lookups resolve on their own route and reject opposite-route characters cleanly
  const junpeiFemc = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Junpei', femc: true, revealSpoilers: true });
  assert.equal(junpeiFemc.arcana, 'Magician');
  assert.match(junpeiFemc.character, /Junpei/);
  const junpeiMale = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Junpei', femc: false, revealSpoilers: true });
  assert.match(junpeiMale.error, /exclusive to.*Female/i);
  assert.doesNotMatch(JSON.stringify(junpeiMale), /Kenji/);

  const shinjiroMale = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Shinjiro', femc: false, revealSpoilers: true });
  assert.match(shinjiroMale.error, /exclusive to.*Female/i);
  assert.doesNotMatch(JSON.stringify(shinjiroMale), /Nozomi/);

  const kenjiFemc = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Kenji', femc: true, revealSpoilers: true });
  assert.match(kenjiFemc.error, /exclusive to.*Male/i);
  assert.doesNotMatch(JSON.stringify(kenjiFemc), /Junpei/);

  // 3. FeMC Fortune (Ryoji) & Moon (Shinjiro) spoiler-gated on 6/9 without hiding Male Keisuke/Nozomi
  const ryoji69 = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Fortune', femc: true, syncKey });
  assert.equal(ryoji69.spoilerHidden, true);
  const keisuke69 = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Fortune', femc: false, syncKey });
  assert.equal(keisuke69.spoilerHidden, undefined);
  assert.match(keisuke69.character, /Keisuke/);

  const shinji69 = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Moon', femc: true, syncKey });
  assert.equal(shinji69.spoilerHidden, true);
  const nozomi69 = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Moon', femc: false, syncKey });
  assert.equal(nozomi69.spoilerHidden, undefined);

  // Shinjiro Rank 10 Pocket Watch survival spoiler gated on 9/15 (between 9/7 unlock and 10/4 cutoff)
  await toolkit.callTool('update_progress', { game: 'p3p', syncKey, currentDay: '9/15' });
  const shinjiR10 = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Moon', femc: true, rank: 10, syncKey });
  assert.equal(shinjiR10.spoilerHidden, true);
  const shinjiR3 = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Moon', femc: true, rank: 3, syncKey });
  assert.equal(shinjiR3.spoilerHidden, undefined);

  // 4. Schedules: 10/10 Moon cutoff, 5/13 no pre-unlock Moon/Strength, Sunday vs Tue Hermit, Star 5/26 vs 8/5, Ryoji 11/15 Sun
  const oct10Femc = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '10/10', femc: true });
  assert.ok(!oct10Femc.availableLinks.some(l => l.arcana === 'Moon'), 'FeMC 10/10 must hide Moon past 10/4 cutoff');
  const oct10Male = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '10/10', femc: false });
  assert.ok(oct10Male.availableLinks.some(l => l.arcana === 'Moon' && /Nozomi/.test(l.character)), 'Male 10/10 keeps Moon (Nozomi)');

  const may13Femc = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '5/13', femc: true });
  assert.ok(!may13Femc.availableLinks.some(l => l.arcana === 'Moon' || l.arcana === 'Strength'), 'FeMC 5/13 must hide Moon (9/7) and Strength (8/11)');

  const sunMale = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '5/10', femc: false });
  const sunFemc = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '5/10', femc: true });
  assert.ok(sunMale.availableLinks.some(l => l.arcana === 'Hermit' && /Maya/.test(l.character)));
  assert.ok(!sunFemc.availableLinks.some(l => l.arcana === 'Hermit'));

  const tueFemc = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '5/12', femc: true });
  const tueMale = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '5/12', femc: false });
  assert.ok(tueFemc.availableLinks.some(l => l.arcana === 'Hermit' && /Saori/.test(l.character)));
  assert.ok(!tueMale.availableLinks.some(l => l.arcana === 'Hermit'));

  const jun1Femc = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '6/1', femc: true });
  const jun1Male = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '6/1', femc: false });
  assert.ok(jun1Femc.availableLinks.some(l => l.arcana === 'Star' && /Akihiko/.test(l.character)));
  assert.ok(!jun1Male.availableLinks.some(l => l.arcana === 'Star'));

  const nov15Femc = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '11/15', femc: true });
  assert.ok(nov15Femc.availableLinks.some(l => l.arcana === 'Fortune' && /Ryoji/.test(l.character)), 'FeMC 11/15 (Sun) must include Fortune (Ryoji)');

  // 5. P3P Requests gender-specific reward splitting
  const reqMale = await toolkit.callTool('get_requests', { game: 'p3p', query: 'Muscle Drink', femc: false });
  const reqFemc = await toolkit.callTool('get_requests', { game: 'p3p', query: 'Muscle Drink', femc: true });
  assert.equal(reqMale.requests[0].reward, 'Dark Jacket x1');
  assert.equal(reqFemc.requests[0].reward, 'Angora Sweater x1');

  // 6. Vault p3pProtagonist preference auto-routes get_social_link & explicit femc: false overrides it
  await toolkit.callTool('update_progress', { game: 'p3p', syncKey, p3pProtagonist: 'FEMC' });
  const prog = await toolkit.callTool('get_progress', { game: 'p3p', syncKey });
  assert.equal(prog.p3pProtagonist, 'FEMC');
  const autoFemc = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Magician', syncKey, revealSpoilers: true });
  assert.equal(autoFemc.route, 'FeMC');
  assert.match(autoFemc.character, /Junpei/);
  const explicitMale = await toolkit.callTool('get_social_link', { game: 'p3p', arcanaOrName: 'Magician', femc: false, syncKey, revealSpoilers: true });
  assert.equal(explicitMale.route, 'Male');
  assert.match(explicitMale.character, /Kenji/);

  // 7. P3P 11/10 Male hides FeMC Fortune guide, upcoming 12/1 deadline & deadlineWarnings (FeMC keeps them)
  const nov10Male = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '11/10', femc: false });
  assert.equal(nov10Male.guide, null, '11/10 Male must not show FeMC Fortune guide');
  assert.ok(!nov10Male.upcoming.some(u => /FeMC|Fortune Link/i.test(u.title || '')), '11/10 Male must not include FeMC 12/1 upcoming deadline');
  assert.ok(!nov10Male.deadlineWarnings.some(w => w.arcana === 'Fortune'), '11/10 Male must not warn that Fortune expires 12/1');

  const nov10Femc = await toolkit.callTool('get_today_plan', { game: 'p3p', date: '11/10', femc: true });
  assert.match(nov10Femc.guide?.title || '', /Fortune Social Link \(FeMC\)/);
  assert.ok(nov10Femc.deadlineWarnings.some(w => w.arcana === 'Fortune' && w.deadline === '12/1'), '11/10 FeMC should warn about Fortune 12/1 deadline');

  // 8. P3P get_requests date filter excludes late-game "Complete #N" chains on 5/10 and strips trailing "sic"
  const may10Reqs = await toolkit.callTool('get_requests', { game: 'p3p', date: '5/10', femc: false, limit: 30 });
  const may10Names = may10Reqs.requests.map(r => r.name);
  assert.ok(!may10Names.some(n => /Daisoujou|Alice|Loki|Lilith|Girimehkala/i.test(n)), '5/10 requests must not leak late-game Complete #N chains');
  assert.ok(may10Names.some(n => /Valkyrie/i.test(n)), '5/10 should still include early #8 Create Valkyrie');
  assert.ok(!may10Names.some(n => /\bsic\b/i.test(n) || /\u00a0/.test(n)), 'Request names must not contain scraped "\\u00a0sic" artifacts');
  const snakeReq = await toolkit.callTool('get_requests', { game: 'p3p', query: 'Snake Scale', femc: false });
  assert.equal(snakeReq.requests[0].name, 'Retrieve 3 Snake Scale.');

  // 9. P3P #14/#15 expose id + effectiveUnlockDate (6/10 monthly batch) & P3R Fusion Series strips "04.0" sort-prefix
  const steelMedal = await toolkit.callTool('get_requests', { game: 'p3p', query: 'Steel Medal' });
  assert.equal(steelMedal.requests[0].id, 14);
  assert.equal(steelMedal.requests[0].effectiveUnlockDate, '6/10');
  const p3rFusionReqs = await toolkit.callTool('get_requests', { game: 'p3r', query: 'Fusion Series', limit: 15 });
  assert.equal(p3rFusionReqs.requests.length, 10);
  for (const req of p3rFusionReqs.requests) {
    assert.doesNotMatch(req.name, /\b\d{2}\.0[A-Z]/, `P3R Fusion Series name leaked sort prefix: ${req.name}`);
  }
  assert.equal(p3rFusionReqs.requests[0].name, 'Fusion Series #1: Emperor, Oberon');
});

test('Audit 9: Vanilla P4 vs P4G and Vanilla P5 vs P5R isolation (all 10 version-leak fixes)', async () => {
  const { toolkit } = makeToolkit();

  // 1. p4 rejects P4G-exclusive Social Links (Aeon, Jester) and points to p4g
  for (const name of ['Aeon', 'Jester', 'Marie', 'Adachi']) {
    const res = await toolkit.callTool('get_social_link', { game: 'p4', arcanaOrName: name, revealSpoilers: true });
    assert.match(res.error || '', /Persona 4 Golden|p4g/i, `p4 must reject P4G-exclusive "${name}"`);
  }

  // 2. p5 rejects P5R-exclusive Confidants (Faith, Councillor) and serves automatic Justice
  for (const name of ['Faith', 'Councillor', 'Sumire', 'Maruki']) {
    const res = await toolkit.callTool('get_social_link', { game: 'p5', arcanaOrName: name, revealSpoilers: true });
    assert.match(res.error || '', /Persona 5 Royal|p5r/i, `p5 must reject P5R-exclusive "${name}"`);
  }
  const p5Justice = await toolkit.callTool('get_social_link', { game: 'p5', arcanaOrName: 'Justice', revealSpoilers: true });
  assert.match(JSON.stringify(p5Justice), /automatic/i, 'Vanilla P5 Justice must be automatic story progression');
  assert.doesNotMatch(JSON.stringify(p5Justice), /Detective's Gaze|Darts Bar/i, 'Vanilla P5 Justice must not leak P5R Kichijoji manual dialogue');

  // 3. p4 uses classic PS2 Shuffle Time (no Sweep Bonus, Major Arcana deck, or Skill Card Swords)
  const p4Shuf = await toolkit.callTool('get_negotiation', { game: 'p4' });
  assert.equal(p4Shuf.series, 'p4_classic');
  assert.doesNotMatch(JSON.stringify(p4Shuf.data), /minor_arcana_details|major_arcana|dungeon_personas/i);

  // 4. p5 get_requests excludes Da'at / 3rd-semester requests (#30-#33) and strips N1/N2/† footnotes
  const p5Daat = await toolkit.callTool('get_requests', { game: 'p5', query: "Da'at" });
  assert.equal(p5Daat.total, 0, 'Vanilla P5 must not include Royal Da\'at requests');
  const p5AllReqs = await toolkit.callTool('get_requests', { game: 'p5', limit: 30 });
  assert.equal(p5AllReqs.total, 26, 'Vanilla P5 has 26 Mementos requests, as on the site and in the app');
  assert.doesNotMatch(JSON.stringify(p5AllReqs), /†|CurseN2|WindN1/, 'Requests must not contain † or N1/N2 wiki footnotes');
  const p5rDaat = await toolkit.callTool('get_requests', { game: 'p5r', query: "Da'at" });
  assert.equal(p5rDaat.total, 4, 'P5R keeps all 4 Da\'at requests');
  assert.doesNotMatch(JSON.stringify(p5rDaat), /†|CurseN2/, 'P5R Da\'at requests also strip † and CurseN2 footnotes');

  // 5. p5 gates post-12/24 Confidants and returns crosswords: []
  const p5Jan15 = await toolkit.callTool('get_today_plan', { game: 'p5', date: '1/15' });
  assert.deepEqual(p5Jan15.availableLinks, [], 'Vanilla P5 1/15 must have 0 active Confidants');
  assert.match(p5Jan15.note || '', /12\/24|Persona 5 Royal/i);
  const p5May10 = await toolkit.callTool('get_today_plan', { game: 'p5', date: '5/10' });
  assert.deepEqual(p5May10.crosswords, [], 'Vanilla P5 must return empty crosswords');
  const p5Class510 = await toolkit.callTool('get_classroom_answer', { game: 'p5', date: '5/10' });
  assert.deepEqual(p5Class510.crosswords, []);
  const p5rMay10 = await toolkit.callTool('get_today_plan', { game: 'p5r', date: '5/10' });
  assert.ok(p5rMay10.crosswords.length > 0, 'P5R keeps Leblanc Crosswords');

  // 6. p4 excludes P4G Jan-Feb classroom answers & daytime links
  const p4Feb13 = await toolkit.callTool('get_today_plan', { game: 'p4', date: '2/13' });
  assert.deepEqual(p4Feb13.availableLinks, [], 'Vanilla P4 2/13 must have 0 Social Links');
  assert.match(p4Feb13.note || '', /3\/20|Persona 4 Golden/i);
  const p4Jan14Class = await toolkit.callTool('get_classroom_answer', { game: 'p4', date: '1/14' });
  assert.deepEqual(p4Jan14Class.classroom, [], 'Vanilla P4 1/14 must not return P4G Toso question');
  const p4gJan14Class = await toolkit.callTool('get_classroom_answer', { game: 'p4g', date: '1/14' });
  assert.ok(p4gJan14Class.classroom.length > 0, 'P4G keeps 1/14 Toso classroom question');

  // 7. p5 get_negotiation excludes P5R Disaster Shadows & Royal Insta-Kill text
  const p5Neg = await toolkit.callTool('get_negotiation', { game: 'p5' });
  assert.doesNotMatch(JSON.stringify(p5Neg.data.mechanics), /Disaster Shadows|Red Aura/i);
  assert.equal(p5Neg.data.mechanics_p5, undefined, 'Internal mechanics_p5 helper key must not leak');

  // 8. p5 prepare_for_boss Shadow Okumura & Reaper use vanilla P5 guides (no P5R 2-turn simultaneous wipe)
  const p5Okumura = await toolkit.callTool('prepare_for_boss', { game: 'p5', boss: 'Shadow Okumura', revealSpoilers: true });
  assert.doesNotMatch(p5Okumura.team.strategy || '', /most notorious battle in P5R|MUST BE DEFEATED SIMULTANEOUSLY in 2 turns/i);
  const p5Reaper = await toolkit.callTool('prepare_for_boss', { game: 'p5', boss: 'The Reaper', revealSpoilers: true });
  assert.doesNotMatch(p5Reaper.team.strategy || '', /In P5R/i);

  // 9. p5 plan_skill_route clamps allowAlarm: false and omits Fusion Alarm wording
  const p5Alice = await toolkit.callTool('plan_skill_route', { game: 'p5', target: 'Alice', skills: ['Repel Bless', 'Spell Master'] });
  assert.equal(p5Alice.allowAlarm, false);
  assert.equal(p5Alice.verification.bounds.allowAlarm, false);
  assert.doesNotMatch(JSON.stringify(p5Alice.verification.notes), /Fusion Alarm/i);

  // 10. p4 search_game_data for "Marie" returns 0 results (Shell of Denial excluded from vanilla p4)
  const p4Marie = await toolkit.callTool('search_game_data', { game: 'p4', query: 'Marie', revealSpoilers: true });
  assert.equal(p4Marie.results.length, 0, 'Vanilla P4 must not contain P4G Marie skill Shell of Denial');

  // 11. Ranged rank-key lookup ("Rank 1–10") on vanilla P5 Justice + cosmetic request cleanups + Aigis Monad Door
  const p5JusticeR2 = await toolkit.callTool('get_social_link', { game: 'p5', arcanaOrName: 'Justice', rank: 2, revealSpoilers: true });
  assert.ok(p5JusticeR2.details && p5JusticeR2.details['Rank 1–10'], 'rank: 2 must match ranged key "Rank 1–10"');

  const p3rMaid = await toolkit.callTool('get_requests', { game: 'p3r', query: 'Mothman' });
  assert.equal(p3rMaid.requests[0].reward, 'Maid Outfit', 'Trailing " *" footnote must be stripped from P3R rewards');

  const p3pLacrosse = await toolkit.callTool('get_requests', { game: 'p3p', query: 'Bronze Medal', femc: true });
  assert.equal(p3pLacrosse.requests[0].reward, 'Lacrosse Stick x1', 'P3P Request #21 typo must be corrected to Lacrosse Stick x1');

  const aigisMonad = await toolkit.callTool('get_requests', { game: 'p3r', aigis: true, query: 'Monad' });
  assert.ok(aigisMonad.requests.length > 0);
  assert.equal(aigisMonad.requests[0].effectiveUnlockDate, undefined, 'Episode Aigis Monad Door must not inherit base P3R 1/1 date');
});

test('Audit 10: P3R Episode Aigis isolation, boss prep, spoilers, request backfill, Mayoido gear & schema polish', async () => {
  const { toolkit, vaultService } = makeToolkit();
  const { syncKey } = await vaultService.createVault();
  await toolkit.callTool('update_progress', {
    game: 'p3r',
    syncKey,
    currentDay: '6/9',
    noSpoilersMode: true,
    addOwnedPersonas: ['Orpheus', 'Pixie']
  });

  // 1. "???" must NOT collide with base Priestess boss guide via empty looseNorm("")
  const qEnemy = await toolkit.callTool('get_enemy_or_boss', { game: 'p3r', aigis: true, name: '???', revealSpoilers: true });
  assert.equal(qEnemy.enemy?.name, '???');
  assert.equal(qEnemy.enemy?.level, 90);
  assert.equal(qEnemy.bossGuide, null, '"???" must not merge with Priestess guide');

  const qPrep = await toolkit.callTool('prepare_for_boss', { game: 'p3r', aigis: true, boss: '???', revealSpoilers: true });
  assert.equal(qPrep.boss.name, '???');
  assert.equal(qPrep.boss.level, 90);
  // Enemy files use r = Resist and p = Repel (Persona files use s and r)
  assert.match(qPrep.boss.resistances || '', /Resist: Slash, Strike/i);
  assert.match(qPrep.boss.resistances || '', /Null: Pierce/i);
  assert.doesNotMatch(JSON.stringify(qPrep), /Monorail|Priestess/i);

  // 2. Erebus prepare_for_boss derives resistances from affinities and avoids pure-magic casters whose spells bounce
  const erebusPrep = await toolkit.callTool('prepare_for_boss', { game: 'p3r', aigis: true, boss: 'Erebus', revealSpoilers: true });
  assert.match(erebusPrep.boss.resistances || '', /Resist: Fire, Ice, Elec, Wind, Light, Dark/i);
  assert.ok(erebusPrep.checklist.some(line => /resists\/nulls\/repels/i.test(line)));
  const recNames = erebusPrep.fuseNext.map(p => p.name);
  assert.ok(!recNames.includes('Alilat'), `Erebus must not recommend pure-magic Alilat; got ${recNames.join(', ')}`);
  assert.ok(!recNames.includes('Sandalphon'), `Erebus must not recommend Light-heavy Sandalphon; got ${recNames.join(', ')}`);

  // 3. Episode Aigis endgame bosses are spoiler-gated under noSpoilersMode (6/9), while non-boss gear prose stays visible
  const spoilerBosses = ['???', 'Akihiko', 'Ken', 'Junpei', 'Koromaru', 'Yukari', 'Mitsuru', 'Erebus', 'Joker'];
  for (const name of spoilerBosses) {
    const aigisHidden = await toolkit.callTool('get_enemy_or_boss', { game: 'p3r', aigis: true, name, syncKey });
    assert.equal(aigisHidden.spoilerHidden, true, `${name} must be hidden when aigis: true on 6/9`);
    const baseHidden = await toolkit.callTool('get_enemy_or_boss', { game: 'p3r', aigis: false, name, syncKey });
    assert.equal(baseHidden.spoilerHidden, true, `${name} must stay spoiler-hidden when queried without aigis: true`);
    const searched = await toolkit.callTool('search_game_data', { game: 'p3r', aigis: true, category: 'enemies', query: name, syncKey });
    assert.ok(searched.results.length > 0 && searched.results.every(r => r.name === '[Spoiler Boss]'), `search_game_data must mask ${name}`);
  }
  const flaringFlair = await toolkit.callTool('search_game_data', { game: 'p3r', aigis: true, category: 'items', query: 'Flaring Flair', syncKey });
  assert.equal(flaringFlair.results[0]?.name, 'Flaring Flair', 'Non-spoiler "For Yukari" armor must not be falsely redacted');

  // 4. Base vs Aigis enemy scoping on search_game_data & get_enemy_or_boss
  const baseErebusSearch = await toolkit.callTool('search_game_data', { game: 'p3r', aigis: false, category: 'enemies', query: 'Erebus' });
  assert.equal(baseErebusSearch.total, 0, 'Base P3R enemy search must exclude Episode Aigis enemies');
  const baseErebusErr = await toolkit.callTool('get_enemy_or_boss', { game: 'p3r', aigis: false, name: 'Erebus', revealSpoilers: true });
  assert.match(baseErebusErr.error || '', /aigis:\s*true/i, 'Base P3R get_enemy_or_boss must point Aigis enemies to aigis: true');
  const aigisErebus = await toolkit.callTool('get_enemy_or_boss', { game: 'p3r', aigis: true, name: 'Erebus', revealSpoilers: true });
  assert.equal(aigisErebus.enemy?.name, 'Erebus');
  assert.ok(Array.isArray(aigisErebus.enemy?.phases) && aigisErebus.enemy.phases.length > 0);
  assert.equal(aigisErebus.meta.variant, 'p3r_aigis');

  // 5. All 59 Episode Aigis requests have non-empty available, reward, and description
  const aigisReqAll = await dataLoader.getRequests('p3r', { aigis: true });
  assert.equal(aigisReqAll.length, 59);
  for (const r of aigisReqAll) {
    assert.ok(String(r.available || '').trim().length > 0, `Request #${r.id} missing available`);
    assert.ok(String(r.reward || '').trim().length > 0, `Request #${r.id} missing reward`);
  }
  const req1 = await toolkit.callTool('get_requests', { game: 'p3r', aigis: true, query: 'Muscle Drink' });
  assert.equal(req1.requests[0]?.description, 'Buy from Aohige Pharmacy; Unlocks #2');
  const req58 = await toolkit.callTool('get_requests', { game: 'p3r', aigis: true, query: 'Dreamfest' });
  assert.equal(req58.requests[0]?.reward, 'Bus Stop Sign x1');
  assert.ok(req58.requests[0]?.description?.length > 0);
  const req59 = await toolkit.callTool('get_requests', { game: 'p3r', aigis: true, query: 'Bloody Button' });
  assert.equal(req59.requests[0]?.reward, 'Divine Pillar x1');

  // 6. search_game_data(aigis: true, category: 'links') suppresses base-game Social Links
  const aigisLinks = await toolkit.callTool('search_game_data', { game: 'p3r', aigis: true, category: 'links', query: 'Magician' });
  assert.equal(aigisLinks.total, 0);
  assert.match(aigisLinks.note || '', /does not have Social Links/i);

  // 7. get_weapon_fusion(aigis: true) returns Metis weapons/armor, strips Tartarus floors, and excludes base Protagonist swords
  const metisGear = await toolkit.callTool('get_weapon_fusion', { aigis: true, query: 'Metis', limit: 25 });
  assert.ok(metisGear.total >= 15, `Expected Metis gear recipes, got ${metisGear.total}`);
  const metisNames = metisGear.recipes.map(r => r.name);
  assert.ok(metisNames.includes("Charun's Hammer (Metis)"));
  assert.ok(metisNames.includes('Hephaestus Hammer'));
  assert.ok(metisNames.includes('Joruri Tengu'));
  assert.ok(metisNames.includes('Mjolnir'));
  assert.match(metisGear.note || '', /Episode Aigis/i);
  for (const r of metisGear.recipes) {
    for (const m of r.materials) {
      assert.doesNotMatch(m.from || '', /\b(Thebel|Arqa|Yabbashah|Tziah|Harabah|Adamah|Tartarus)\b/i, `${r.name} material ${m.name} leaked Tartarus floor`);
    }
  }
  const aigisAmakuni = await toolkit.callTool('get_weapon_fusion', { aigis: true, query: 'Amakuni' });
  assert.equal(aigisAmakuni.total, 0, 'Base-game Protagonist sword Amakuni must be excluded when aigis: true');
  const baseMetis = await toolkit.callTool('get_weapon_fusion', { aigis: false, query: 'Metis' });
  assert.equal(baseMetis.total, 0, 'Metis gear must be excluded when aigis: false');

  // 8. get_requests(aigis: true, date: '5/10') explains looping 3/31 day and ignores calendar filter
  const aigisDatedReqs = await toolkit.callTool('get_requests', { game: 'p3r', aigis: true, date: '5/10' });
  assert.equal(aigisDatedReqs.total, 59);
  assert.match(aigisDatedReqs.note || '', /3\/31|Abyss of Time/i);

  // 9. get_persona maps 5217 Theurgy / 3883 Fusion Spell sentinels to "Special"
  const aigisOrpheus = await toolkit.callTool('get_persona', { game: 'p3r', aigis: true, name: 'Orpheus' });
  assert.equal(aigisOrpheus.skills.Cadenza, 'Special');
  const baseOrpheus = await toolkit.callTool('get_persona', { game: 'p3r', aigis: false, name: 'Orpheus' });
  assert.equal(baseOrpheus.skills.Cadenza, 'Special');
  const p3fesAnanta = await toolkit.callTool('get_persona', { game: 'p3fes', name: 'Ananta' });
  assert.equal(p3fesAnanta.skills.Infinity, 'Special');

  // 10. Non-p3r aigis: true emits warnings; Episode Aigis craftableFromOwned says which compendium it used
  const p5rAigis = await toolkit.callTool('get_persona', { game: 'p5r', aigis: true, name: 'Arsene' });
  assert.match((p5rAigis.warnings || []).join(' '), /only applies to Persona 3 Reload/i);
  const aigisCraftable = await toolkit.callTool('fuse_personas', { game: 'p3r', aigis: true, craftableFromOwned: true, syncKey });
  assert.match(aigisCraftable.note || '', /your main P3R one if you have saved none/i);
});

test('Audit 11: P5 & P5R classroom, crosswords & Leblanc TV quizzes (backfilled questions, Month/Type queries, typos & chronological order)', async () => {
  const { toolkit } = makeToolkit();

  // 1. All 11 Leblanc TV quizzes have non-null question strings and match prompt keywords
  const allP5r = await toolkit.callTool('get_classroom_answer', { game: 'p5r', limit: 25 });
  assert.equal(allP5r.tvQuizzes.length, 11);
  for (const tv of allP5r.tvQuizzes) {
    assert.ok(typeof tv.question === 'string' && tv.question.trim().length > 0, `TV quiz ${tv.date} missing question`);
  }
  // Only the 3 sourced questions are exact; the reconstructed ones must say so.
  assert.equal(allP5r.tvQuizzes.filter(tv => tv.questionApproximate === false).length, 3);
  assert.ok(allP5r.tvQuizzes.filter(tv => tv.questionApproximate).every(tv => tv.questionNote));
  const defamation = await toolkit.callTool('get_classroom_answer', { game: 'p5r', query: 'defamation' });
  assert.equal(defamation.tvQuizzes[0]?.date, '9/29');

  // 2. query matches Month and Type (classroom, crosswords & TV quizzes)
  const june = await toolkit.callTool('get_classroom_answer', { game: 'p5r', query: 'June', limit: 25 });
  assert.ok(june.classroom.length >= 6, `Expected June classroom questions, got ${june.classroom.length}`);
  assert.ok(june.crosswords.length >= 3, `Expected June crosswords, got ${june.crosswords.length}`);
  assert.ok(june.tvQuizzes.length >= 2, `Expected June TV quizzes, got ${june.tvQuizzes.length}`);
  const exams = await toolkit.callTool('get_classroom_answer', { game: 'p5r', query: 'Exams', limit: 25 });
  assert.ok(exams.classroom.length >= 10, 'query: "Exams" must match Type: Exams');

  // 3. All 5 P5R classroom & crossword typos are cleaned
  const apr27 = await toolkit.callTool('get_classroom_answer', { game: 'p5r', date: '4/27' });
  assert.equal(apr27.classroom[0]?.Answer, 'Four Color Theorem.');
  const may21 = await toolkit.callTool('get_classroom_answer', { game: 'p5r', date: '5/21' });
  assert.match(may21.classroom[0]?.Question || '', /1:1\.618/);
  assert.doesNotMatch(may21.classroom[0]?.Question || '', /1:1:618/);
  const sep19 = await toolkit.callTool('get_classroom_answer', { game: 'p5r', date: '9/19' });
  assert.match(sep19.crosswords[0]?.clue || '', /Tsukimi:/);
  const oct18 = await toolkit.callTool('get_classroom_answer', { game: 'p5r', date: '10/18' });
  assert.doesNotMatch(JSON.stringify(oct18.classroom), /Nagarasawa/);
  assert.match(JSON.stringify(oct18.classroom), /Nagaragawa/);
  const nov10 = await toolkit.callTool('get_classroom_answer', { game: 'p5r', date: '11/10' });
  assert.equal(nov10.classroom[0]?.Answer, "Crow's eyes are hard to see.");

  // 4. May Midterm Exams (5/11-5/13) appear chronologically between 5/10 and 5/16
  const p5List = await toolkit.callTool('get_classroom_answer', { game: 'p5', limit: 25 });
  const dates = p5List.classroom.map(r => r.Date);
  const idx510 = dates.indexOf('5/10');
  const idx511 = dates.indexOf('5/11');
  const idx516 = dates.indexOf('5/16');
  assert.ok(idx510 >= 0 && idx511 > idx510 && idx516 > idx511, `May Midterms out of order: ${dates.join(', ')}`);
});

test('Audit 12: P3FES/P3P/P3R/P4/P4G classroom audit fixes (Dec Month, Choice null, 7/23 finals, 2/10 entry, teammate topics & typos)', async () => {
  const { toolkit } = makeToolkit();

  // 1. P4 & P4G 12/1-12/3 finals have Month: "December" and appear in query: "December"
  for (const g of ['p4', 'p4g']) {
    const dec = await toolkit.callTool('get_classroom_answer', { game: g, query: 'December', limit: 25 });
    const decDates = dec.classroom.map(r => r.Date);
    assert.ok(decDates.includes('12/1') && decDates.includes('12/2') && decDates.includes('12/3'), `${g} query "December" must include 12/1-12/3 finals`);
    assert.ok(dec.classroom.every(r => r.Month === 'December'));
  }

  // 2. No P4/P4G classroom row uses 0 as a Choice sentinel (null instead; valid 1..4 preserved)
  const p4gAll = await dataLoader.getClassroom('p4g');
  assert.ok(p4gAll.every(r => r.Choice !== 0), 'P4G must not use Choice: 0');
  const may26 = await toolkit.callTool('get_classroom_answer', { game: 'p4g', date: '5/26' });
  assert.equal(may26.classroom[0]?.Choice, 3);
  assert.doesNotMatch(may26.classroom[0]?.Question || '', /disproven!\/Something/);

  // 3. P4 & P4G 7/23 says "Final day of finals" (not midterms)
  for (const g of ['p4', 'p4g']) {
    const jul23 = await toolkit.callTool('get_classroom_answer', { game: g, date: '7/23' });
    assert.equal(jul23.classroom[0]?.Question, 'Final day of finals');
  }

  // 4. P4G 2/10 final exam day exists (and vanilla P4 stays empty in Feb)
  const p4gFeb10 = await toolkit.callTool('get_classroom_answer', { game: 'p4g', date: '2/10' });
  assert.equal(p4gFeb10.classroom[0]?.Question, 'Final day of the advancement exams');
  assert.equal(p4gFeb10.classroom[0]?.Answer, 'Automatic based on Knowledge stat');
  assert.equal(p4gFeb10.classroom[0]?.Choice, null);
  const p4Feb10 = await toolkit.callTool('get_classroom_answer', { game: 'p4', date: '2/10' });
  assert.equal(p4Feb10.classroom.length, 0);

  // 5. Teammate help prompts are searchable by topic keywords
  const adam = await toolkit.callTool('get_classroom_answer', { game: 'p4g', query: "Adam's apple" });
  assert.equal(adam.classroom[0]?.Date, '9/28');
  const kanko = await toolkit.callTool('get_classroom_answer', { game: 'p4g', query: 'kanko-dori' });
  assert.ok(kanko.classroom.some(r => r.Date === '11/4'));
  const murakami = await toolkit.callTool('get_classroom_answer', { game: 'p4g', query: 'Murakami' });
  assert.equal(murakami.classroom[0]?.Date, '4/20');
  const cleopatra = await toolkit.callTool('get_classroom_answer', { game: 'p4g', query: 'Cleopatra' });
  assert.equal(cleopatra.classroom[0]?.Date, '12/21');

  // 6. P3FES/P3P 11/7 replaces raw <protagonist> tag
  for (const g of ['p3fes', 'p3p']) {
    const nov7 = await toolkit.callTool('get_classroom_answer', { game: g, date: '11/7' });
    assert.doesNotMatch(nov7.classroom[0]?.Question || '', /<protagonist>/i);
    assert.match(nov7.classroom[0]?.Question || '', /Protagonist/);
  }

  // 7. Static typos cleaned across P4/P4G/P3R/P3FES/P3P
  const p4Apr18 = await toolkit.callTool('get_classroom_answer', { game: 'p4g', date: '4/18' });
  assert.doesNotMatch(p4Apr18.classroom[0]?.Question || '', /\bthe the\b/i);
  const p4Jul14 = await toolkit.callTool('get_classroom_answer', { game: 'p4g', date: '7/14' });
  assert.match(p4Jul14.classroom[0]?.Question || '', /Heian-era/);
  const p3rDec16 = await toolkit.callTool('get_classroom_answer', { game: 'p3r', date: '12/16' });
  assert.match(p3rDec16.classroom[0]?.Question || '', /Which Roman goddess/);
  const p3rJul16 = await toolkit.callTool('get_classroom_answer', { game: 'p3r', date: '7/16' });
  assert.equal(p3rJul16.classroom[0]?.Answer, 'Taira no Masakado');
  const p3fesJul11 = await toolkit.callTool('get_classroom_answer', { game: 'p3fes', date: '7/11' });
  assert.match(p3fesJul11.classroom[0]?.Question || '', /Taira no Masakado/);
});

test('Audit 13: get_shop_or_item & recommend_personas edge cases (Treasure Demons, maxLevel clamping, element aliases & item hygiene)', async () => {
  const { toolkit } = makeToolkit();

  // 1. recommend_personas never recommends Treasure Demons in P5 or P5R
  const TREASURE = new Set(["Regent", "Queen's Necklace", "Stone of Scone", "Koh-i-Noor", "Orlov", "Emperor's Amulet", "Hope Diamond", "Crystal Skull", "Orichalcum"]);
  for (const g of ['p5', 'p5r']) {
    for (const maxLevel of [50, 99]) {
      const rec = await toolkit.callTool('recommend_personas', { game: g, maxLevel, includeDlc: false });
      assert.ok(rec.recommendations.length > 0);
      assert.ok(rec.recommendations.every(p => !TREASURE.has(p.name)), `${g} maxLevel=${maxLevel} leaked Treasure Demon: ${rec.recommendations.map(p => p.name).join(', ')}`);
    }
  }

  // 2. Out-of-bounds maxLevel (0, -10, 150) clamps into [1, 99] with explicit warning
  const lowZero = await toolkit.callTool('recommend_personas', { game: 'p5r', maxLevel: 0 });
  assert.equal(lowZero.maxLevel, 1);
  assert.match((lowZero.warnings || []).join(' '), /out of range.*clamped to 1/i);
  const lowNeg = await toolkit.callTool('recommend_personas', { game: 'p3r', maxLevel: -10 });
  assert.equal(lowNeg.maxLevel, 1);
  assert.match((lowNeg.warnings || []).join(' '), /out of range.*clamped to 1/i);
  const highOver = await toolkit.callTool('recommend_personas', { game: 'p4g', maxLevel: 150 });
  assert.equal(highOver.maxLevel, 99);
  assert.match((highOver.warnings || []).join(' '), /out of range.*clamped to 99/i);

  // 3. Cross-game element aliasing (Light<->Bless, Dark<->Curse, Slash->Phys) & impossible-element warnings (Psy in P4G)
  const p5rLight = await toolkit.callTool('recommend_personas', { game: 'p5r', maxLevel: 50, nullOrBetter: ['Light'] });
  assert.ok(p5rLight.recommendations.length > 0, 'p5r nullOrBetter: ["Light"] must alias to Bless');
  const p3rBless = await toolkit.callTool('recommend_personas', { game: 'p3r', maxLevel: 50, nullOrBetter: ['Bless'] });
  assert.ok(p3rBless.recommendations.length > 0, 'p3r nullOrBetter: ["Bless"] must alias to Light');
  const p4gPsy = await toolkit.callTool('recommend_personas', { game: 'p4g', maxLevel: 50, hasElement: 'Psy' });
  assert.equal(p4gPsy.recommendations.length, 0);
  assert.match((p4gPsy.warnings || []).join(' '), /does not exist in Persona 4 Golden/i);
  const p5Slash = await toolkit.callTool('recommend_personas', { game: 'p5', maxLevel: 50, hasElement: 'Slash' });
  assert.ok(p5Slash.recommendations.length > 0, 'p5 hasElement: "Slash" must alias to Phys');
  assert.match((p5Slash.warnings || []).join(' '), /aliased to "Phys"/i);

  // 4. get_shop_or_item cleans P3R "For ." / "Electricsic" artifacts and warns on non-p3r aigis: true
  const p3rAmakuni = await toolkit.callTool('get_shop_or_item', { game: 'p3r', query: 'Amakuni' });
  assert.doesNotMatch(p3rAmakuni.items[0]?.effect || '', /\bFor\s*\.$/i);
  const p3rThunder = await toolkit.callTool('get_shop_or_item', { game: 'p3r', query: 'Thunder Knuckles' });
  assert.doesNotMatch(p3rThunder.items[0]?.effect || '', /Electricsic/i);
  const p5rShopWarn = await toolkit.callTool('get_shop_or_item', { game: 'p5r', aigis: true, query: 'Soma' });
  assert.match((p5rShopWarn.warnings || []).join(' '), /only applies to Persona 3 Reload/i);
});

test('Audit 14: recommend_personas & get_shop_or_item (Nuclear/Nuke, Healing, Hanged-Man, Shadow Yukiko, category case, P3R aigis items & hygiene)', async () => {
  const { toolkit } = makeToolkit();

  // 1. P5/P5R Nuclear & Nuke both match Frei/Nuclear Personas
  for (const el of ['Nuclear', 'Nuke']) {
    const res = await toolkit.callTool('recommend_personas', { game: 'p5r', hasElement: el, maxLevel: 50 });
    assert.ok(res.totalMatches > 0, `p5r hasElement: "${el}" must return Nuclear Personas`);
  }

  // 2. hasElement: "Healing" aliases to Recovery
  const heal = await toolkit.callTool('recommend_personas', { game: 'p5r', hasElement: 'Healing', maxLevel: 50 });
  assert.ok(heal.totalMatches > 0, 'hasElement: "Healing" must alias to Recovery');

  // 3. Arcana aliases ("Hanged-Man", "Hanged Man", "High Priestess") match cleanly
  for (const arc of ['Hanged-Man', 'Hanged Man', 'Hanged']) {
    const res = await toolkit.callTool('recommend_personas', { game: 'p5r', arcana: arc });
    assert.ok(res.totalMatches >= 8, `arcana: "${arc}" must match Hanged Personas`);
  }

  // 4. Early-game boss Shadow Yukiko is NOT falsely spoiler-hidden when no syncKey/date is passed
  const yukiko = await toolkit.callTool('recommend_personas', { game: 'p4g', counterEnemy: 'Shadow Yukiko', maxLevel: 15 });
  assert.equal(yukiko.spoilerHidden, undefined, 'Shadow Yukiko must not be hidden without an early Vault date');
  assert.ok(yukiko.recommendations.length > 0);

  // 5. get_shop_or_item category filter is case-insensitive
  const lowerCat = await toolkit.callTool('get_shop_or_item', { game: 'p5r', category: 'skill card' });
  assert.ok(lowerCat.total > 200, '"skill card" must match "Skill Card" case-insensitively');

  // 6. get_shop_or_item P3R aigis scoping excludes Metis items from base P3R and includes them when aigis: true
  const baseMetis = await toolkit.callTool('get_shop_or_item', { game: 'p3r', query: 'Metis' });
  assert.equal(baseMetis.total, 0, 'Base P3R get_shop_or_item must exclude Metis gear');
  const aigisMetis = await toolkit.callTool('get_shop_or_item', { game: 'p3r', aigis: true, query: 'Metis' });
  assert.ok(aigisMetis.total > 0, 'Episode Aigis get_shop_or_item must include Metis gear');

  // 7. Static dataset hygiene across get_shop_or_item & get_skill
  const blessed = await toolkit.callTool('get_shop_or_item', { game: 'p3r', query: 'Blessed Lance' });
  assert.doesNotMatch(blessed.items[0]?.effect || '', /For Amada/i);
  const oneUp = await toolkit.callTool('get_shop_or_item', { game: 'p3r', query: '1 Up' });
  assert.ok(oneUp.items.every(i => !/\*$/.test(i.name) && !/\*$/.test(i.location)));
  const p3pOnyx = await toolkit.callTool('get_shop_or_item', { game: 'p3p', query: 'Onyx' });
  assert.doesNotMatch(p3pOnyx.items[0]?.location || '', /,,/);
  const frei = await toolkit.callTool('get_skill', { game: 'p5r', name: 'Frei' });
  assert.doesNotMatch(frei.skillCardLocation || '', /6\/7\s*-\s*,/);
  assert.match(frei.skillCardLocation || '', /6\/7\+,/);
});

test('Audit 15: Adversarial stress-test fixes (Elizabeth rule, multi-copy OOP cost, date/rank/Counselor validation, femc warnings, slot sync, unknown skills, data hygiene)', async () => {
  const { toolkit, vaultService } = makeToolkit();

  // 1. P3R Elizabeth Resist-only recommendations & updated P3R terminology
  const eliz = await toolkit.callTool('prepare_for_boss', { game: 'p3r', boss: 'Elizabeth', revealSpoilers: true });
  assert.ok(eliz.fuseNext.length > 0, 'Elizabeth must return Resist-only fuseNext recommendations');
  for (const p of eliz.fuseNext) {
    const vals = Object.values(p.affinities || {});
    assert.ok(!vals.some(v => v === 'Nu' || v === 'Rp' || v === 'Dr'), `${p.name} has lethal Nu/Rp/Dr affinity against Elizabeth`);
  }
  assert.equal(eliz.fuseNext[0].name, 'Orpheus Telos', 'Orpheus Telos should rank #1 for Elizabeth');
  assert.ok(eliz.checklist.some(c => /STRICT RULE/i.test(c) && /Never equip/i.test(c)));
  assert.ok(!eliz.checklist.some(c => /resists or nulls them/i.test(c)));
  assert.doesNotMatch(eliz.team.prep || '', /Mind Charge|Armageddon Fusion Spell/i);
  assert.match(eliz.team.prep || '', /Concentrate/);
  assert.match(eliz.team.prep || '', /Armageddon Theurgy/);

  // 2. plan_skill_route routes[].outOfPocketCostYen matches multi-copy accounting
  const alice = await toolkit.callTool('plan_skill_route', {
    game: 'p5r',
    target: 'Alice',
    skills: ['Die For Me!', 'Megidolaon', 'Spell Master', 'Repel Bless'],
    allowAlarm: false
  });
  assert.ok(alice.routes.length > 0);
  // With 0 owned Personas, outOfPocketCostYen must equal compendium costYen even when a leaf Persona (e.g. Lucifer) is used twice
  for (const r of alice.routes) {
    assert.equal(r.outOfPocketCostYen, r.costYen, `Route "${r.route}" undercounted multi-copy outOfPocketCostYen`);
  }

  // 3. Invalid dates rejected across get_classroom_answer & get_requests
  const badClass = await toolkit.callTool('get_classroom_answer', { game: 'p5r', date: '2/30' });
  assert.match(badClass.error || '', /Invalid in-game date/i);
  const badReq = await toolkit.callTool('get_requests', { game: 'p3r', date: '13/45' });
  assert.match(badReq.error || '', /Invalid in-game date/i);

  // 4. get_social_link Counselor alias & strict rank validation (1-10)
  const counselor = await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Counselor', revealSpoilers: true });
  assert.equal(counselor.arcana, 'Councillor');
  const rank15 = await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Chariot', rank: 15 });
  assert.match(rank15.error || '', /Invalid rank/i);
  const rank0 = await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Chariot', rank: 0 });
  assert.match(rank0.error || '', /Invalid rank/i);

  // 5. femc: true warns on non-P3P games across get_today_plan, get_social_link, get_requests
  const femcToday = await toolkit.callTool('get_today_plan', { game: 'p5r', date: '5/10', femc: true });
  assert.ok(femcToday.warnings?.some(w => /femc: true only applies to Persona 3 Portable/i.test(w)));
  const femcLink = await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Chariot', femc: true });
  assert.ok(femcLink.warnings?.some(w => /femc: true only applies to Persona 3 Portable/i.test(w)));
  const femcReq = await toolkit.callTool('get_requests', { game: 'p5r', femc: true, limit: 3 });
  assert.ok(femcReq.warnings?.some(w => /femc: true only applies to Persona 3 Portable/i.test(w)));

  // 6. sync_backup export keeps playthroughs[game].slots[active].progress synced with top-level state
  const created = await vaultService.createVault();
  await toolkit.callTool('update_progress', {
    syncKey: created.syncKey,
    game: 'p3r',
    currentDay: '6/9',
    completeRequests: ['Bring me a Muscle Drink.', 'Retrieve the first old document.']
  });
  await toolkit.callTool('update_progress', {
    syncKey: created.syncKey,
    game: 'p5r',
    currentDay: '5/1'
  });
  const exported = await toolkit.callTool('sync_backup', { action: 'export', syncKey: created.syncKey });
  assert.equal(exported.backup.playthroughs.p3r.slots[0].progress.completedRequests.length, 2);
  assert.equal(exported.backup.playthroughs.p3r.slots[0].progress.currentDay, '6/9');
  assert.equal(exported.backup.playthroughs.p5r.slots[0].progress.currentDay, '5/1');

  // 7. Non-existent skills marked inheritable: false & blocked/unlearned mutually exclusive
  const badSkills = await toolkit.callTool('plan_skill_route', {
    game: 'p3r',
    target: 'Orpheus',
    skills: ['Megidolaon', 'Armageddon', 'Sinful Shell', 'FakeSkill999']
  });
  const fakeAudit = badSkills.inheritanceAudit.find(a => a.skill === 'FakeSkill999');
  assert.equal(fakeAudit.inheritable, false);
  assert.match(fakeAudit.reason, /not found in p3r/i);
  assert.ok(badSkills.unlearned.includes('FakeSkill999'));
  assert.ok(!badSkills.blocked.includes('FakeSkill999'));
  assert.ok(badSkills.blocked.includes('Armageddon'));
  assert.ok(!badSkills.unlearned.includes('Armageddon'), 'Armageddon must not be double-listed in both blocked and unlearned');

  // 8. P3R negotiation floor/note hygiene
  const p3rNeg = await toolkit.callTool('get_negotiation', { game: 'p3r' });
  const allP3rFloors = (p3rNeg.data.dungeon_personas || []).flatMap(b => b.personas || []);
  assert.ok(allP3rFloors.every(p => !/;;/.test(p.floor || '')), 'No double semicolons in P3R dungeon_personas');
  assert.ok(allP3rFloors.every(p => !/227 - 245 227 - 261/.test(p.floor || '')), 'No glued Adamah floor ranges');
  assert.ok(allP3rFloors.every(p => !/\b2st\b/i.test(p.note || '')), 'No "2st half" typo in P3R notes');

  // 9. P5R Chariot Rank 5 Steam profanity mask cleaned
  const chariot5 = await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Chariot', rank: 5 });
  assert.doesNotMatch(JSON.stringify(chariot5), /♥/);
  assert.match(JSON.stringify(chariot5), /asshole/i);
});
