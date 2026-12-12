import { VALID_GAMES } from './constants.js';
import { DayPlanner } from './planner.js';

const MAX_SLOTS = 5;
const MAX_NAME = 30;
const MAIN = 'main';
const MAIN_NAME = 'Playthrough 1';
const SLOT_ID = /^[a-z0-9]{1,24}$/;
const SERIES_PREFIX = /^p[345]_(?=(?:p3fes|p3p|p3r|p4g|p4|p5r|p5)_)/;
const LISTS = ['ownedPersonas', 'requestKeys', 'pinnedSocialLinks', 'maxedSocialLinks', 'completedDayTasks'];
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

export function isValidLinkKey(key) {
  const g = gameOfKey(key);
  if (!g) return false;
  const arcana = String(key).slice(g.length + 1).split('(')[0].trim().toLowerCase();
  return VALID_LINK_ARCANAS.has(arcana);
}

const gameOfPersona = key => gameOfKey(String(key || '').replace(SERIES_PREFIX, ''));
const OWNER = {
  ownedPersonas: gameOfPersona,
  requestKeys: gameOfKey,
  pinnedSocialLinks: gameOfKey,
  maxedSocialLinks: gameOfKey,
  completedDayTasks: gameOfKey
};

export function emptyProgress() {
  return {
    ownedPersonas: [],
    requestKeys: [],
    pinnedSocialLinks: [],
    maxedSocialLinks: [],
    socialLinkRanks: {},
    completedDayTasks: [],
    currentDay: null
  };
}

export function cleanProgress(raw, game) {
  const src = obj(raw);
  const out = emptyProgress();
  for (const f of LISTS) {
    const isLinkList = f === 'pinnedSocialLinks' || f === 'maxedSocialLinks';
    const rawList = arr(src[f]).filter(v => isPlainText(v) && OWNER[f](v) === game && (!isLinkList || isValidLinkKey(v)));
    out[f] = uniq(f === 'ownedPersonas' ? rawList.map(v => v.replace(SERIES_PREFIX, '')) : rawList);
  }
  for (const [key, v] of Object.entries(obj(src.socialLinkRanks))) {
    if (isPlainText(key) && gameOfKey(key) === game && isValidLinkKey(key) && Number.isInteger(v) && v >= 1 && v <= 10) {
      out.socialLinkRanks[key] = v;
    }
  }
  out.completedDayTasks = uniq(out.completedDayTasks.map(DayPlanner.migrateDayKey));
  out.currentDay = typeof src.currentDay === 'string' ? DayPlanner.normalize(src.currentDay) : null;
  return out;
}

/** Monotonic merge: never lowers link ranks, never un-maxes links, never drops owned personas or completed days. */
export function mergeProgress(a, b) {
  const out = emptyProgress();
  for (const f of LISTS) out[f] = uniq([...arr(a?.[f]), ...arr(b?.[f])]);
  for (const p of [a, b]) {
    for (const [k, v] of Object.entries(obj(p?.socialLinkRanks))) {
      if (Number.isInteger(v) && v >= 1 && v <= 10) {
        out.socialLinkRanks[k] = Math.max(v, out.socialLinkRanks[k] || 0);
      }
    }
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
    currentDays: {},
    socialLinkRanks: {},
    playthroughs: {},
    preferences: {
      no_spoilers_mode: 'true',
      p3p_protagonist: 'MALE',
      show_dlc: 'true',
      show_episode_aigis: 'false'
    }
  };
}

export function extractGameProgress(payload, gameId) {
  const p = obj(payload);
  const requestKeys = arr(p.completedRequests)
    .filter(r => r && r.gameId === gameId && r.isCompleted !== false)
    .map(r => `${gameId}_${r.episodeAigis ? 'aigis_' : ''}${r.name}`);
  const raw = {
    ownedPersonas: arr(p.ownedPersonas),
    requestKeys,
    pinnedSocialLinks: arr(p.pinnedSocialLinks),
    maxedSocialLinks: arr(p.maxedSocialLinks),
    socialLinkRanks: obj(p.socialLinkRanks),
    completedDayTasks: arr(p.completedDayTasks),
    currentDay: p.currentDays?.[gameId] || null
  };
  return cleanProgress(raw, gameId);
}

/** Monotonic merge of two full BackupPayloads (Android / Web / Cloud Vault compatible). */
export function mergeBackups(base, incoming) {
  const a = { ...emptyBackupPayload(), ...obj(base) };
  const b = { ...emptyBackupPayload(), ...obj(incoming) };
  const out = emptyBackupPayload();
  out.exportTimestamp = Math.max(Number(a.exportTimestamp) || 0, Number(b.exportTimestamp) || 0, Date.now());
  out.favoritePersonas = uniq([...arr(a.favoritePersonas), ...arr(b.favoritePersonas)].filter(v => isPlainText(v)));
  out.favoriteEnemies = uniq([...arr(a.favoriteEnemies), ...arr(b.favoriteEnemies)].filter(v => isPlainText(v)));
  out.recentPersonas = arr(b.recentPersonas).length ? arr(b.recentPersonas) : arr(a.recentPersonas);
  out.recentEnemies = arr(b.recentEnemies).length ? arr(b.recentEnemies) : arr(a.recentEnemies);

  // Merge completedRequests monotonically
  const reqMap = new Map();
  for (const r of [...arr(a.completedRequests), ...arr(b.completedRequests)]) {
    if (!r || !VALID_GAMES.includes(r.gameId) || !isPlainText(r.name)) continue;
    const key = `${r.gameId}|${r.episodeAigis ? 1 : 0}|${r.name}`;
    const prev = reqMap.get(key);
    reqMap.set(key, {
      gameId: r.gameId,
      name: r.name,
      isCompleted: Boolean(prev?.isCompleted || r.isCompleted !== false),
      episodeAigis: Boolean(r.episodeAigis)
    });
  }
  out.completedRequests = [...reqMap.values()];

  out.ownedPersonas = uniq([...arr(a.ownedPersonas), ...arr(b.ownedPersonas)]
    .filter(v => isPlainText(v) && gameOfPersona(v))
    .map(v => v.replace(SERIES_PREFIX, '')));
  out.completedDayTasks = uniq([...arr(a.completedDayTasks), ...arr(b.completedDayTasks)]
    .filter(v => isPlainText(v))
    .map(DayPlanner.migrateDayKey)
    .filter(v => gameOfKey(v)));

  const ranks = {};
  for (const src of [obj(a.socialLinkRanks), obj(b.socialLinkRanks)]) {
    for (const [k, v] of Object.entries(src)) {
      if (isPlainText(k) && isValidLinkKey(k) && Number.isInteger(v) && v >= 1 && v <= 10) {
        ranks[k] = Math.max(v, ranks[k] || 0);
      }
    }
  }
  out.socialLinkRanks = ranks;

  const topRanks = Object.keys(ranks).filter(k => ranks[k] === 10);
  out.maxedSocialLinks = uniq([...arr(a.maxedSocialLinks), ...arr(b.maxedSocialLinks), ...topRanks].filter(v => isPlainText(v) && isValidLinkKey(v)));
  out.pinnedSocialLinks = uniq([...arr(a.pinnedSocialLinks), ...arr(b.pinnedSocialLinks)]
    .filter(v => isPlainText(v) && isValidLinkKey(v) && !out.maxedSocialLinks.includes(v)));

  const currentDays = {};
  for (const g of VALID_GAMES) {
    const da = DayPlanner.normalize(obj(a.currentDays)[g]);
    const db = DayPlanner.normalize(obj(b.currentDays)[g]);
    const oa = DayPlanner.ordinal(da) ?? -1;
    const ob = DayPlanner.ordinal(db) ?? -1;
    const chosen = ob > oa ? db : (da || db);
    if (chosen) currentDays[g] = chosen;
  }
  out.currentDays = currentDays;

  // Merge playthrough slots per game and keep the active slot synced with top-level state
  const hasProgress = p => Boolean(
    p && (
      p.currentDay
      || Object.keys(p.socialLinkRanks || {}).length
      || LISTS.some(f => Array.isArray(p[f]) && p[f].length > 0)
    )
  );
  out.playthroughs = {};
  for (const g of VALID_GAMES) {
    const recA = obj(a.playthroughs)[g];
    const recB = obj(b.playthroughs)[g];
    const topProg = extractGameProgress(out, g);
    const hasTop = hasProgress(topProg);
    if (!recA && !recB && !hasTop) continue;
    const slots = [];
    const byId = new Map();
    for (const s of [...arr(recA?.slots), ...arr(recB?.slots)]) {
      if (!s || !SLOT_ID.test(s.id || '')) continue;
      const existing = byId.get(s.id);
      if (!existing && slots.length < MAX_SLOTS) {
        const clean = { id: s.id, name: String(s.name || MAIN_NAME).slice(0, MAX_NAME) };
        if (s.progress) clean.progress = cleanProgress(s.progress, g);
        slots.push(clean);
        byId.set(s.id, clean);
      } else if (existing && s.progress) {
        existing.progress = existing.progress ? mergeProgress(existing.progress, cleanProgress(s.progress, g)) : cleanProgress(s.progress, g);
      }
    }
    if (!slots.length && hasTop) {
      const mainSlot = { id: MAIN, name: MAIN_NAME, progress: topProg };
      slots.push(mainSlot);
      byId.set(MAIN, mainSlot);
    }
    if (slots.length) {
      const active = recB?.active && byId.has(recB.active) ? recB.active : (recA?.active && byId.has(recA.active) ? recA.active : slots[0].id);
      if (hasTop) {
        const activeSlot = byId.get(active) || slots[0];
        activeSlot.progress = activeSlot.progress ? mergeProgress(activeSlot.progress, topProg) : topProg;
      }
      out.playthroughs[g] = { active, slots };
    }
  }

  out.preferences = { ...obj(a.preferences), ...obj(b.preferences) };
  return out;
}

export const Playthroughs = {
  MAX_SLOTS,
  MAIN,
  MAIN_NAME,
  emptyProgress,
  cleanProgress,
  mergeProgress,
  emptyBackupPayload,
  extractGameProgress,
  mergeBackups
};
