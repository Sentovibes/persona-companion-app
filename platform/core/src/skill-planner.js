import { isDlcPersona } from './dlc.js';
import { calcFusionRecipes, estimatePersonaCost, fusionLevel } from './fusion.js';

export const INHERIT_TABLES = {
  p3: [
    'Slash Strike Pierce Fire Ice Elec Wind Light Dark Almighty Ailment Recovery Support',
    'slash:1110000001011 strike:1110000001011 pierce:1110000001011 fire:1111000111111 ' +
    'ice:1110100111111 elec:1110010111111 wind:1110001111111 light:0001111101011 ' +
    'dark:1111111011100 lidark:0001111111111 ailment:0001111011101 recovery:0001111111111 ' +
    'all:1111111111111'
  ],
  p3r: [
    'Slash Strike Pierce Fire Ice Elec Wind Light Dark Ailment Recovery Support',
    'none:000000000000 strikeA:011111111111 pierceA:101111111111 slashA:110111111111 ' +
    'iceA:111011111111 fireA:111101111111 windA:111110111111 elecA:111111011111 ' +
    'darkA:111111101101 lightA:111111110011 iceD:111011101101 fireD:111101101101 ' +
    'windD:111110101101 elecD:111111001101 iceL:111011110011 fireL:111101110011 ' +
    'windL:111110110011 elecL:111111010011 strikeB:111000011111 pierceB:111111100001 ' +
    'fireB:111100000011 iceB:111010000011 elecB:111001000011 windB:111000100011 ' +
    'lightB:111000010011 darkB:111000001101 slashB:111000000001 lidarkA:000111111111 ' +
    'lidarkB:111111111000 ailment:000111101101 recovery:000111110011 almighty:111111111111'
  ],
  p4: [
    'Phys Fire Ice Elec Wind Light Dark Almighty Ailment Recovery Support',
    'phys:10000111011 fire:11011111111 ice:10111111111 elec:11110111111 ' +
    'wind:11101111111 light:01111101011 dark:01111011101 almighty:11111111111 ' +
    'ailment:01111011101 recovery:01111101111 support:11111111111'
  ],
  p5: [
    'Phys Gun Fire Ice Elec Wind Psy Nuclear Bless Curse Ailment Recovery',
    'phys:110000000011 fire:111011111111 ice:110111111111 elec:111101111111 ' +
    'wind:111101111111 psy:111111101111 nuke:111111011111 bless:001111111001 ' +
    'curse:001111110110 ailment:111111110110 healing:001111111011 support:111111111111 ' +
    'almighty:111111111111 none:000000000000'
  ]
};

export const INHERIT_FAMILY = { p3fes: 'p3', p3p: 'p3', p3r: 'p3r', p4: 'p4', p4g: 'p4', p5: 'p5', p5r: 'p5' };
export const MAX_PLANNED_SKILLS = 4;
export const SPECIAL_SKILL_LEVEL = 100;
const UNIQUE_SKILL_RANK = 90;
const EXCLUSIVE_SKILLS = new Set([
  'hassou tobi', 'die for me!', 'samsara', 'morning star', 'sinful shell',
  'myriad truths', 'black viper', 'pralaya', "heaven's blade", 'maralagidyne',
  'shining arrows', 'cross slash', 'magatsu mandala', 'rebellion blade',
  'masquerade', 'great seal', 'armageddon', 'cadenza', 'oratorio',
  'scarlet havoc', 'king and i', 'best friends', 'trickster', 'justice',
  'jack brothers', 'ardha', 'abyssal wings', 'door of hades', 'ayamyur',
  'phantom show', 'beast weaver', 'titanomachia', 'blazing hell', 'ice age',
  'wild thunder', 'vacuum wave', 'cosmic flare'
]);
// In P3R, P4, and P4G, rank === 0 marks exclusive signature / enemy / nav skills
const RANK_ZERO_IS_EXCLUSIVE = new Set(['p3r', 'p4', 'p4g']);
const compareNames = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function isExclusiveSkill(gameId, skill) {
  if (!skill) return false;
  const base = String(gameId).split('_')[0];
  const family = INHERIT_FAMILY[base];
  const nameLower = String(skill.name || '').trim().toLowerCase();
  if (family === 'p5' && Number(skill.rank) >= UNIQUE_SKILL_RANK) return true;
  if (RANK_ZERO_IS_EXCLUSIVE.has(base) && Number(skill.rank) === 0) return true;
  if (EXCLUSIVE_SKILLS.has(nameLower)) {
    // Severe 4th-tier elementals (Blazing Hell, Ice Age, etc.) are inheritable in P5/P5R (rank < 90)
    if (family === 'p5' && Number(skill.rank) > 0 && Number(skill.rank) < UNIQUE_SKILL_RANK) return false;
    return true;
  }
  return false;
}

export function canInheritSkill(gameId, inherits, skill) {
  const family = INHERIT_FAMILY[String(gameId).split('_')[0]];
  if (!family || !skill) return true;
  if (isExclusiveSkill(gameId, skill)) return false;
  const type = String(inherits || '').trim();
  const [elements, types] = INHERIT_TABLES[family];
  const row = type && types.split(' ').find(t => t.startsWith(`${type}:`));
  if (!row) return true;
  if (type === 'none') return false;
  const at = elements.split(' ').indexOf(skill.element === 'Nuke' ? 'Nuclear' : skill.element);
  return at < 0 || row.split(':')[1][at] === '1';
}

export function inheritanceText(gameId, inherits) {
  const type = String(inherits || '').trim();
  const base = type.replace(/[A-Z]$/, '');
  const label = base === 'lidark' ? 'Light and Dark' : base === 'nuke' ? 'Nuclear' : base.charAt(0).toUpperCase() + base.slice(1);
  const [elements, types] = INHERIT_TABLES[INHERIT_FAMILY[String(gameId).split('_')[0]]] || ['', ''];
  const row = type && types.split(' ').find(t => t.startsWith(`${type}:`));
  if (!row) return { label, rule: '' };
  const allowed = row.split(':')[1];
  const blocked = elements.split(' ').filter((_, i) => allowed[i] === '0');
  if (type === 'none') return { label, rule: 'Cannot inherit any skills' };
  return { label, rule: blocked.length ? `Cannot inherit: ${blocked.join(', ')} skills (Passive skills still inheritable)` : 'Can inherit every skill type' };
}

export function explainSkillInheritance(gameId, inherits, skill) {
  const family = INHERIT_FAMILY[String(gameId).split('_')[0]];
  const element = skill?.element || skill?.type || 'Unknown';
  const { label } = inheritanceText(gameId, inherits);
  if (!family || !skill) {
    return { element, inheritable: true, reason: 'No inheritance restriction applies' };
  }
  if (isExclusiveSkill(gameId, skill)) {
    return { element, inheritable: false, reason: 'Exclusive/unique signature skill cannot be inherited via fusion' };
  }
  const type = String(inherits || '').trim();
  if (type === 'none') {
    return { element, inheritable: false, reason: 'Target has "none" inheritance and cannot inherit any skills via fusion' };
  }
  const [elements, types] = INHERIT_TABLES[family];
  const row = type && types.split(' ').find(t => t.startsWith(`${type}:`));
  if (!row) {
    return { element, inheritable: true, reason: 'Allowed by target inheritance rules' };
  }
  const normElem = element === 'Nuke' ? 'Nuclear' : element;
  const at = elements.split(' ').indexOf(normElem);
  if (at < 0) {
    return { element, inheritable: true, reason: `${element} skills bypass elemental inheritance restrictions (inheritable via fusion)` };
  }
  if (row.split(':')[1][at] === '1') {
    return { element, inheritable: true, reason: `Allowed by ${label || type} inheritance` };
  }
  return {
    element,
    inheritable: false,
    reason: `Blocked by ${label || type} inheritance (${element} skills cannot be inherited via fusion; use a Skill Card if available)`
  };
}

export function rankSkillRoutes(routes, owned, level = 0, costOf = null) {
  return routes.map(route => {
    const missing = route.ingredients.filter(n => !owned.has(n));
    let outOfPocketCostYen = route.cost;
    if (costOf) {
      const usedCounts = new Map();
      for (const n of (route.leaves || route.ingredients)) {
        usedCounts.set(n, (usedCounts.get(n) || 0) + 1);
      }
      outOfPocketCostYen = 0;
      for (const [n, count] of usedCounts.entries()) {
        const unitCost = costOf(n);
        outOfPocketCostYen += owned.has(n) ? unitCost * (count - 1) : unitCost * count;
      }
    }
    return {
      ...route,
      missing,
      outOfPocketCostYen,
      group: Math.min(missing.length, 2),
      needsLevel: level > 0 && route.level > level ? route.level : 0
    };
  }).sort((a, b) =>
    (a.needsLevel > 0) - (b.needsLevel > 0) || a.group - b.group || a.outOfPocketCostYen - b.outOfPocketCostYen ||
    a.fusions - b.fusions || a.cost - b.cost || a.level - b.level || compareNames(a.key, b.key));
}

export function suggestSkillUnlocks(ranked, limit = 3) {
  const counts = new Map();
  for (const r of ranked) {
    if (!r.needsLevel && r.missing.length === 1) counts.set(r.missing[0], (counts.get(r.missing[0]) || 0) + 1);
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || compareNames(a.name, b.name))
    .slice(0, limit);
}

export function buildSkillRoutes(game, target, skills, owned, level = 0) {
  const all = (1 << skills.length) - 1;
  const mask = test => skills.reduce((m, sk, i) => (test(sk) ? m | (1 << i) : m), 0);
  const memo = fn => {
    const seen = new Map();
    return name => {
      if (!seen.has(name)) seen.set(name, fn(name));
      return seen.get(name);
    };
  };
  const learned = memo(name => mask(sk => game.learns(name, sk)));
  const accepted = memo(name => mask(sk => game.accepts(name, sk)));
  const recipes = memo(name => game.recipesFor(name).map(r => [...r].sort(compareNames)));
  if (!all || accepted(target) !== all) return [];

  const ways = new Map();
  function waysToCarry(name, want) {
    const id = `${want}|${name}`;
    if (ways.has(id)) return ways.get(id);
    const pass = want & ~learned(name);
    let list = [];
    if (!pass) list = [null];
    else if ((accepted(name) & pass) === pass) {
      list = recipes(name).filter(r => !r.includes(target) && (r.reduce((m, n) => m | learned(n), 0) & pass) === pass);
      if (skills.length > 1 && list.length > 4) {
        list = rankSkillRoutes(list.map(r => ({
          key: r.join(' + '), recipe: r, ingredients: r, fusions: 1,
          cost: r.reduce((t, n) => t + game.cost(n), 0),
          level: Math.max(...r.map(game.level))
        })), owned, level, game.cost).slice(0, 4).map(r => r.recipe);
      }
    }
    ways.set(id, list);
    return list;
  }

  function partsOf(recipe, pass) {
    let left = pass;
    return recipe.map(name => {
      const learns = learned(name) & left;
      left &= ~learns;
      return { name, learns, carries: 0 };
    });
  }

  const routes = [];
  const seen = new Set();
  function add(recipe, want, how) {
    const steps = [];
    const leaves = [];
    let top = game.level(target);
    recipe.forEach((name, i) => {
      top = Math.max(top, game.level(name));
      if (!how[i]) { leaves.push(name); return; }
      const pass = want[i] & ~learned(name);
      steps.push({ result: name, parts: partsOf(how[i], pass), passes: pass });
      how[i].forEach(n => { leaves.push(n); top = Math.max(top, game.level(n)); });
    });
    steps.push({
      result: target, passes: all,
      parts: recipe.map((name, i) => ({ name, learns: want[i] & learned(name), carries: want[i] & ~learned(name) }))
    });
    const key = steps.map(s => `${s.parts.map(p => p.name).join(' + ')} = ${s.result}`).join('; ');
    if (seen.has(key)) return;
    seen.add(key);
    routes.push({
      key, steps, ingredients: [...new Set(leaves)], leaves, fusions: steps.length,
      cost: leaves.reduce((t, n) => t + game.cost(n), 0), level: top
    });
  }

  for (const recipe of recipes(target)) {
    const carriers = skills.map((_, s) => {
      const direct = recipe.findIndex(n => (learned(n) >> s) & 1);
      return direct >= 0 ? [direct] : recipe.map((_, i) => i).filter(i => (accepted(recipe[i]) >> s) & 1);
    });
    const want = recipe.map(() => 0);
    const how = recipe.map(() => null);
    const choose = i => {
      if (i === recipe.length) { add(recipe, want, how); return; }
      for (const way of waysToCarry(recipe[i], want[i])) { how[i] = way; choose(i + 1); }
    };
    const assign = s => {
      if (s === skills.length) { choose(0); return; }
      for (const i of carriers[s]) { want[i] |= 1 << s; assign(s + 1); want[i] &= ~(1 << s); }
    };
    assign(0);
  }
  return routes;
}

/**
 * Globally optimizes a multi-skill build across ALL 2^k (k <= 4) splits of:
 *   - Fusion inheritance (up to 2 steps, or 0 fusions if target is already owned)
 *   - Electric Chair / Fusion Alarm Skill Cards (including blocked skills!)
 * Accounts for already-owned Personas (first copy ¥0 out-of-pocket), shared
 * materials across fusion & itemization (re-summon cost when consumed twice),
 * DLC pool filtering, protagonist level cap, and Fusion Alarm toggle.
 */
function optimizeGlobalSkillBuild({
  game,
  targetName,
  planned,
  itemizers,
  owned,
  level = 0,
  allowAlarm = true,
  limit = 4
}) {
  if (!planned.length) return [];

  // Score an individual itemizer Persona for a given skill under an Alarm mode & level cap
  function bestItemizer(skill, permitAlarm, reservedOwned) {
    const hasCap = level > 0 && level < 99;
    const candidates = (itemizers[skill] || []).filter(c =>
      (permitAlarm || !c.isAlarm) && (!hasCap || c.level <= level || owned.has(c.name))
    );
    if (!candidates.length) return null;
    const scored = candidates.map(c => {
      const lv = game.level(c.name);
      const summonCost = game.cost(c.name);
      const canUseOwned = owned.has(c.name) && !reservedOwned.has(c.name);
      const oopCost = canUseOwned ? 0 : summonCost;
      const needsLv = level > 0 && lv > level ? lv : 0;
      return {
        skill,
        persona: c.name,
        level: lv,
        isAlarm: c.isAlarm,
        owned: canUseOwned,
        summonCostYen: summonCost,
        outOfPocketCostYen: oopCost,
        needsLevel: needsLv
      };
    });
    scored.sort((a, b) =>
      (a.needsLevel > 0) - (b.needsLevel > 0) ||
      a.outOfPocketCostYen - b.outOfPocketCostYen ||
      Number(a.isAlarm) - Number(b.isAlarm) ||
      a.summonCostYen - b.summonCostYen ||
      compareNames(a.persona, b.persona)
    );
    return scored[0];
  }

  // Cheapest plain fusion of targetName (when 0 skills need to be inherited via fusion)
  function cheapestBaseFusion() {
    const baseRecipes = game.recipesFor(targetName).map(r => {
      const sorted = [...r].sort(compareNames);
      return {
        key: `${sorted.join(' + ')} = ${targetName}`,
        ingredients: [...new Set(sorted)],
        leaves: sorted,
        fusions: 1,
        cost: sorted.reduce((t, n) => t + game.cost(n), 0),
        level: Math.max(game.level(targetName), ...sorted.map(game.level))
      };
    });
    return rankSkillRoutes(baseRecipes, owned, level, game.cost)[0] || null;
  }

  const baseFusion = cheapestBaseFusion();
  const totalMasks = 1 << planned.length;
  const alarmModes = allowAlarm ? [false, true] : [false];
  const plans = [];
  const seenPlanKeys = new Set();

  for (const permitAlarm of alarmModes) {
    for (let fusionMask = 0; fusionMask < totalMasks; fusionMask++) {
      const fusedSkills = [];
      const cardSkills = [];
      for (let i = 0; i < planned.length; i++) {
        if ((fusionMask >> i) & 1) fusedSkills.push(planned[i]);
        else cardSkills.push(planned[i]);
      }

      // Skip masks trying to fuse skills the target cannot inherit
      if (fusedSkills.some(sk => !game.accepts(targetName, sk))) continue;

      // Evaluate base fusion candidate(s) for fusedSkills
      const fusionOptions = [];
      if (fusedSkills.length === 0) {
        if (owned.has(targetName)) {
          fusionOptions.push({ mode: 'owned_target', route: null, leaves: [], fusions: 0, maxLevel: game.level(targetName) });
        }
        if (baseFusion) {
          fusionOptions.push({ mode: 'base_fusion', route: baseFusion, leaves: baseFusion.leaves, fusions: 1, maxLevel: baseFusion.level });
        }
      } else {
        const subRoutes = rankSkillRoutes(buildSkillRoutes(game, targetName, fusedSkills, owned, level), owned, level, game.cost);
        for (const r of subRoutes.slice(0, 2)) {
          fusionOptions.push({ mode: 'skill_fusion', route: r, leaves: r.leaves || r.ingredients, fusions: r.fusions, maxLevel: r.level });
        }
      }
      if (!fusionOptions.length) continue;

      for (const fOpt of fusionOptions) {
        // Track stock usage: first use of an owned Persona costs ¥0; second use requires re-summoning
        const usedCounts = new Map();
        const consumedOwned = new Set();
        for (const leaf of fOpt.leaves) {
          usedCounts.set(leaf, (usedCounts.get(leaf) || 0) + 1);
          if (owned.has(leaf)) consumedOwned.add(leaf);
        }

        const chosenCards = [];
        let possible = true;
        for (const sk of cardSkills) {
          const picked = bestItemizer(sk, permitAlarm, consumedOwned);
          if (!picked) { possible = false; break; }
          usedCounts.set(picked.persona, (usedCounts.get(picked.persona) || 0) + 1);
          if (picked.owned) consumedOwned.add(picked.persona);
          chosenCards.push(picked);
        }
        if (!possible) continue;

        let compendiumCostYen = 0;
        let outOfPocketCostYen = 0;
        const ownedMaterials = [];
        const missingMaterials = [];
        const sharedMaterials = [];

        for (const [name, count] of usedCounts.entries()) {
          const unitCost = game.cost(name);
          compendiumCostYen += unitCost * count;
          if (owned.has(name)) {
            ownedMaterials.push(name);
            // First copy is free from stock; extra copies require Compendium re-summon
            if (count > 1) outOfPocketCostYen += unitCost * (count - 1);
          } else {
            missingMaterials.push(name);
            outOfPocketCostYen += unitCost * count;
          }
          if (count > 1) sharedMaterials.push({ persona: name, copiesNeeded: count });
        }

        const requiresFusionAlarm = chosenCards.some(c => c.isAlarm);
        const maxLevel = Math.max(fOpt.maxLevel, ...chosenCards.map(c => c.level));
        const needsLevel = level > 0 && maxLevel > level ? maxLevel : 0;

        const strategy = fOpt.mode === 'owned_target'
          ? 'skill_cards_on_owned_target'
          : cardSkills.length === 0
            ? 'pure_fusion'
            : fusedSkills.length === 0
              ? 'base_fusion_plus_skill_cards'
              : 'hybrid_fusion_and_cards';

        const sig = `${strategy}|${fOpt.route?.key || 'owned'}|${chosenCards.map(c => `${c.skill}:${c.persona}:${c.isAlarm ? 1 : 0}`).sort().join(',')}`;
        if (seenPlanKeys.has(sig)) continue;
        seenPlanKeys.add(sig);

        const requiredDlc = [...new Set([
          ...(isDlcPersona(game.personaData(targetName)) ? [targetName] : []),
          ...[...usedCounts.keys()].filter(n => isDlcPersona(game.personaData(n)))
        ])].sort(compareNames);

        plans.push({
          strategy,
          compendiumCostYen,
          outOfPocketCostYen,
          fusions: fOpt.fusions,
          requiresFusionAlarm,
          maxLevel,
          needsLevel,
          requiredDlc,
          fusedSkills,
          fusionRoute: fOpt.route ? fOpt.route.key : null,
          skillCards: chosenCards.map(({ needsLevel: _nl, ...c }) => c),
          ownedMaterials: ownedMaterials.sort(compareNames),
          missingMaterials: missingMaterials.sort(compareNames),
          ...(sharedMaterials.length ? { sharedMaterials } : {})
        });
      }
    }
  }

  plans.sort((a, b) =>
    (a.needsLevel > 0) - (b.needsLevel > 0) ||
    a.outOfPocketCostYen - b.outOfPocketCostYen ||
    Number(a.requiresFusionAlarm) - Number(b.requiresFusionAlarm) ||
    a.fusions - b.fusions ||
    a.compendiumCostYen - b.compendiumCostYen
  );

  return plans.slice(0, limit);
}

export function planSkills({
  fusionIndex,
  skillsList,
  targetName,
  skillNames,
  owned = new Set(),
  level = 0,
  allowAlarm = true,
  includeDlc = true,
  limit = 10
}) {
  const { personaMap, gameId } = fusionIndex;
  const supportsAlarm = gameId === 'p5r';
  const effectiveAllowAlarm = supportsAlarm && Boolean(allowAlarm);
  const target = personaMap[targetName];
  const wanted = (Array.isArray(skillNames) ? skillNames : String(skillNames || '').split(',')).map(s => String(s).trim()).filter(Boolean);
  if (!target || !wanted.length) return null;

  const info = {};
  const canonicalByLower = new Map();
  const canonicalByLoose = new Map();
  const looseSkill = s => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const sk of skillsList || []) {
    if (!sk?.name) continue;
    info[sk.name] ||= sk;
    const lc = sk.name.toLowerCase();
    if (!canonicalByLower.has(lc)) canonicalByLower.set(lc, sk.name);
    const ls = looseSkill(sk.name);
    if (!canonicalByLoose.has(ls)) canonicalByLoose.set(ls, sk.name);
  }
  for (const p of Object.values(personaMap)) {
    for (const skName of Object.keys(p?.skills || {})) {
      const lc = skName.toLowerCase();
      if (!canonicalByLower.has(lc)) canonicalByLower.set(lc, skName);
      const ls = looseSkill(skName);
      if (!canonicalByLoose.has(ls)) canonicalByLoose.set(ls, skName);
    }
  }
  const resolveSkillName = raw => {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (info[s]) return s;
    return canonicalByLower.get(s.toLowerCase()) || canonicalByLoose.get(looseSkill(s)) || s;
  };
  const resolvedWanted = [...new Set(wanted.map(resolveSkillName).filter(Boolean))];
  const at = (name, sk) => personaMap[name]?.skills?.[sk];
  const accepts = (name, sk) => canInheritSkill(gameId, personaMap[name]?.inherits, info[sk]);
  const learnLevelText = v => (v < 1 ? 'Innate' : v >= SPECIAL_SKILL_LEVEL ? 'Special' : `Lv. ${Math.floor(v)}`);

  const allPersonaSkills = new Set();
  for (const p of Object.values(personaMap)) {
    for (const skName of Object.keys(p?.skills || {})) allPersonaSkills.add(skName);
  }
  const hasLevelCap = level > 0 && level < 99;
  const naturalSkills = [];
  const needed = [];
  const unknownSkills = new Set();
  const allItemizers = {};
  const itemizers = {};
  const inheritanceAudit = [];
  for (const sk of resolvedWanted) {
    const natLevel = at(targetName, sk);
    const existsInGame = Boolean(info[sk]) || allPersonaSkills.has(sk);
    if (!existsInGame) {
      unknownSkills.add(sk);
      needed.push(sk);
      inheritanceAudit.push({
        skill: sk,
        element: 'Unknown',
        natural: false,
        inheritable: false,
        reason: `Skill "${sk}" not found in ${gameId}.`
      });
      continue;
    }
    const audit = explainSkillInheritance(gameId, target.inherits, info[sk]);
    if (natLevel !== undefined) {
      const atLevel = learnLevelText(natLevel);
      naturalSkills.push({ skill: sk, atLevel });
      inheritanceAudit.push({ skill: sk, element: audit.element, natural: true, atLevel, inheritable: true, reason: `Learned naturally by ${targetName} (${atLevel})` });
    } else {
      needed.push(sk);
      inheritanceAudit.push({ skill: sk, element: audit.element, natural: false, inheritable: audit.inheritable, reason: audit.reason });
    }
    for (const [name, p] of Object.entries(personaMap)) {
      const lv = fusionLevel(p);
      const entryBase = { name, level: lv, summonCostYen: estimatePersonaCost(lv), owned: owned.has(name), isDlc: isDlcPersona(p) };
      if (p.item === sk) (allItemizers[sk] ||= []).push({ ...entryBase, isAlarm: false });
      if (supportsAlarm && p.itemr === sk) (allItemizers[sk] ||= []).push({ ...entryBase, isAlarm: true });
    }
    if (allItemizers[sk]) {
      const filtered = allItemizers[sk].filter(c => effectiveAllowAlarm || !c.isAlarm);
      if (filtered.length) itemizers[sk] = filtered;
    }
  }

  const planned = needed.slice(0, MAX_PLANNED_SKILLS);
  const notPlanned = needed.slice(MAX_PLANNED_SKILLS);

  const makeGame = cap => {
    const cache = new Map();
    const withinCap = name => !cap || fusionLevel(personaMap[name]) <= cap || owned.has(name);
    return {
      recipesFor: name => {
        if (!cache.has(name)) {
          let recs = calcFusionRecipes(fusionIndex, name).map(r => r.map(i => i.name));
          if (cap) {
            if (!withinCap(name)) recs = [];
            else recs = recs.filter(r => r.every(withinCap));
          }
          cache.set(name, recs);
        }
        return cache.get(name);
      },
      personaData: name => personaMap[name],
      learns: (name, sk) => at(name, sk) < SPECIAL_SKILL_LEVEL,
      accepts: (name, sk) => !unknownSkills.has(sk) && accepts(name, sk),
      level: name => fusionLevel(personaMap[name]),
      cost: name => estimatePersonaCost(fusionLevel(personaMap[name]))
    };
  };

  const game = makeGame(hasLevelCap ? level : 0);
  const ranked = rankSkillRoutes(buildSkillRoutes(game, targetName, planned, owned, level), owned, level, game.cost).map(r => ({
    ...r,
    requiredDlc: [...new Set([
      ...(isDlcPersona(target) ? [targetName] : []),
      ...r.ingredients.filter(n => isDlcPersona(personaMap[n]))
    ])].sort(compareNames)
  }));
  const blocked = planned.filter(sk => !unknownSkills.has(sk) && !accepts(targetName, sk));
  const blockedSet = new Set(blocked);
  const unlearned = planned.filter(sk => !blockedSet.has(sk) && (unknownSkills.has(sk) || !Object.keys(personaMap).some(n => game.learns(n, sk))));
  const optimalPlans = optimizeGlobalSkillBuild({
    game,
    targetName,
    planned,
    itemizers: allItemizers,
    owned,
    level,
    allowAlarm: effectiveAllowAlarm,
    limit: Math.min(limit, 5)
  });

  // Build explainable diagnostics whenever no optimal plan or no pure-fusion route exists
  let diagnostics = null;
  if (planned.length > 0 && (optimalPlans.length === 0 || ranked.length === 0)) {
    const constraintsTriggered = [];
    const suggestions = [];
    const targetRecipes = game.recipesFor(targetName);

    if (hasLevelCap && optimalPlans.length === 0) {
      if (fusionLevel(target) > level && !owned.has(targetName)) {
        constraintsTriggered.push(`Target ${targetName} is Lv. ${fusionLevel(target)}, above playerLevel cap (${level}).`);
        suggestions.push(`Raise playerLevel to at least ${fusionLevel(target)} (or register ${targetName} as owned if already fused via Strength Confidant).`);
      } else {
        const uncappedGame = makeGame(0);
        const uncappedPlans = optimizeGlobalSkillBuild({
          game: uncappedGame,
          targetName,
          planned,
          itemizers: allItemizers,
          owned,
          level: 0,
          allowAlarm: effectiveAllowAlarm,
          limit: 1
        });
        if (uncappedPlans.length > 0) {
          const minNeededLevel = uncappedPlans[0].maxLevel;
          constraintsTriggered.push(`All valid routes/skill cards for [${planned.join(', ')}] on ${targetName} exceed playerLevel (${level}); lowest uncapped plan requires Lv. ${minNeededLevel}.`);
          suggestions.push(`Raise playerLevel to at least ${minNeededLevel} (or omit playerLevel) to unlock ${uncappedPlans[0].strategy} (${uncappedPlans[0].fusionRoute || 'skill cards'}).`);
          if (supportsAlarm && !effectiveAllowAlarm) suggestions.push('Or pass allowAlarm: true to check if lower-level Fusion Alarm Skill Cards exist.');
          if (!includeDlc) suggestions.push('Or pass includeDlc: true to check if lower-level DLC learners/itemizers exist.');
        }
      }
    }

    if (targetRecipes.length === 0 && !owned.has(targetName) && !(hasLevelCap && fusionLevel(target) > level)) {
      constraintsTriggered.push(`${targetName} has no fusion recipes in the active pool (base-only, Treasure Demon, level-capped, or DLC-filtered) and is not registered as owned.`);
      if (!includeDlc) suggestions.push('Pass includeDlc: true if DLC Personas are available.');
      suggestions.push(`If you already own ${targetName}, register it via update_progress (addOwnedPersonas) to plan Skill Cards with 0 fusions.`);
    }
    for (const sk of blocked) {
      const allCards = allItemizers[sk] || [];
      const nonAlarmCards = allCards.filter(c => !c.isAlarm);
      const alarmCards = allCards.filter(c => c.isAlarm);
      if (supportsAlarm && !effectiveAllowAlarm && nonAlarmCards.length === 0 && alarmCards.length > 0) {
        constraintsTriggered.push(`"${sk}" cannot be inherited by ${targetName} and its only Skill Card requires Fusion Alarm (${alarmCards.map(c => c.name).join(', ')}), while allowAlarm is false.`);
        suggestions.push('Pass allowAlarm: true to allow Fusion Alarm Electric Chair Skill Cards.');
      } else if (allCards.length === 0) {
        constraintsTriggered.push(`"${sk}" is blocked by ${targetName}'s inheritance rules and has no Skill Card itemizer in the current pool.`);
        if (!includeDlc) suggestions.push('Try includeDlc: true in case a DLC Persona itemizes into this Skill Card.');
      } else {
        constraintsTriggered.push(`"${sk}" is blocked from pure fusion inheritance by ${targetName}'s inheritance rules (resolved via Skill Card in optimalPlans).`);
      }
    }
    for (const sk of unlearned) {
      if (unknownSkills.has(sk)) {
        constraintsTriggered.push(`Skill "${sk}" was not found in ${gameId}.`);
      } else if (!blockedSet.has(sk)) {
        const allCards = allItemizers[sk] || [];
        constraintsTriggered.push(`No Persona in the active pool learns "${sk}" as an inheritable level-up skill.${allCards.length ? ' Available via Skill Card.' : ''}`);
        if (!includeDlc) suggestions.push('Try includeDlc: true if a DLC Persona learns or itemizes this skill.');
      }
    }
    if (optimalPlans.length === 0 && constraintsTriggered.length === 0) {
      constraintsTriggered.push(`No 1-to-2-step fusion or hybrid Skill Card plan could place [${planned.join(', ')}] onto ${targetName} within current constraints.`);
      if (supportsAlarm && !effectiveAllowAlarm) suggestions.push('Try allowAlarm: true to unlock Fusion Alarm Skill Cards.');
      if (!includeDlc) suggestions.push('Try includeDlc: true to expand donor and itemizer pools.');
      suggestions.push('Consider using find_fusion_path for a 3-to-4-step fusion chain to move skills onto an intermediate ingredient first.');
    }

    diagnostics = {
      status: optimalPlans.length === 0 ? 'no_complete_plan_found' : 'no_pure_fusion_route_use_optimal_plans',
      constraintsTriggered,
      suggestions: [...new Set(suggestions)]
    };
  }

  return {
    targetName,
    targetInheritance: inheritanceText(gameId, target.inherits),
    inheritanceAudit,
    naturalSkills,
    planned,
    notPlanned,
    blocked,
    unlearned,
    itemizers,
    unlocks: suggestSkillUnlocks(ranked),
    optimalPlans,
    ...(diagnostics ? { diagnostics } : {}),
    totalRoutes: ranked.length,
    routes: ranked.slice(0, limit)
  };
}

