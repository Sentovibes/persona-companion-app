import { GAME_LABELS } from './constants.js';

export const ENGINE_VERSION = '1.3.0';

export const COST_MODEL_ESTIMATE = {
  type: 'level_formula_estimate',
  exactCompendiumYen: false,
  note: 'Summon costs are estimated from Persona base level; live in-game Compendium yen varies with registered stats and skills.'
};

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
  const meta = {
    game,
    gameTitle: GAME_LABELS[game] || game,
    variant,
    engineVersion: ENGINE_VERSION,
    method,
    ...(typeof includeDlc === 'boolean' ? { includeDlc } : {}),
    ...(dataSources.length ? { dataSources } : {})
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
