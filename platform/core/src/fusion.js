import { IS_TRIANGULAR } from './constants.js';

export const fusionLevel = p => p?.level ?? p?.lvl ?? 0;
export const fusionArcana = p => p?.arcana || p?.race || '';

export function estimatePersonaCost(lvl) {
  const l = Number(lvl) || 1;
  return 27 * l * l + 120 * l + 2000;
}

export function getRecipeTotalCost(combo) {
  if (combo && combo.totalCost) return combo.totalCost;
  if (!Array.isArray(combo)) return 0;
  return combo.reduce((sum, ing) => sum + estimatePersonaCost(fusionLevel(ing.data ?? ing)), 0);
}

/**
 * Stateless, per-game fusion index. Safe for concurrent multi-game requests in Workers & Node.
 */
export function indexFusionData(gameId, personaMap, specialData, chart, gemChart = null) {
  const baseGame = String(gameId).split('_')[0];
  const isTriangular = Boolean(IS_TRIANGULAR[baseGame]);
  const gemNames = new Set(Object.keys(specialData).filter(n => !specialData[n].length));
  const byArcana = {};
  const resultsByArcana = {};

  for (const [name, data] of Object.entries(personaMap)) {
    if (gemNames.has(name)) continue;
    (byArcana[fusionArcana(data)] ||= []).push({ name, data });
  }
  for (const [arcana, list] of Object.entries(byArcana)) {
    list.sort((a, b) => fusionLevel(a.data) - fusionLevel(b.data));
    resultsByArcana[arcana] = list.filter(p => !specialData[p.name]);
  }

  const specialByIngredients = {};
  for (const [result, recipes] of Object.entries(specialData)) {
    for (const recipe of recipes) {
      specialByIngredients[[...recipe].sort().join('|')] = result;
    }
  }
  const raceOrder = Object.fromEntries(chart.races.map((r, i) => [r, i]));

  return {
    gameId: baseGame,
    isTriangular,
    personaMap,
    specialData,
    chart,
    gemChart,
    gemNames,
    byArcana,
    resultsByArcana,
    specialByIngredients,
    raceOrder,
    recipesByResult: null
  };
}

function chartCell(index, row, col) {
  const cell = index.chart.table[row]?.[col];
  return cell && cell !== '-' ? cell : null;
}

export function getResultArcana(index, arc1, arc2) {
  if (arc1 === arc2) return arc1;
  const i = index.raceOrder[arc1];
  const j = index.raceOrder[arc2];
  if (i === undefined || j === undefined) return null;
  const low = Math.min(i, j);
  const high = Math.max(i, j);
  return index.isTriangular ? chartCell(index, high, low) : chartCell(index, low, high);
}

export function getTripleArcana(index, arc1, arc2) {
  if (index.isTriangular) return null;
  const i = index.raceOrder[arc1];
  const j = index.raceOrder[arc2];
  if (i === undefined || j === undefined) return null;
  return chartCell(index, Math.max(i, j), Math.min(i, j));
}

export function findSpecialFusion(index, names) {
  if (new Set(names).size !== names.length) return null;
  const result = index.specialByIngredients[[...names].sort().join('|')];
  return result && index.personaMap[result] ? result : null;
}

export function fuseWithGem(index, gemName, otherName) {
  const { gemChart, personaMap, resultsByArcana } = index;
  if (!gemChart) return null;
  const other = { name: otherName, data: personaMap[otherName] };
  const arcana = fusionArcana(other.data);
  const offset = gemChart.table[gemChart.races.indexOf(arcana)]?.[gemChart.gems.indexOf(gemName)];
  if (!offset) return null;
  let ladder = resultsByArcana[arcana] || [];
  if (!ladder.some(p => p.name === otherName)) {
    ladder = [...ladder, other].sort((a, b) => fusionLevel(a.data) - fusionLevel(b.data));
  }
  return ladder[ladder.findIndex(p => p.name === otherName) + offset]?.name || null;
}

function topResult(index, arcana, name1, name2) {
  const top = (index.resultsByArcana[arcana] || []).slice(-1)[0];
  return top && top.name !== name1 && top.name !== name2 ? top : null;
}

export function fusePair(index, name1, name2) {
  const { personaMap, gemNames, resultsByArcana } = index;
  const p1 = personaMap[name1];
  const p2 = personaMap[name2];
  if (!p1 || !p2 || name1 === name2) return null;
  if (gemNames.has(name1) && gemNames.has(name2)) return null;
  const special = findSpecialFusion(index, [name1, name2]);
  if (special) return special;
  if (gemNames.has(name1) !== gemNames.has(name2)) {
    return gemNames.has(name1) ? fuseWithGem(index, name1, name2) : fuseWithGem(index, name2, name1);
  }
  const arc1 = fusionArcana(p1);
  const arc2 = fusionArcana(p2);
  const arcana = getResultArcana(index, arc1, arc2);
  if (!arcana) return null;
  const level = Math.floor((fusionLevel(p1) + fusionLevel(p2)) / 2) + 1;
  const pool = (resultsByArcana[arcana] || []).filter(p => p.name !== name1 && p.name !== name2);
  const match = arc1 === arc2
    ? pool.filter(p => fusionLevel(p.data) <= level).pop()
    : pool.find(p => fusionLevel(p.data) >= level) || topResult(index, arcana, name1, name2);
  return match?.name || null;
}

function compareTripleOrder(index, a, b) {
  const order = p => index.raceOrder[fusionArcana(p.data)] ?? 999;
  return fusionLevel(b.data) - fusionLevel(a.data) || order(a) - order(b);
}

function tripleResult(index, arcana, names, levelSum) {
  const level = Math.floor(levelSum / 3) + 5;
  return (index.resultsByArcana[arcana] || []).find(p => fusionLevel(p.data) >= level && !names.includes(p.name))?.name || null;
}

export function fuseTriangle(index, names) {
  if (new Set(names).size !== 3) return null;
  const [third, first, second] = names
    .map(name => ({ name, data: index.personaMap[name] }))
    .sort((a, b) => compareTripleOrder(index, a, b));
  if (!third?.data || !first?.data || !second?.data) return null;
  const middle = getResultArcana(index, fusionArcana(first.data), fusionArcana(second.data));
  const arcana = middle && getTripleArcana(index, middle, fusionArcana(third.data));
  if (!arcana) return null;
  return tripleResult(index, arcana, names, fusionLevel(third.data) + fusionLevel(first.data) + fusionLevel(second.data));
}

export function fuseForward(index, names) {
  const valid = (names || []).filter(Boolean);
  if (valid.length < 2 || valid.some(n => !index.personaMap[n])) return null;
  const result = valid.length === 2
    ? fusePair(index, valid[0], valid[1])
    : findSpecialFusion(index, valid) || (valid.length === 3 ? fuseTriangle(index, valid) : null);
  return result ? { name: result, data: index.personaMap[result], isSpecial: Boolean(index.specialData[result]?.length) } : null;
}

export function calcFusionRecipes(index, targetName) {
  const { personaMap, specialData } = index;
  if (!personaMap[targetName]) return [];
  const entry = name => ({ name, data: personaMap[name] });
  if (specialData[targetName]) {
    return specialData[targetName]
      .filter(combo => combo.every(n => personaMap[n]))
      .map(combo => combo.map(entry));
  }
  if (!index.recipesByResult) {
    const map = {};
    const names = Object.keys(personaMap);
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        const result = fusePair(index, names[i], names[j]);
        if (result && !specialData[result]) (map[result] ||= []).push([names[i], names[j]]);
      }
    }
    index.recipesByResult = map;
  }
  return (index.recipesByResult[targetName] || [])
    .map(pair => pair.map(entry))
    .sort((a, b) => getRecipeTotalCost(a) - getRecipeTotalCost(b));
}

export function calcTriangleRecipes(index, targetName, limit = 100) {
  const { personaMap, specialData, gemNames } = index;
  const target = personaMap[targetName];
  if (!target || specialData[targetName] || index.isTriangular) return [];
  const targetArcana = fusionArcana(target);
  const recipes = [];

  const pool = Object.keys(personaMap)
    .filter(name => name !== targetName && !gemNames.has(name))
    .map(name => ({ name, data: personaMap[name] }))
    .sort((a, b) => compareTripleOrder(index, a, b))
    .map(p => ({ ...p, arcana: fusionArcana(p.data), level: fusionLevel(p.data) }));

  for (let i = 0; i < pool.length; i++) {
    const third = pool[i];
    for (let j = i + 1; j < pool.length; j++) {
      const first = pool[j];
      for (let k = j + 1; k < pool.length; k++) {
        const second = pool[k];
        const middle = getResultArcana(index, first.arcana, second.arcana);
        if (!middle || getTripleArcana(index, middle, third.arcana) !== targetArcana) continue;
        const names = [second.name, first.name, third.name];
        if (tripleResult(index, targetArcana, names, third.level + first.level + second.level) !== targetName) continue;
        recipes.push({
          names,
          cost: estimatePersonaCost(third.level) + estimatePersonaCost(first.level) + estimatePersonaCost(second.level)
        });
      }
    }
  }

  return recipes
    .sort((a, b) => a.cost - b.cost)
    .slice(0, limit)
    .map(({ names, cost }) => {
      const combo = names.map(name => ({ name, data: personaMap[name] }));
      combo.totalCost = cost;
      return combo;
    });
}

/** Forward explorer: every Persona you can fuse using `sourceName` as one ingredient. */
export function calcForwardFusionsFrom(index, sourceName, { owned = new Set(), limit = 15 } = {}) {
  const { personaMap } = index;
  if (!personaMap[sourceName]) return [];
  const results = [];
  for (const partner of Object.keys(personaMap)) {
    if (partner === sourceName) continue;
    const result = fusePair(index, sourceName, partner);
    if (!result) continue;
    const pData = personaMap[result];
    results.push({
      partner,
      partnerOwned: owned.has(partner),
      result,
      arcana: fusionArcana(pData),
      level: fusionLevel(pData),
      resultOwned: owned.has(result),
      costYen: estimatePersonaCost(fusionLevel(personaMap[sourceName])) + estimatePersonaCost(fusionLevel(personaMap[partner]))
    });
  }
  return results
    .sort((a, b) => Number(b.partnerOwned) - Number(a.partnerOwned) || Number(a.resultOwned) - Number(b.resultOwned) || b.level - a.level || a.costYen - b.costYen)
    .slice(0, limit);
}

/** Finds new (unowned) Personas craftable right now using only Personas the player owns in their Vault. */
export function calcCraftableFromOwned(index, ownedSet, { maxLevel = 99, includeOwnedResults = false, limit = 15 } = {}) {
  const { personaMap, specialData } = index;
  const owned = [...ownedSet].filter(n => Boolean(personaMap[n]));
  if (owned.length < 2) return [];
  const bestByResult = new Map();

  // Check 2-way owned pairs
  for (let i = 0; i < owned.length; i++) {
    for (let j = i + 1; j < owned.length; j++) {
      const result = fusePair(index, owned[i], owned[j]);
      if (!result || !personaMap[result]) continue;
      if (!includeOwnedResults && ownedSet.has(result)) continue;
      const lvl = fusionLevel(personaMap[result]);
      if (lvl > maxLevel) continue;
      const costYen = estimatePersonaCost(fusionLevel(personaMap[owned[i]])) + estimatePersonaCost(fusionLevel(personaMap[owned[j]]));
      const prev = bestByResult.get(result);
      if (!prev || costYen < prev.costYen) {
        bestByResult.set(result, {
          result,
          arcana: fusionArcana(personaMap[result]),
          level: lvl,
          isSpecial: Boolean(specialData[result]),
          ingredients: [owned[i], owned[j]],
          costYen
        });
      }
    }
  }

  // Check multi-persona special fusions where every ingredient is owned
  for (const [result, combos] of Object.entries(specialData)) {
    if (!personaMap[result] || (!includeOwnedResults && ownedSet.has(result))) continue;
    const lvl = fusionLevel(personaMap[result]);
    if (lvl > maxLevel) continue;
    for (const combo of combos) {
      if (combo.length >= 2 && combo.every(n => ownedSet.has(n))) {
        const costYen = combo.reduce((sum, n) => sum + estimatePersonaCost(fusionLevel(personaMap[n])), 0);
        const prev = bestByResult.get(result);
        if (!prev || costYen < prev.costYen) {
          bestByResult.set(result, {
            result,
            arcana: fusionArcana(personaMap[result]),
            level: lvl,
            isSpecial: true,
            ingredients: combo,
            costYen
          });
        }
      }
    }
  }

  return [...bestByResult.values()]
    .sort((a, b) => b.level - a.level || a.costYen - b.costYen)
    .slice(0, limit);
}

/**
 * Builds up to a 2-step fusion tree to reach `targetName`, prioritizing owned Personas as leaves.
 */
export function buildFusionTree(index, targetName, { owned = new Set(), maxDepth = 2, maxLevel = 99 } = {}) {
  const { personaMap } = index;
  if (!personaMap[targetName]) return null;

  function solve(name, depth, visiting) {
    const data = personaMap[name];
    const level = fusionLevel(data);
    if (owned.has(name) && depth > 0) {
      return { name, level, arcana: fusionArcana(data), status: 'owned', costYen: 0, steps: [] };
    }
    if (depth >= maxDepth) {
      return { name, level, arcana: fusionArcana(data), status: 'summon', costYen: estimatePersonaCost(level), steps: [] };
    }
    const recipes = calcFusionRecipes(index, name);
    if (!recipes.length) {
      return { name, level, arcana: fusionArcana(data), status: 'base', costYen: estimatePersonaCost(level), steps: [] };
    }

    // Score direct recipes by how many ingredients are owned (then cheapest cost)
    const candidates = recipes
      .filter(r => r.every(ing => !visiting.has(ing.name) && fusionLevel(ing.data) <= maxLevel))
      .sort((a, b) => {
        const ownedA = a.filter(i => owned.has(i.name)).length;
        const ownedB = b.filter(i => owned.has(i.name)).length;
        return ownedB - ownedA || getRecipeTotalCost(a) - getRecipeTotalCost(b);
      })
      .slice(0, 6);

    let best = null;
    for (const recipe of candidates) {
      const nextVisiting = new Set(visiting);
      nextVisiting.add(name);
      const children = recipe.map(ing => solve(ing.name, depth + 1, nextVisiting));
      const totalMissing = children.reduce((s, c) => s + (c.status === 'owned' ? 0 : c.missingCount ?? 1), 0);
      const totalCost = children.reduce((s, c) => s + c.costYen, 0);
      const node = {
        name,
        level,
        arcana: fusionArcana(data),
        status: 'fuse',
        missingCount: totalMissing,
        costYen: totalCost,
        ingredients: children.map(c => ({
          name: c.name,
          level: c.level,
          status: c.status,
          ...(c.ingredients ? { via: c.ingredients.map(x => x.name) } : {})
        }))
      };
      if (!best || node.missingCount < best.missingCount || (node.missingCount === best.missingCount && node.costYen < best.costYen)) {
        best = node;
      }
    }
    return best;
  }

  return solve(targetName, 0, new Set());
}
