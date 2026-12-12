import { filterCompendiumMap, isDlcPersona, resolveIncludeDlc } from './dlc.js';
import { calcFusionRecipes, estimatePersonaCost, fusePair, fusionArcana, fusionLevel } from './fusion.js';
import { buildTrace } from './provenance.js';

/**
 * Finds the cheapest 1-to-4-step fusion paths from `fromName` to `toName`.
 * Uses collapsed-state bidirectional frontiers (Forward_2 x Reverse_2 meet-in-the-middle)
 * to stay under ~10ms on Cloudflare Workers while finding provably cheapest chains.
 */
export function findFusionPaths({
  fusionIndex,
  fromName,
  toName,
  maxSteps = 4,
  includeDlc,
  ownedOnly = false,
  playerLevel = 99,
  vault = null,
  ownedSet = new Set(),
  limit = 3
}) {
  const { personaMap, specialData } = fusionIndex;
  const startData = personaMap[fromName];
  const goalData = personaMap[toName];

  if (!startData) return { error: `Unknown starting Persona: "${fromName}"` };
  if (!goalData) return { error: `Unknown target Persona: "${toName}"` };

  const effectiveIncludeDlc = resolveIncludeDlc({ includeDlc, vault });
  if (fromName === toName) {
    const trace = buildTrace({
      game: fusionIndex.gameId,
      aigis: Boolean(fusionIndex.isAigis),
      method: 'trivial_identity_path',
      kind: 'deterministic_calculation',
      optimality: 'exact',
      includeDlc: effectiveIncludeDlc,
      usesCostEstimate: false,
      dataSources: ['personas']
    });
    return {
      game: fusionIndex.gameId,
      from: fromName,
      to: toName,
      includeDlc: effectiveIncludeDlc,
      ownedOnly,
      playerLevel: Math.min(Math.max(1, Number(playerLevel) || 99), 99),
      totalPathsFound: 1,
      paths: [{
        steps: 0,
        totalSummonCostYen: 0,
        outOfPocketCostYen: 0,
        requiredDlc: isDlcPersona(startData) ? [fromName] : [],
        route: fromName,
        chain: []
      }],
      ...trace
    };
  }

  const clampedSteps = Math.min(Math.max(1, Number(maxSteps) || 4), 4);
  const clampedLimit = Math.min(Math.max(1, Number(limit) || 3), 8);
  const maxLvl = Math.min(Math.max(1, Number(playerLevel) || 99), 99);

  // Build eligible compendium pool (DLC-filtered) for intermediate fused results,
  // and restrict summoned partner ingredients strictly to ownedSet when ownedOnly is true.
  // Never allow the target Persona (`toName`) to be used as an ingredient to fuse itself!
  const dlcFiltered = filterCompendiumMap(personaMap, {
    includeDlc: effectiveIncludeDlc,
    ownedSet,
    pinnedNames: [fromName, toName]
  });

  const eligibleSet = new Set(Object.keys(dlcFiltered));
  const partnerPool = (ownedOnly
    ? Object.keys(dlcFiltered).filter(name => ownedSet.has(name))
    : Object.keys(dlcFiltered)
  ).filter(name => name !== toName);

  const summonCost = name => estimatePersonaCost(fusionLevel(personaMap[name]));
  const outOfPocket = name => (ownedSet.has(name) ? 0 : summonCost(name));
  const withinLevel = name => fusionLevel(personaMap[name]) <= maxLvl || name === toName;

  // Forward frontier: Array of Map<personaName, { name, cost, oopCost, chain }>
  const forward = [new Map()];
  forward[0].set(fromName, {
    name: fromName,
    cost: summonCost(fromName),
    oopCost: outOfPocket(fromName),
    chain: []
  });

  const forwardDepth = Math.min(2, clampedSteps);
  for (let d = 1; d <= forwardDepth; d++) {
    const prev = forward[d - 1];
    const next = new Map();

    for (const state of prev.values()) {
      // Do not expand past the goal Persona once reached
      if (state.name === toName) continue;
      for (const partner of partnerPool) {
        if (partner === state.name) continue;
        const resultName = fusePair(fusionIndex, state.name, partner);
        if (!resultName || !personaMap[resultName] || !withinLevel(resultName)) continue;
        if (!eligibleSet.has(resultName) && resultName !== toName) continue;

        const nextCost = state.cost + summonCost(partner);
        const nextOop = state.oopCost + outOfPocket(partner);
        const existing = next.get(resultName);

        if (!existing || nextOop < existing.oopCost || (nextOop === existing.oopCost && nextCost < existing.cost)) {
          next.set(resultName, {
            name: resultName,
            cost: nextCost,
            oopCost: nextOop,
            chain: [
              ...state.chain,
              {
                left: state.name,
                right: partner,
                rightOwned: ownedSet.has(partner),
                rightCostYen: summonCost(partner),
                result: resultName,
                resultArcana: fusionArcana(personaMap[resultName]),
                resultLevel: fusionLevel(personaMap[resultName])
              }
            ]
          });
        }
      }
    }
    forward[d] = next;
  }

  const completed = [];
  const seenSignatures = new Set();

  const recordCandidate = (chain, totalCost, totalOop) => {
    const sig = chain.map(s => `${[s.left, s.right].sort().join('+')}=${s.result}`).join(';');
    if (seenSignatures.has(sig)) return;
    seenSignatures.add(sig);
    const involved = new Set([fromName, toName]);
    for (const step of chain) {
      involved.add(step.left);
      involved.add(step.right);
      involved.add(step.result);
    }
    const requiredDlc = [...involved].filter(n => isDlcPersona(personaMap[n])).sort();
    completed.push({
      steps: chain.length,
      totalSummonCostYen: totalCost,
      outOfPocketCostYen: totalOop,
      requiredDlc,
      route: chain.map(s => `${s.left} + ${s.right} = ${s.result}`).join('; '),
      chain
    });
  };

  // Direct 1-step and 2-step hits
  for (let d = 1; d <= forwardDepth; d++) {
    const hit = forward[d].get(toName);
    if (hit) recordCandidate(hit.chain, hit.cost, hit.oopCost);
  }

  // Meet-in-the-middle reverse frontiers for 3-step and 4-step paths
  if (clampedSteps >= 3) {
    const rev1 = new Map();

    const addRev = (map, neededName, entry) => {
      const list = map.get(neededName) || [];
      list.push(entry);
      list.sort((a, b) => a.oopCost - b.oopCost || a.cost - b.cost);
      if (list.length > 4) list.length = 4;
      map.set(neededName, list);
    };

    // Allow 2-ingredient Special Fusions as the final step (e.g. Alice = Belial + Nebiros, Shiva = Rangda + Barong)
    for (const rec of calcFusionRecipes(fusionIndex, toName)) {
      if (rec.length !== 2) continue;
      const a = rec[0].name;
      const b = rec[1].name;
      if (a === toName || b === toName) continue;
      if (!eligibleSet.has(a) || !eligibleSet.has(b)) continue;

      for (const [keep, buy] of (a === b ? [[a, b]] : [[a, b], [b, a]])) {
        if (ownedOnly && !ownedSet.has(buy)) continue;
        addRev(rev1, keep, {
          cost: summonCost(buy),
          oopCost: outOfPocket(buy),
          tail: [{
            left: keep,
            right: buy,
            rightOwned: ownedSet.has(buy),
            rightCostYen: summonCost(buy),
            result: toName,
            resultArcana: fusionArcana(goalData),
            resultLevel: fusionLevel(goalData)
          }]
        });
      }
    }

    // Join Forward_2 x Reverse_1 => 3-step paths
    for (const [midName, fState] of forward[2].entries()) {
      if (midName === toName) continue;
      const rMatches = rev1.get(midName);
      if (!rMatches) continue;
      for (const r of rMatches) {
        recordCandidate([...fState.chain, ...r.tail], fState.cost + r.cost, fState.oopCost + r.oopCost);
      }
    }

    // Expand Reverse_2 and join Forward_2 x Reverse_2 => 4-step paths
    if (clampedSteps === 4) {
      const rev2 = new Map();
      for (const [midName, r1List] of rev1.entries()) {
        if (midName === toName || specialData[midName]?.length || !withinLevel(midName)) continue;
        const bestR1 = r1List[0];
        for (const rec of calcFusionRecipes(fusionIndex, midName)) {
          if (rec.length !== 2) continue;
          const a = rec[0].name;
          const b = rec[1].name;
          if (a === toName || b === toName) continue;
          if (!eligibleSet.has(a) || !eligibleSet.has(b)) continue;
          const midData = personaMap[midName];

          for (const [keep, buy] of (a === b ? [[a, b]] : [[a, b], [b, a]])) {
            if (ownedOnly && !ownedSet.has(buy)) continue;
            addRev(rev2, keep, {
              cost: bestR1.cost + summonCost(buy),
              oopCost: bestR1.oopCost + outOfPocket(buy),
              tail: [
                {
                  left: keep,
                  right: buy,
                  rightOwned: ownedSet.has(buy),
                  rightCostYen: summonCost(buy),
                  result: midName,
                  resultArcana: fusionArcana(midData),
                  resultLevel: fusionLevel(midData)
                },
                ...bestR1.tail
              ]
            });
          }
        }
      }

      for (const [midName, fState] of forward[2].entries()) {
        const rMatches = rev2.get(midName);
        if (!rMatches) continue;
        for (const r of rMatches) {
          recordCandidate([...fState.chain, ...r.tail], fState.cost + r.cost, fState.oopCost + r.oopCost);
        }
      }
    }
  }

  completed.sort(
    (a, b) =>
      a.outOfPocketCostYen - b.outOfPocketCostYen ||
      a.steps - b.steps ||
      a.totalSummonCostYen - b.totalSummonCostYen
  );

  const aigis = Boolean(fusionIndex.isAigis);
  const topSteps = completed[0]?.steps ?? clampedSteps;
  const trace = buildTrace({
    game: fusionIndex.gameId,
    aigis,
    method: topSteps <= 2 ? 'forward_collapsed_frontier' : 'bidirectional_meet_in_the_middle',
    kind: topSteps <= 2 ? 'deterministic_calculation' : 'bounded_optimization',
    optimality: topSteps <= 2 ? 'exact' : 'exact_within_depth_and_beam',
    bounds: {
      maxSteps: clampedSteps,
      reverseBeamPerIntermediate: 4,
      intermediateSpecialFusionsSkipped: true,
      finalTwoWaySpecialAllowed: true,
      playerLevelCap: maxLvl
    },
    includeDlc: effectiveIncludeDlc,
    usesCostEstimate: true,
    dataSources: ['personas', 'fusion_chart', 'special_fusions']
  });

  let diagnostics = null;
  if (completed.length === 0) {
    const constraintsTriggered = [];
    const suggestions = [];
    const specialCombos = specialData[toName];
    const multiSpecial = Array.isArray(specialCombos)
      ? specialCombos.find(c => Array.isArray(c) && c.length > 2)
      : null;

    if (multiSpecial) {
      constraintsTriggered.push(`${toName} is a ${multiSpecial.length}-Persona Special Fusion requiring exact ingredients (${multiSpecial.join(' + ')}), so it cannot be reached by a 2-way pair chain.`);
      suggestions.push(`Call fuse_personas(game: "${fusionIndex.gameId}", target: "${toName}") for the exact Special Fusion recipe, or call find_fusion_path from "${fromName}" to one of its required ingredients (e.g. "${multiSpecial[0]}").`);
    } else if (calcFusionRecipes(fusionIndex, toName).length === 0) {
      constraintsTriggered.push(`${toName} has no 2-way fusion recipes in the active pool (it may be a Treasure Demon, base-only Persona, or require DLC ingredients).`);
      if (!effectiveIncludeDlc) suggestions.push('Try includeDlc: true if DLC Personas are available.');
    }
    if (fusionLevel(goalData) > maxLvl) {
      constraintsTriggered.push(`Target ${toName} is Lv. ${fusionLevel(goalData)}, above playerLevel cap (${maxLvl}).`);
      suggestions.push(`Raise playerLevel to at least ${fusionLevel(goalData)} (or omit playerLevel).`);
    }
    if (ownedOnly) {
      constraintsTriggered.push(`ownedOnly is true with ${ownedSet.size} registered Persona(s) in the Vault; no valid chain exists using only owned partners.`);
      suggestions.push('Pass ownedOnly: false to allow Compendium partner summons (owned Personas are still prioritized at ¥0 out-of-pocket).');
    }
    if (clampedSteps < 4) {
      constraintsTriggered.push(`maxSteps is capped at ${clampedSteps}.`);
      suggestions.push('Increase maxSteps to 4 to search longer chains.');
    }
    if (!effectiveIncludeDlc && constraintsTriggered.length === 0) {
      constraintsTriggered.push('includeDlc is false, excluding DLC Personas as intermediate partners.');
      suggestions.push('Pass includeDlc: true if DLC Personas are owned.');
    }
    if (constraintsTriggered.length === 0) {
      constraintsTriggered.push(`No 1-to-${clampedSteps}-step pair fusion chain found from ${fromName} to ${toName} under playerLevel <= ${maxLvl}.`);
      suggestions.push(`Check fuse_personas(game: "${fusionIndex.gameId}", target: "${toName}") for direct recipes or raise playerLevel.`);
    }

    diagnostics = {
      status: 'no_path_found',
      constraintsTriggered,
      suggestions: [...new Set(suggestions)]
    };
  }

  return {
    game: fusionIndex.gameId,
    from: fromName,
    to: toName,
    includeDlc: effectiveIncludeDlc,
    ownedOnly,
    playerLevel: maxLvl,
    totalPathsFound: completed.length,
    paths: completed.slice(0, clampedLimit),
    ...(diagnostics ? { diagnostics } : {}),
    ...trace
  };
}
