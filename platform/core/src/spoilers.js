import { SPOILER_BOSS_REGEX, SPOILER_LINK_REGEX } from './constants.js';
import { DayPlanner } from './planner.js';

export function isSpoilerNow(enabled, matched, spoilerDate, currentDate) {
  if (!enabled) return false;
  const today = DayPlanner.ordinal(currentDate);
  const at = DayPlanner.ordinal(spoilerDate);
  if (today === null || at === null) return matched;
  return at > today;
}

function spoilerWords(text) {
  return String(text || '').toLowerCase().replace(/['’]s\b/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

export function guideSpoilerDate(title, bosses) {
  const all = new Set(spoilerWords(title));
  const parts = String(title || '').split('(')[0].split(/[&,/]/).map(spoilerWords).filter(p => p.length);
  let best = null;
  for (const [name, date] of Object.entries(bosses || {})) {
    const words = spoilerWords(name);
    const same = words.every(w => all.has(w)) || parts.some(p => p.every(w => words.includes(w)));
    if (same && (best === null || DayPlanner.ordinal(date) > DayPlanner.ordinal(best))) best = date;
  }
  return best;
}

export function spoilerDateOf(spoilerDates, gameId, kind, name) {
  const dates = spoilerDates?.[gameId]?.[kind];
  return dates && Object.hasOwn(dates, name) ? dates[name] : null;
}

export function hidesBoss({ enabled, gameId, name, currentDate, spoilerDates }) {
  return isSpoilerNow(enabled, SPOILER_BOSS_REGEX.test(name), spoilerDateOf(spoilerDates, gameId, 'bosses', name), currentDate);
}

export function hidesBossGuide({ enabled, gameId, title, currentDate, spoilerDates }) {
  return isSpoilerNow(enabled, SPOILER_BOSS_REGEX.test(title), guideSpoilerDate(title, spoilerDates?.[gameId]?.bosses), currentDate);
}

export function hidesLink({ enabled, gameId, arcana, characterName = '', currentDate, spoilerDates }) {
  const matched = SPOILER_LINK_REGEX.test(arcana) || SPOILER_LINK_REGEX.test(characterName);
  return matched && isSpoilerNow(enabled, true, spoilerDateOf(spoilerDates, gameId, 'links', arcana), currentDate);
}
