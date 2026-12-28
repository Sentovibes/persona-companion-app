export const VALID_GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];

export const GAME_LABELS = {
  p3fes: 'Persona 3 FES',
  p3p: 'Persona 3 Portable',
  p3r: 'Persona 3 Reload',
  p4: 'Persona 4',
  p4g: 'Persona 4 Golden',
  p5: 'Persona 5',
  p5r: 'Persona 5 Royal'
};

export const IS_TRIANGULAR = { p3r: true, p5: true, p5r: true };

export const PERSONA_PATHS = {
  p3fes: 'persona3/personas.json',
  p3p: 'persona3/portable_personas.json',
  p3r: 'persona3/reload_personas.json',
  p3r_aigis: 'persona3/aigis_personas.json',
  p4: 'persona4/personas.json',
  p4g: 'persona4/golden_personas.json',
  p5: 'persona5/personas.json',
  p5r: 'persona5/royal_personas.json'
};

export const FUSION_CHART_PATHS = {
  p3fes: 'fusion-charts/p3-fusion-chart.json',
  p3p: 'fusion-charts/p3p-fusion-chart.json',
  p3r: 'fusion-charts/p3r-fusion-chart.json',
  p4: 'fusion-charts/p4-base-fusion-chart.json',
  p4g: 'fusion-charts/p4-fusion-chart.json',
  p5: 'fusion-charts/p5-base-fusion-chart.json',
  p5r: 'fusion-charts/p5-fusion-chart.json'
};

export const SPECIAL_FUSION_PATHS = {
  p3fes: 'special-fusions/p3-special.json',
  p3p: 'special-fusions/p3-special.json',
  p3r: 'special-fusions/p3r-special.json',
  p4: 'special-fusions/p4-special.json',
  p4g: 'special-fusions/p4-special.json',
  p5: 'special-fusions/p5-special.json',
  p5r: 'special-fusions/p5r-special.json'
};

export const GEM_CHART_PATHS = {
  p5: 'fusion-charts/p5-gem-chart.json',
  p5r: 'fusion-charts/p5r-gem-chart.json'
};

export const ENEMY_PATHS = {
  p3fes: 'enemies/p3fes_enemies.json',
  p3p: 'enemies/p3p_enemies.json',
  p3r: 'enemies/p3r_enemies.json',
  p4: 'enemies/p4_enemies.json',
  p4g: 'enemies/p4g_enemies.json',
  p5: 'enemies/p5_enemies.json',
  p5r: 'enemies/p5r_enemies.json'
};

export const SKILL_PATHS = {
  p3fes: 'skills/p3fes_skills.json',
  p3p: 'skills/p3p_skills.json',
  p3r: 'skills/p3r_skills.json',
  p4: 'skills/p4_skills.json',
  p4g: 'skills/p4g_skills.json',
  p5: 'skills/p5_skills.json',
  p5r: 'skills/p5r_skills.json'
};

export const ITEM_PATHS = {
  p3fes: 'items/p3fes_items.json',
  p3p: 'items/p3p_items.json',
  p3r: 'items/p3r_items.json',
  p3r_aigis: 'items/p3r_aigis_items.json',
  p4: 'items/p4_items.json',
  p4g: 'items/p4g_items.json',
  p5: 'items/p5_items.json',
  p5r: 'items/p5r_items.json'
};

export const CLASSROOM_PATHS = {
  p3fes: 'classroom/p3fes_p3p_classroom_answers.json',
  p3p: 'classroom/p3fes_p3p_classroom_answers.json',
  p3r: 'classroom/p3_classroom_answers.json',
  p4: 'classroom/p4_vanilla_classroom_answers.json',
  p4g: 'classroom/p4_classroom_answers.json',
  p5: 'classroom/p5_vanilla_classroom_answers.json',
  p5r: 'classroom/p5_classroom_answers.json'
};

export const SL_PATHS = {
  p3fes: 'social-links/p3fes_social_links.json',
  p3p: 'social-links/p3p_male_social_links.json',
  p3p_femc: 'social-links/p3p_femc_social_links.json',
  p3r: 'social-links/p3r_social_links.json',
  p4: 'social-links/p4+p4g_social_links.json',
  p4g: 'social-links/p4+p4g_social_links.json',
  p5: 'social-links/p5+p5r_social_links.json',
  p5r: 'social-links/p5+p5r_social_links.json'
};

export const DUNGEON_PATHS = {
  p3fes: 'dungeons/p3fes.json',
  p3p: 'dungeons/p3p.json',
  p3r: 'dungeons/p3r.json',
  p4: 'dungeons/p4.json',
  p4g: 'dungeons/p4g.json',
  p5: 'dungeons/p5.json',
  p5r: 'dungeons/p5r.json'
};

export const REQUEST_PATHS = {
  p3fes: 'requests/p3fes_requests.json',
  p3p: 'requests/p3p_requests.json',
  p3r: 'requests/p3r_requests.json',
  p3r_aigis: 'requests/aigis_requests.json',
  p4: 'requests/p4_requests.json',
  p4g: 'requests/p4g_requests.json',
  p5: 'requests/p5r_requests.json',
  p5r: 'requests/p5r_requests.json'
};

export const ELEMENTS = {
  p3: ['Slash', 'Strike', 'Pierce', 'Fire', 'Ice', 'Elec', 'Wind', 'Light', 'Dark', 'Almighty'],
  p4: ['Phys', 'Fire', 'Ice', 'Elec', 'Wind', 'Light', 'Dark', 'Almighty'],
  p5: ['Phys', 'Gun', 'Fire', 'Ice', 'Elec', 'Wind', 'Psy', 'Nuke', 'Bless', 'Curse']
};

export const RESIST_LABELS = {
  w: 'Wk',
  s: 'Rs',
  n: 'Nu',
  r: 'Rp',
  d: 'Dr',
  '-': '-'
};

export const SPOILER_BOSS_REGEX = /adachi|sagiri|marie|kusumi|izanami|akechi|shido|yaldabaoth|maruki|azathoth|kadmon|lavenza|nyx|erebus|ryoji/i;
export const SPOILER_LINK_REGEX = /aeon|jester|hunger|councillor|faith|judgment|judgement|akechi|maruki|adachi|kasumi|sumire|nyx|pharos|ryoji/i;

export function normalizeGameId(raw) {
  const s = String(raw || '').trim().toLowerCase();
  const aliases = {
    'persona 3 fes': 'p3fes', 'persona3fes': 'p3fes', fes: 'p3fes',
    'persona 3 portable': 'p3p', 'persona3portable': 'p3p', portable: 'p3p',
    'persona 3 reload': 'p3r', 'persona3reload': 'p3r', reload: 'p3r',
    'persona 4': 'p4', 'persona4': 'p4',
    'persona 4 golden': 'p4g', 'persona4golden': 'p4g', golden: 'p4g',
    'persona 5': 'p5', 'persona5': 'p5',
    'persona 5 royal': 'p5r', 'persona5royal': 'p5r', royal: 'p5r'
  };
  const id = aliases[s] || s;
  return VALID_GAMES.includes(id) ? id : null;
}

export function seriesOf(gameId) {
  if (!gameId) return null;
  if (gameId.startsWith('p3')) return 'p3';
  if (gameId.startsWith('p4')) return 'p4';
  if (gameId.startsWith('p5')) return 'p5';
  return null;
}

/**
 * An error whose message is written for the caller, with the HTTP status to answer with.
 * Errors thrown without a status are bugs or outages: the servers log them and answer with a generic message.
 */
export function clientError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Enemy files use a different code set from Persona files: r = Resist, p = Repel
// (Persona files: s = Resist, r = Repel).
export const ENEMY_RESIST_LABELS = { w: 'Wk', s: 'Rs', r: 'Rs', n: 'Nu', p: 'Rp', d: 'Dr', '-': '-' };

export function decodeEnemyResists(gameId, resistsStr) {
  const elems = ELEMENTS[seriesOf(gameId)] || [];
  const raw = String(resistsStr || '');
  const out = {};
  for (let i = 0; i < elems.length && i < raw.length; i++) {
    const label = ENEMY_RESIST_LABELS[raw[i].toLowerCase()] || '-';
    if (label !== '-') out[elems[i]] = label;
  }
  return out;
}

export function decodeResists(gameId, resistsStr) {
  const series = seriesOf(gameId);
  const elems = ELEMENTS[series] || [];
  const raw = String(resistsStr || '');
  const out = {};
  for (let i = 0; i < elems.length && i < raw.length; i++) {
    const code = raw[i].toLowerCase();
    const label = RESIST_LABELS[code] || '-';
    if (label !== '-') out[elems[i]] = label;
  }
  return out;
}
