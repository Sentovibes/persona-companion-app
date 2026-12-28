import {
  CLASSROOM_PATHS,
  DUNGEON_PATHS,
  ENEMY_PATHS,
  FUSION_CHART_PATHS,
  GAME_LABELS,
  GEM_CHART_PATHS,
  ITEM_PATHS,
  PERSONA_PATHS,
  REQUEST_PATHS,
  SKILL_PATHS,
  SL_PATHS,
  SPECIAL_FUSION_PATHS
} from './constants.js';

export const ENGINE_VERSION = '1.6.0';
export const DATASET_VERIFIED_DATE = '2026-12-14';
export const PUBLIC_DATA_BASE_URL = 'https://sentovibes.github.io/persona-companion-app/data';

export const COST_MODEL_ESTIMATE = {
  type: 'level_formula_estimate',
  formula: '27 * L^2 + 120 * L + 2000',
  exactCompendiumYen: false,
  note: 'Summon costs are estimated from Persona base level; live in-game Compendium yen varies with registered stats, skills, and discounts.'
};

function resolveSourcePaths(game, aigis, dataSources = []) {
  const variantKey = aigis && game === 'p3r' ? 'p3r_aigis' : game;
  const rels = [];
  for (const src of dataSources) {
    if (src === 'personas' && PERSONA_PATHS[variantKey]) rels.push(PERSONA_PATHS[variantKey]);
    else if (src === 'skills' && SKILL_PATHS[game]) rels.push(SKILL_PATHS[game]);
    else if (src === 'enemies' && ENEMY_PATHS[game]) rels.push(ENEMY_PATHS[game]);
    else if (src === 'items' && ITEM_PATHS[game]) rels.push(ITEM_PATHS[game]);
    else if (src === 'fusion_chart') {
      if (FUSION_CHART_PATHS[game]) rels.push(FUSION_CHART_PATHS[game]);
      if (GEM_CHART_PATHS[game]) rels.push(GEM_CHART_PATHS[game]);
    } else if (src === 'special_fusions' && SPECIAL_FUSION_PATHS[game]) rels.push(SPECIAL_FUSION_PATHS[game]);
    else if (src === 'boss_guides') rels.push('guides/boss_guides.json');
    else if (src === 'day_guides') rels.push('guides/day_guides.json');
    else if (src === 'dungeons' && DUNGEON_PATHS[game]) rels.push(DUNGEON_PATHS[game]);
    else if (src === 'endings') rels.push('guides/endings.json');
    else if (src === 'social_stats') rels.push('guides/social_stats.json');
    else if (src === 'classroom' && CLASSROOM_PATHS[game]) rels.push(CLASSROOM_PATHS[game]);
    else if (src === 'social_links' && SL_PATHS[game]) rels.push(SL_PATHS[game]);
    else if (src === 'requests' && REQUEST_PATHS[variantKey]) rels.push(REQUEST_PATHS[variantKey]);
  }
  return [...new Set(rels)].map(p => `${PUBLIC_DATA_BASE_URL}/${p.replace(/^\/+/, '')}`);
}

/**
 * Builds compact source-traceability (`meta`) and epistemic (`verification`)
 * envelopes so AI assistants never confuse heuristic bounds or level-based cost
 * estimates with exact database facts or proven global minima.
 */
export function buildTrace({
  game,
  aigis = false,
  method,
  kind = 'database_fact',
  optimality = 'not_applicable',
  bounds = null,
  includeDlc,
  usesCostEstimate = false,
  dataSources = [],
  notes = []
}) {
  const variant = aigis && game === 'p3r' ? 'p3r_aigis' : game;
  const sourceUrls = resolveSourcePaths(game, aigis, dataSources);
  const meta = {
    game,
    gameTitle: GAME_LABELS[game] || game,
    variant,
    engineVersion: ENGINE_VERSION,
    datasetVerifiedDate: DATASET_VERIFIED_DATE,
    method,
    ...(typeof includeDlc === 'boolean' ? { includeDlc } : {}),
    ...(dataSources.length ? { dataSources } : {}),
    ...(sourceUrls.length ? { sourceUrls } : {})
  };

  const verification = {
    kind,
    optimality,
    ...(bounds ? { bounds } : {}),
    ...(usesCostEstimate ? { summonCostModel: COST_MODEL_ESTIMATE } : {}),
    ...(notes.length ? { notes } : {})
  };

  return { meta, verification };
}
