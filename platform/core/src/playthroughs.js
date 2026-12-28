import { VALID_GAMES, seriesOf } from './constants.js';
import { DayPlanner } from './planner.js';

const MAX_SLOTS = 5;
const MAX_NAME = 30;
const MAIN = 'main';
const MAIN_NAME = 'Playthrough 1';
const SLOT_ID = /^[a-z0-9]{1,24}$/;
const SERIES_PREFIX = /^p[345]_(?=(?:p3fes|p3p|p3r|p4g|p4|p5r|p5)_)/;
const MAX_RUN = 9999;
const MAX_BUILDS = 400;
// Both apps keep the 50 newest recently viewed entries
const MAX_RECENTS = 50;
// All seven games together have about 1,600 Personas and 2,100 enemies to favourite
const MAX_FAVORITES = 3000;
const BUILD_ROLES = ['damage', 'healer', 'support', 'balanced'];
const LISTS = ['ownedPersonas', 'completedQuests', 'pinnedSocialLinks', 'maxedSocialLinks', 'completedDayTasks', 'dungeonSteps'];
const VALID_LINK_ARCANAS = new Set([
  'fool', 'magician', 'priestess', 'empress', 'emperor', 'hierophant', 'lovers',
  'chariot', 'justice', 'hermit', 'fortune', 'strength', 'hanged', 'hanged man',
  'hanged-man', 'death', 'temperance', 'devil', 'tower', 'star', 'moon', 'sun',
  'judgement', 'judgment', 'aeon', 'world', 'universe', 'jester', 'hunger',
  'faith', 'councillor', 'counselor'
]);

const uniq = list => [...new Set(list)];
const arr = v => (Array.isArray(v) ? v : []);
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const isPlainText = (v, max = 160) => typeof v === 'string' && v.length > 0 && v.length <= max && !/[<>\r\n]/.test(v);

export function gameOfKey(key) {
  const m = /^(p3fes|p3p|p3r|p4g|p4|p5r|p5)[_|]/.exec(String(key || ''));
  return m ? m[1] : null;
}

/** P3P keeps the two routes apart: p3p_male_Magician and p3p_femc_Magician. Other games use p5r_Magician. */
const P3P_ROUTE = /^p3p_(male|femc)_/;

export function linkKey(gameId, arcana, femc = false) {
  return gameId === 'p3p' ? `p3p_${femc ? 'femc' : 'male'}_${arcana}` : `${gameId}_${arcana}`;
}

export function isValidLinkKey(key) {
  const g = gameOfKey(key);
  if (!g) return false;
  const arcana = String(key).replace(P3P_ROUTE, 'p3p_').slice(g.length + 1).split('(')[0].trim().toLowerCase();
  return VALID_LINK_ARCANAS.has(arcana);
}

/** Older vaults saved P3P links without a route. They belong to the protagonist the vault is set to. */
const routed = (key, femc) => (key.startsWith('p3p_') && !P3P_ROUTE.test(key) ? linkKey('p3p', key.slice(4), femc) : key);
const isFemc = payload => cleanPreferences(obj(payload).preferences).p3p_protagonist === 'FEMC';

const gameOfPersona = key => gameOfKey(String(key || '').replace(SERIES_PREFIX, ''));
const OWNER = {
  ownedPersonas: gameOfPersona,
  completedQuests: gameOfKey,
  pinnedSocialLinks: gameOfKey,
  maxedSocialLinks: gameOfKey,
  completedDayTasks: gameOfKey,
  dungeonSteps: gameOfKey
};

/**
 * Request names once carried wiki leftovers ("04.0Emperor", "Name*", "sic"). Older progress can still hold them.
 * Same rule as legacyRequestName in docs/app.js and RequestDao.kt.
 */
const plainRequestName = name => String(name || '')
  .replace(/\b\d{2}\.0(?=[A-Z])/g, '')
  .replace(/(?:^|[\s\u00a0]+)\[?sic\]?(?=\s|$|[.,;)])/gi, '')
  .replace(/\u00a0/g, ' ')
  .replace(/\s*\*+$/g, '')
  .trim();

/** How SyncTicks in docs/playthroughs.js and SyncTicks.kt name one entry of a list. */
const TICK_NAME = {
  ownedPersonas: k => k.replace(SERIES_PREFIX, ''),
  completedRequests: r => (r.episodeAigis ? 'aigis:' : '') + plainRequestName(r.name),
  completedDayTasks: k => DayPlanner.migrateDayKey(k)
};

export const STATS = {
  p3: ['Academics', 'Charm', 'Courage'],
  p4: ['Knowledge', 'Courage', 'Diligence', 'Understanding', 'Expression'],
  p5: ['Knowledge', 'Guts', 'Proficiency', 'Kindness', 'Charm']
};
/** "p5r_Charm": 3. Everyone starts at level 1, so only higher levels are kept. */
const isSocialStat = (key, v, game) => Number.isInteger(v) && v >= 2 && v <= (game.startsWith('p3') ? 6 : 5)
  && gameOfKey(key) === game && STATS[seriesOf(game)].includes(key.slice(game.length + 1));

const requestId = r => `${r.episodeAigis ? 1 : 0}|${r.name}`;
const uniqRequests = list => [...new Map(list.map(r => [requestId(r), r])).values()];

export function emptyProgress() {
  return {
    ownedPersonas: [],
    completedRequests: [],
    completedQuests: [],
    pinnedSocialLinks: [],
    maxedSocialLinks: [],
    socialLinkRanks: {},
    socialStats: {},
    completedDayTasks: [],
    dungeonSteps: [],
    currentDay: null
  };
}

/** Keeps only plain values that belong to this game, in the slot format the Android and web apps read. */
export function cleanProgress(raw, game, { femc = false } = {}) {
  const src = obj(raw);
  const out = emptyProgress();
  for (const f of LISTS) {
    const isLinkList = f === 'pinnedSocialLinks' || f === 'maxedSocialLinks';
    let list = arr(src[f]).filter(v => isPlainText(v) && OWNER[f](v) === game);
    if (isLinkList) list = list.filter(isValidLinkKey).map(k => routed(k, femc));
    if (f === 'ownedPersonas') list = list.map(v => v.replace(SERIES_PREFIX, ''));
    out[f] = uniq(list);
  }
  // Older vaults stored request ticks in slots as p3r_Name and p3r_aigis_Name
  const legacy = arr(src.requestKeys)
    .filter(k => isPlainText(k) && gameOfKey(k) === game)
    .map(k => k.slice(game.length + 1))
    .map(k => (k.startsWith('aigis_') ? { name: k.slice(6), episodeAigis: true } : { name: k }));
  out.completedRequests = uniqRequests([...legacy, ...arr(src.completedRequests)]
    .filter(r => r && isPlainText(r.name) && r.isCompleted !== false && (!r.gameId || r.gameId === game))
    .map(r => ({ gameId: game, name: r.name, isCompleted: true, episodeAigis: Boolean(r.episodeAigis) })));
  for (const [rawKey, v] of Object.entries(obj(src.socialLinkRanks))) {
    if (isPlainText(rawKey) && gameOfKey(rawKey) === game && isValidLinkKey(rawKey) && Number.isInteger(v) && v >= 1 && v <= 10) {
      const key = routed(rawKey, femc);
      out.socialLinkRanks[key] = Math.max(v, out.socialLinkRanks[key] || 0);
    }
  }
  for (const [key, v] of Object.entries(obj(src.socialStats))) {
    if (isSocialStat(key, v, game)) out.socialStats[key] = v;
  }
  out.completedDayTasks = uniq(out.completedDayTasks.map(DayPlanner.migrateDayKey));
  out.currentDay = typeof src.currentDay === 'string' ? DayPlanner.normalize(src.currentDay) : null;
  return out;
}

const hasProgress = p => Boolean(p.currentDay || Object.keys(p.socialLinkRanks).length || Object.keys(p.socialStats).length || p.completedRequests.length
  || LISTS.some(f => p[f].length));

/** Monotonic merge: never lowers link ranks, never un-maxes links, never drops owned personas or completed days. */
export function mergeProgress(a, b) {
  const out = emptyProgress();
  for (const f of LISTS) out[f] = uniq([...arr(a?.[f]), ...arr(b?.[f])]);
  out.completedRequests = uniqRequests([...arr(a?.completedRequests), ...arr(b?.completedRequests)]);
  for (const p of [a, b]) {
    for (const [k, v] of Object.entries(obj(p?.socialLinkRanks))) {
      if (Number.isInteger(v) && v >= 1 && v <= 10) {
        out.socialLinkRanks[k] = Math.max(v, out.socialLinkRanks[k] || 0);
      }
    }
  }
  for (const p of [a, b]) {
    for (const [k, v] of Object.entries(obj(p?.socialStats))) out.socialStats[k] = Math.max(v, out.socialStats[k] || 0);
  }
  const topRanks = Object.keys(out.socialLinkRanks).filter(k => out.socialLinkRanks[k] === 10);
  out.maxedSocialLinks = uniq([...out.maxedSocialLinks, ...topRanks]);
  out.pinnedSocialLinks = out.pinnedSocialLinks.filter(k => !out.maxedSocialLinks.includes(k));
  const at = d => DayPlanner.ordinal(d) ?? -1;
  out.currentDay = at(b?.currentDay) > at(a?.currentDay) ? b.currentDay : (a?.currentDay || b?.currentDay || null);
  return out;
}

/** Empty BackupPayload 100% compatible with Android UserDataBackupManager.kt and Web PWA docs/playthroughs.js */
export function emptyBackupPayload() {
  return {
    schemaVersion: 1,
    appVersion: '9.0.0',
    versionCode: 91,
    exportTimestamp: Date.now(),
    favoritePersonas: [],
    favoriteEnemies: [],
    recentPersonas: [],
    recentEnemies: [],
    completedRequests: [],
    pinnedSocialLinks: [],
    maxedSocialLinks: [],
    ownedPersonas: [],
    completedDayTasks: [],
    dungeonSteps: [],
    currentDays: {},
    socialLinkRanks: {},
    socialStats: {},
    playthroughs: {},
    personaBuilds: {},
    plannerLevels: {},
    // Empty until a player sets one. The tools fill in defaults when they read, so a vault never
    // hands a device settings its player did not choose.
    preferences: {}
  };
}

/** One game's part of the top-level fields, which always describe the active playthrough. */
export function extractGameProgress(payload, gameId) {
  const p = obj(payload);
  return cleanProgress({
    ...p,
    completedRequests: arr(p.completedRequests).filter(r => r && r.gameId === gameId),
    completedQuests: [],
    requestKeys: [],
    currentDay: obj(p.currentDays)[gameId]
  }, gameId, { femc: isFemc(p) });
}

/** How many times a slot was restarted (New Game+) or put back. A copy from an earlier run is out of date. */
const cleanRun = v => (Number.isInteger(v) && v > 0 ? Math.min(v, MAX_RUN) : 0);

/**
 * One side's slots, with its top-level progress folded into its own active slot.
 * `loose` is progress from a side that has no slots, such as an AI assistant's patch.
 */
function readSide(payload, game) {
  const top = extractGameProgress(payload, game);
  const raw = obj(obj(obj(payload).playthroughs)[game]);
  const slots = [];
  for (const s of arr(raw.slots)) {
    if (!s || !SLOT_ID.test(s.id || '') || slots.length >= MAX_SLOTS || slots.some(x => x.id === s.id)) continue;
    const femc = isFemc(payload);
    const run = cleanRun(s.run);
    slots.push({
      id: s.id,
      name: String(s.name || MAIN_NAME).slice(0, MAX_NAME),
      ...(run ? { run } : {}),
      progress: cleanProgress(s.progress, game, { femc }),
      ...(s.undo ? { undo: cleanProgress(s.undo, game, { femc }) } : {})
    });
  }
  if (!slots.length) return { slots, active: null, loose: hasProgress(top) ? top : null };
  const active = slots.find(s => s.id === raw.active) || slots[0];
  active.progress = mergeProgress(active.progress, top);
  return { slots, active: active.id, loose: null };
}

/**
 * Takes out what a device says was un-ticked, lowered or moved back since its last sync:
 * { "p5r/main/0/ownedPersonas": { "Arsene": "1" }, "p5r/main/0/socialLinkRanks": { "p5r_Fool": "7" } }.
 * The number after the slot is its run, so an old run never touches a New Game+. A rank or date that another
 * device changed in the meantime no longer has the value named here, and stays.
 */
function retract(slots, game, removed) {
  for (const slot of slots) {
    const scope = `${game}/${slot.id}/${slot.run || 0}`;
    const gone = (field, name, value) => {
      const group = obj(obj(removed)[`${scope}/${field}`]);
      return Object.hasOwn(group, name) && String(group[name]) === String(value);
    };
    const p = slot.progress;
    for (const f of [...LISTS, 'completedRequests']) {
      p[f] = p[f].filter(v => !gone(f, TICK_NAME[f] ? TICK_NAME[f](v) : v, '1'));
    }
    for (const f of ['socialLinkRanks', 'socialStats']) {
      for (const [k, v] of Object.entries(p[f])) if (gone(f, k, v)) delete p[f][k];
    }
    if (p.currentDay && gone('currentDay', '', p.currentDay)) p.currentDay = null;
  }
}

/** The same playthrough from two sides. A restarted run replaces the old one instead of being filled back in. */
export function mergeSlot(a, b) {
  const runA = a.run || 0, runB = b.run || 0;
  if (runA === runB) {
    const undo = a.undo && b.undo ? mergeProgress(a.undo, b.undo) : a.undo || b.undo;
    return { ...a, progress: mergeProgress(a.progress, b.progress), ...(undo ? { undo } : {}) };
  }
  const [newer, older] = runA > runB ? [a, b] : [b, a];
  // The older copy is the run that undo goes back to, so nothing it had is lost
  const undo = newer.undo && (newer.run - (older.run || 0) === 1) ? mergeProgress(newer.undo, older.progress) : newer.undo;
  return { ...newer, name: a.name, ...(undo ? { undo } : {}) };
}

function mergeGame(base, incoming, game) {
  const a = readSide(base, game), b = readSide(incoming, game);
  retract(a.slots, game, obj(incoming).removed);
  const slots = [...a.slots];
  for (const s of b.slots) {
    const at = slots.findIndex(x => x.id === s.id);
    if (at >= 0) slots[at] = mergeSlot(slots[at], s);
    else if (slots.length < MAX_SLOTS) slots.push(s);
  }
  const loose = a.loose && b.loose ? mergeProgress(a.loose, b.loose) : a.loose || b.loose;
  if (!slots.length) {
    return loose ? { active: MAIN, slots: [{ id: MAIN, name: MAIN_NAME, progress: loose }] } : null;
  }
  const active = [b.active, a.active].find(id => id && slots.some(s => s.id === id)) || slots[0].id;
  if (loose) {
    const at = slots.findIndex(s => s.id === active);
    slots[at] = { ...slots[at], progress: mergeProgress(slots[at].progress, loose) };
  }
  return { active, slots };
}

function mergeBuilds(a, b) {
  const out = {};
  for (const [key, v] of Object.entries({ ...obj(a), ...obj(b) }).slice(-MAX_BUILDS)) {
    if (!/^(p3fes|p3p|p3r|p4g|p4|p5r|p5)\//.test(key) || !isPlainText(key) || !BUILD_ROLES.includes(obj(v).role)) continue;
    out[key] = { role: v.role, ...(Array.isArray(v.skills) ? { skills: uniq(v.skills.filter(s => isPlainText(s))).slice(0, 8) } : {}) };
  }
  return out;
}

const PREF_SWITCHES = { no_spoilers_mode: 'noSpoilersMode', show_dlc: 'showDlc', show_episode_aigis: 'showEpisodeAigis' };

/**
 * The settings the Android and web apps back up, in the spelling they restore: 'true'/'false' switches,
 * the P3P protagonist, and a default game per series. Older backups spelled the keys in camelCase.
 * Anything else is dropped.
 */
export function cleanPreferences(raw) {
  const src = obj(raw), out = {};
  const read = (key, legacy) => (src[key] !== undefined ? src[key] : src[legacy]);
  const route = String(read('p3p_protagonist', 'p3pProtagonist') ?? '').toUpperCase();
  if (route === 'MALE' || route === 'FEMC') out.p3p_protagonist = route;
  for (const [key, legacy] of Object.entries(PREF_SWITCHES)) {
    const v = read(key, legacy);
    const text = typeof v === 'boolean' ? String(v) : typeof v === 'string' ? v.trim().toLowerCase() : '';
    if (text === 'true' || text === 'false') out[key] = text;
  }
  for (const series of ['p3', 'p4', 'p5']) {
    const v = read(`default_game_${series}`, `defaultGame_${series}`);
    if (v === 'none' || (VALID_GAMES.includes(v) && seriesOf(v) === series)) out[`default_game_${series}`] = v;
  }
  return out;
}

/** Recently viewed entries: a known game, a plain name and the time it was opened, newest 50. */
function cleanRecents(list) {
  const out = [];
  for (const it of arr(list)) {
    const item = obj(it);
    const game = VALID_GAMES.includes(item.gameId) || item.gameId === 'p3r_aigis' ? item.gameId : null;
    const at = typeof item.timestamp === 'number' || (typeof item.timestamp === 'string' && item.timestamp.trim())
      ? Math.floor(Number(item.timestamp)) : NaN;
    if (!game || !isPlainText(item.name) || !Number.isSafeInteger(at) || at <= 0) continue;
    out.push({ seriesId: seriesOf(game), gameId: game, name: item.name, timestamp: at });
    if (out.length >= MAX_RECENTS) break;
  }
  return out;
}

function mergeFavorites(a, b, removed) {
  const kept = arr(a).filter(v => isPlainText(v) && !Object.hasOwn(obj(removed), v.replace(SERIES_PREFIX, '')));
  return uniq([...kept, ...arr(b).filter(v => isPlainText(v))]).slice(0, MAX_FAVORITES);
}

/**
 * Playthrough slots of an incoming backup that the merged vault does not hold, because a game keeps
 * at most MAX_SLOTS of them.
 */
export function skippedSlots(merged, incoming) {
  const out = [];
  for (const game of VALID_GAMES) {
    const kept = new Set(arr(obj(obj(obj(merged).playthroughs)[game]).slots).map(s => s.id));
    const seen = new Set();
    for (const s of arr(obj(obj(obj(incoming).playthroughs)[game]).slots)) {
      if (!s || !SLOT_ID.test(s.id || '') || kept.has(s.id) || seen.has(s.id)) continue;
      seen.add(s.id);
      out.push({ game, id: s.id, name: String(s.name || MAIN_NAME).slice(0, MAX_NAME) });
    }
  }
  return out;
}

function mergeLevels(a, b) {
  return Object.fromEntries(Object.entries({ ...obj(a), ...obj(b) })
    .filter(([k, v]) => (VALID_GAMES.includes(k) || k === 'p3r_aigis') && Number.isInteger(v) && v >= 1 && v <= 99));
}

/**
 * Merge of two full BackupPayloads (Android / Web / Cloud Vault compatible).
 * Playthroughs are matched by slot id, and within a slot nothing is lowered or removed, except what the incoming
 * backup lists in `removed` (see retract).
 * The top-level fields are then rebuilt from each game's active slot, so one run never leaks into another.
 */
export function mergeBackups(base, incoming) {
  const a = obj(base), b = obj(incoming);
  const out = emptyBackupPayload();
  out.exportTimestamp = Math.max(Number(a.exportTimestamp) || 0, Number(b.exportTimestamp) || 0, Date.now());
  out.favoritePersonas = mergeFavorites(a.favoritePersonas, b.favoritePersonas, obj(b.removed).favoritePersonas);
  out.favoriteEnemies = mergeFavorites(a.favoriteEnemies, b.favoriteEnemies, obj(b.removed).favoriteEnemies);
  // The incoming list replaces the stored one, unless it has nothing usable
  for (const f of ['recentPersonas', 'recentEnemies']) {
    const incomingRecents = cleanRecents(b[f]);
    out[f] = incomingRecents.length ? incomingRecents : cleanRecents(a[f]);
  }
  out.personaBuilds = mergeBuilds(a.personaBuilds, b.personaBuilds);
  out.plannerLevels = mergeLevels(a.plannerLevels, b.plannerLevels);
  // Only what a side really says. Defaults filled in for a side that says nothing would undo the player's choices.
  out.preferences = { ...cleanPreferences(a.preferences), ...cleanPreferences(b.preferences) };

  for (const g of VALID_GAMES) {
    const record = mergeGame(a, b, g);
    if (!record) continue;
    out.playthroughs[g] = record;
    const now = record.slots.find(s => s.id === record.active).progress;
    for (const f of ['ownedPersonas', 'pinnedSocialLinks', 'maxedSocialLinks', 'completedDayTasks', 'dungeonSteps', 'completedRequests']) {
      out[f].push(...now[f]);
    }
    Object.assign(out.socialLinkRanks, now.socialLinkRanks);
    Object.assign(out.socialStats, now.socialStats);
    if (now.currentDay) out.currentDays[g] = now.currentDay;
  }
  return out;
}

export const Playthroughs = {
  MAX_SLOTS,
  MAIN,
  MAIN_NAME,
  emptyProgress,
  cleanProgress,
  mergeProgress,
  mergeSlot,
  emptyBackupPayload,
  extractGameProgress,
  mergeBackups,
  cleanPreferences,
  skippedSlots
};
