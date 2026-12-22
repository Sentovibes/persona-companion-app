import { SPOILER_BOSS_REGEX, SPOILER_LINK_REGEX } from './constants.js';
import { DayPlanner } from './planner.js';

const EXTRA_SPOILER_LINK_DATES = {
  p3fes: { Aeon: '1/8' },
  p3p: { Aeon: '1/8' },
  p3r: { Aeon: '1/8' },
  p4g: { Aeon: '4/18', Hunger: '11/1' }
};

const EXTRA_SPOILER_BOSS_DATES = {
  p3fes: {
    '???': '3/31',
    'Akihiko Sanada': '3/31',
    'Ken Amada': '3/31',
    'Junpei Iori': '3/31',
    Koromaru: '3/31',
    'Yukari Takeba': '3/31',
    'Mitsuru Kirijo': '3/31'
  },
  p3r: {
    '???': '3/31',
    Akihiko: '3/31',
    Ken: '3/31',
    Junpei: '3/31',
    Koromaru: '3/31',
    Yukari: '3/31',
    Mitsuru: '3/31',
    Erebus: '3/31',
    Joker: '3/31'
  }
};

// Route-exclusive spoiler links for P3P Female Protagonist (FeMC)
const P3P_FEMC_SPOILER_LINK_DATES = {
  Fortune: '11/9', // Ryoji Mochizuki
  Moon: '9/7'      // Shinjiro Aragaki
};

// Late-game rank lock cutoffs for links that start early but hide endgame story ranks
const LATE_RANK_CUTOFFS = {
  p5r: {
    Faith: { minHiddenRank: 6, unlockDate: '1/13' },
    Councillor: { minHiddenRank: 6, unlockDate: '9/20' }
  }
};

const P3P_FEMC_LATE_RANK_CUTOFFS = {
  Moon: { minHiddenRank: 10, unlockDate: '10/4' } // Shinjiro Pocket Watch survival spoiler
};

const GENERIC_BOSS_WORDS = new Set([
  'shadow', 'god', 'of', 'control', 'holy', 'grail', 'avatar', 'bridge', 'duel',
  'dr', 'cognitive', 'the', 'and', 'no'
]);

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

/**
 * Boss guides use longer titles than the enemy list, so match on words. A name the title spells out in full wins,
 * the longest one first: "Goro Akechi (Confidant Duel)" is the Duel, not Goro Akechi. Otherwise the latest date.
 */
export function guideSpoilerDate(title, bosses) {
  const all = new Set(spoilerWords(title));
  const parts = String(title || '').split('(')[0].split(/[&,/]/).map(spoilerWords).filter(p => p.length);
  const at = date => DayPlanner.ordinal(date) ?? 0;
  const matches = Object.entries(bosses || {}).map(([name, date]) => {
    const words = spoilerWords(name);
    if (words.every(w => all.has(w))) return { size: words.length, date };
    return parts.some(p => p.every(w => words.includes(w))) ? { size: 0, date } : null;
  }).filter(Boolean);
  matches.sort((a, b) => b.size - a.size || at(b.date) - at(a.date));
  return matches[0]?.date ?? null;
}

export function spoilerDateOf(spoilerDates, gameId, kind, name, { femc = false } = {}) {
  if (kind === 'links' && gameId === 'p3p' && femc && Object.hasOwn(P3P_FEMC_SPOILER_LINK_DATES, name)) {
    return P3P_FEMC_SPOILER_LINK_DATES[name];
  }
  // P3P's male Fortune link (Keisuke) is no spoiler; the date in the data is for Ryoji
  if (kind === 'links' && gameId === 'p3p' && Object.hasOwn(P3P_FEMC_SPOILER_LINK_DATES, name)) return null;
  const dates = spoilerDates?.[gameId]?.[kind];
  if (dates && Object.hasOwn(dates, name)) return dates[name];
  if (kind === 'links' && EXTRA_SPOILER_LINK_DATES[gameId] && Object.hasOwn(EXTRA_SPOILER_LINK_DATES[gameId], name)) {
    return EXTRA_SPOILER_LINK_DATES[gameId][name];
  }
  if (kind === 'bosses' && EXTRA_SPOILER_BOSS_DATES[gameId] && Object.hasOwn(EXTRA_SPOILER_BOSS_DATES[gameId], name)) {
    return EXTRA_SPOILER_BOSS_DATES[gameId][name];
  }
  return null;
}

export function hidesBoss({ enabled, gameId, name, currentDate, spoilerDates }) {
  const date = spoilerDateOf(spoilerDates, gameId, 'bosses', name);
  const isExtraEndgame = Boolean(EXTRA_SPOILER_BOSS_DATES[gameId] && Object.hasOwn(EXTRA_SPOILER_BOSS_DATES[gameId], name));
  return isSpoilerNow(enabled, SPOILER_BOSS_REGEX.test(name) || isExtraEndgame, date, currentDate);
}

export function hidesBossGuide({ enabled, gameId, title, currentDate, spoilerDates }) {
  return isSpoilerNow(enabled, SPOILER_BOSS_REGEX.test(title), guideSpoilerDate(title, spoilerDates?.[gameId]?.bosses), currentDate);
}

export function hidesLink({ enabled, gameId, arcana, characterName = '', currentDate, spoilerDates, femc = false }) {
  const date = spoilerDateOf(spoilerDates, gameId, 'links', arcana, { femc });
  const matched = SPOILER_LINK_REGEX.test(arcana) || SPOILER_LINK_REGEX.test(characterName) || Boolean(date);
  return matched && isSpoilerNow(enabled, true, date, currentDate);
}

/**
 * Returns the minimum hidden rank (e.g., 6 for P5R Faith before 1/13) if a link's
 * late-game story ranks should be concealed at `currentDate`, otherwise null.
 */
export function hiddenRankCutoff({ enabled, gameId, arcana, currentDate, femc = false }) {
  if (!enabled) return null;
  const rule = (gameId === 'p3p' && femc && P3P_FEMC_LATE_RANK_CUTOFFS[arcana])
    || LATE_RANK_CUTOFFS[gameId]?.[arcana];
  if (!rule) return null;
  return isSpoilerNow(true, true, rule.unlockDate, currentDate) ? rule : null;
}

/**
 * Checks whether free text (such as a skill description like "Unleashes the power
 * within to seal Nyx.") references any currently concealed spoiler boss.
 */
export function hidesSpoilerText({ enabled, gameId, text, currentDate, spoilerDates }) {
  if (!enabled || !text) return false;
  const words = new Set(spoilerWords(text));
  const bosses = spoilerDates?.[gameId]?.bosses || {};
  for (const [bossName, unlockDate] of Object.entries(bosses)) {
    if (!isSpoilerNow(true, true, unlockDate, currentDate)) continue;
    const bossTokens = spoilerWords(bossName).filter(w => w.length >= 3 && !GENERIC_BOSS_WORDS.has(w));
    if (bossTokens.some(tok => words.has(tok))) return true;
  }
  // Fallback when currentDate is not set: catch explicit endgame boss names in SPOILER_BOSS_REGEX
  if (!currentDate && SPOILER_BOSS_REGEX.test(text)) return true;
  return false;
}

// Calendar reveal dates for Palace / calling-card deadlines (earlier than the final boss battle date)
const PALACE_REVEAL_DATES = {
  p5: [
    { re: /\bMadarame\b/i, date: '5/15' },
    { re: /\bKaneshiro\b/i, date: '6/19' },
    { re: /\bOkumura\b/i, date: '9/15' },
    { re: /\bSae\b/i, date: '10/29' },
    { re: /\bShido\b/i, date: '11/24' }
  ],
  p5r: [
    { re: /\bMadarame\b/i, date: '5/15' },
    { re: /\bKaneshiro\b/i, date: '6/19' },
    { re: /\bOkumura\b/i, date: '9/15' },
    { re: /\bSae\b/i, date: '10/29' },
    { re: /\bShido\b/i, date: '11/24' },
    { re: /\bMaruki\b/i, date: '1/9' }
  ]
};

/**
 * Checks whether an upcoming calendar event/deadline should be masked at `currentDate`.
 * Palace/deadline events unlock once the Palace ruler is revealed in story (e.g. 1/9 for Maruki's Palace),
 * rather than waiting until the final boss battle date (2/3).
 */
export function hidesUpcomingEvent({ enabled, gameId, title = '', description = '', currentDate, spoilerDates }) {
  if (!enabled) return false;
  const text = `${title} ${description}`;
  const reveals = PALACE_REVEAL_DATES[gameId] || [];
  for (const rule of reveals) {
    if (rule.re.test(text)) {
      return isSpoilerNow(true, true, rule.date, currentDate);
    }
  }
  return hidesSpoilerText({ enabled: true, gameId, text, currentDate, spoilerDates })
    || hidesBossGuide({ enabled: true, gameId, title, currentDate, spoilerDates });
}

