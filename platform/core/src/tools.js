import { ELEMENTS, GAME_LABELS, SPOILER_BOSS_REGEX, VALID_GAMES, clientError, decodeEnemyResists, decodeResists, normalizeGameId, seriesOf } from './constants.js';
import { filterCompendiumMap, isDlcPersona, resolveIncludeDlc } from './dlc.js';
import {
  buildFusionTree,
  calcCraftableFromOwned,
  calcForwardFusionsFrom,
  calcFusionRecipes,
  calcTriangleRecipes,
  estimatePersonaCost,
  fuseForward,
  fusionArcana,
  fusionLevel,
  getRecipeTotalCost,
  indexFusionData
} from './fusion.js';
import { findFusionPaths } from './fusion-path.js';
import { DayPlanner, DaySlots, LinkAvailability } from './planner.js';
import { emptyBackupPayload, linkKey, mergeBackups } from './playthroughs.js';
import { ItemFilters, Shops } from './shops.js';
import { inheritanceText, planSkills } from './skill-planner.js';
import { hiddenRankCutoff, hidesBoss, hidesBossGuide, hidesLink, hidesSpoilerText, hidesUpcomingEvent } from './spoilers.js';
import { createImageResolver } from './images.js';
import { LINK_CHARACTERS } from './link-characters.js';
import { buildTrace } from './provenance.js';
import { DungeonGuide, EndingGuide, SocialStats } from './guides.js';

const GAME_DESC = `Game ID: ${VALID_GAMES.join(', ')}`;
const clampLimit = (v, def = 10, max = 30) => Math.max(1, Math.min(max, Number(v) || def));
// A list argument sent as one name, or as something that is not a list at all
const asList = v => (Array.isArray(v) ? v : (typeof v === 'string' && v.trim() ? [v] : []));
const stripDiacritics = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const normText = s => stripDiacritics(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').trim().toLowerCase();
const looseNorm = s => normText(s).replace(/[^a-z0-9]/g, '');
const cleanWikiText = raw => {
  if (!raw) return undefined;
  return String(raw)
    .replace(/\b\d{2}\.0(?=[A-Z])/g, '')
    .replace(/(?<=[A-Za-z])N\d+\b/g, '')
    .replace(/\s*†/g, '')
    .replace(/\s*\*+$/g, '')
    .replace(/(?:^|[\s\u00a0]+)\[?sic\]?(?=\s|$|[.,;)])/gi, '')
    .replace(/\u00a0/g, ' ')
    .trim();
};

const PERSONA_ALIASES = {
  yoshi: 'yoshitsune',
  ino: 'izanagi-no-okami',
  izo: 'izanagi-no-okami',
  'ino picaro': 'izanagi-no-okami picaro'
};

export function resolveQueryAlias(query) {
  const q = normText(query);
  const lq = looseNorm(query);
  return PERSONA_ALIASES[q] || PERSONA_ALIASES[lq] || query;
}

const P3P_SHARED_CHARACTERS = {
  Fool: 'SEES',
  Priestess: 'Fuuka Yamagishi',
  Empress: 'Mitsuru Kirijo',
  Emperor: 'Hidetoshi Odagiri',
  Hierophant: 'Bunkichi & Mitsuko',
  Lovers: 'Yukari Takeba',
  'Hanged-Man': 'Maiko Oohashi',
  Death: 'Pharos',
  Temperance: 'Bebe (Andre Laurent Jean Geraux)',
  Devil: 'President Tanaka',
  Tower: 'Mutatsu',
  Sun: 'Akinari Kamiki',
  Judgement: 'Nyx Annihilation Team',
  Aeon: 'Aigis'
};

const P3P_LINK_CHARACTERS = {
  male: {
    ...P3P_SHARED_CHARACTERS,
    Magician: 'Kenji Tomochika',
    Chariot: 'Kazushi Miyamoto',
    Justice: 'Chihiro Fushimi',
    Hermit: 'Maya',
    Fortune: 'Keisuke Hiraga',
    Strength: 'Yuko Nishiwaki',
    Moon: 'Nozomi Suemitsu',
    Star: 'Mamoru Hayase'
  },
  femc: {
    ...P3P_SHARED_CHARACTERS,
    Magician: 'Junpei Iori',
    Chariot: 'Rio Iwasaki',
    Justice: 'Ken Amada',
    Hermit: 'Saori Hasegawa',
    Fortune: 'Ryoji Mochizuki',
    Strength: 'Koromaru',
    Moon: 'Shinjiro Aragaki',
    Star: 'Akihiko Sanada'
  }
};

// Names players use for a character that are not part of the name the game lists, per series
const LINK_NICKNAMES = {
  p5: { sumire: 'Faith', twins: 'Strength', wardens: 'Strength' }
};

/** The Social Link characters of one game, by Arcana. Persona 3 Portable has a set for each protagonist. */
function linkCharactersFor(game, femc = false) {
  return game === 'p3p' ? P3P_LINK_CHARACTERS[femc ? 'femc' : 'male'] : (LINK_CHARACTERS[game] || {});
}

const nameWords = text => normText(text).split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Characters of one game that a query names: the full name, a nickname, or some of the words of the name
 * ("Akechi", "Goro Akechi", "Dojima" for both Dojimas). Never a character of another game.
 */
function matchLinkCharacters(table, query, nicknames = {}) {
  const q = normText(query), lq = looseNorm(query);
  if (lq.length < 2) return [];
  const rows = Object.entries(table).map(([arcana, character]) => ({ arcana, character }));
  const full = rows.filter(r => normText(r.character) === q || looseNorm(r.character) === lq);
  if (full.length) return full;
  const nick = nicknames[q] || nicknames[lq];
  if (nick && table[nick]) return [{ arcana: nick, character: table[nick] }];
  const words = nameWords(query);
  return rows.filter(r => {
    const inName = nameWords(r.character);
    return words.every(w => inName.includes(w));
  });
}

/**
 * Finds the Social Link / Confidant a player means, among the links one game really has (`arcanaKeys`).
 * Answers { arcana, character, others } where `others` are further links the same words fit,
 * { error } when the link belongs to the other P3P route or to the Golden / Royal version, or null.
 */
function resolveLinkQuery(game, femc, query, arcanaKeys) {
  const rawQ = normText(query);
  const normQ = normArcana(query);
  if (!rawQ) return null;
  const table = linkCharactersFor(game, femc);
  const keyOf = arcana => arcanaKeys.find(k => k === arcana) || arcanaKeys.find(k => normArcana(k) === normArcana(arcana));
  const withCharacter = key => ({ arcana: key, character: Object.entries(table).find(([a]) => keyOf(a) === key)?.[1] });
  const pick = keys => ({ ...withCharacter(keys[0]), others: keys.slice(1).map(withCharacter) });

  const exact = arcanaKeys.find(k => normText(k) === rawQ || (normQ && normArcana(k) === normQ));
  if (exact) return pick([exact]);

  const nicknames = LINK_NICKNAMES[seriesOf(game)] || {};
  const named = matchLinkCharacters(table, query, nicknames);
  const namedHere = [...new Set(named.map(m => keyOf(m.arcana)).filter(Boolean))];
  if (namedHere.length) return pick(namedHere);

  if (game === 'p3p') {
    const other = matchLinkCharacters(linkCharactersFor(game, !femc), query)[0];
    if (other && table[other.arcana] !== other.character) {
      return { error: `"${other.character}" (${other.arcana}) is exclusive to the Persona 3 Portable ${femc ? 'Male' : 'Female (FeMC)'} Protagonist route. Pass femc: ${!femc} to view.` };
    }
  }
  // Links that only the Golden / Royal version has, asked for by Arcana or by character
  if (game === 'p4' && (/^(aeon|jester|hunger)$/.test(normQ) || named.length)) {
    return { error: `"${query}" is exclusive to Persona 4 Golden. Use game: "p4g" to view.` };
  }
  if (game === 'p5' && (/^(faith|councillor)$/.test(normQ) || named.length)) {
    return { error: `"${query}" is exclusive to Persona 5 Royal. Use game: "p5r" to view.` };
  }

  // Part of an Arcana name: "Strength" for P4's "Strength (Basketball)" and "Strength (Soccer)", "Hanged" for "Hanged Man"
  const words = nameWords(query);
  const partial = words.length ? arcanaKeys.filter(k => {
    const inKey = nameWords(k);
    return words.every(w => inKey.includes(w));
  }) : [];
  return partial.length ? pick(partial) : null;
}

/**
 * Looks a name up in a list or a name-keyed map. The same name always wins over a name that only
 * contains the words, and the name as typed is tried before a nickname for it.
 * Answers { hit, exact }: `exact` is false when the hit is only the first name containing the query.
 */
function findNamed(mapOrList, query, nameOf = x => x.name) {
  const rows = Array.isArray(mapOrList)
    ? mapOrList.map(x => ({ name: nameOf(x), value: x }))
    : Object.entries(mapOrList).map(([k, v]) => ({ name: k, value: { name: k, ...v } }));
  const tries = [...new Set([String(query ?? ''), String(resolveQueryAlias(query) ?? '')])]
    .map(text => ({ q: normText(text), lq: looseNorm(text) }))
    .filter(t => t.q);
  for (const { q, lq } of tries) {
    const same = rows.find(r => normText(r.name) === q || (lq.length > 0 && looseNorm(r.name) === lq));
    if (same) return { hit: same.value, exact: true };
  }
  // A nickname stands for one name, so only what it stands for is searched for inside other names
  const { q, lq } = tries[tries.length - 1] || {};
  const partial = q && rows.find(r => normText(r.name).includes(q) || (lq.length >= 2 && looseNorm(r.name).includes(lq)));
  return partial ? { hit: partial.value, exact: false } : { hit: null, exact: false };
}

function findByName(mapOrList, query, nameOf = x => x.name) {
  return findNamed(mapOrList, query, nameOf).hit;
}

/** What a tool adds to its answer when the name it found is not the name that was asked for. */
function partialMatchFields(found, query, what, gameId) {
  if (!found.hit || found.exact) return {};
  return {
    matchedBy: 'partial',
    note: `No ${what} is called "${String(query).slice(0, 80)}" in ${GAME_LABELS[gameId]}. This is the closest name: "${found.hit.name}".`
  };
}

/** Handles P4/P4G "Shadow Yukiko" <-> "Yukiko's Shadow" naming differences across enemies & boss_guides. */
function bossQueryVariants(query) {
  const raw = String(query || '').trim();
  const variants = [raw];
  const mPrefix = /^shadow\s+(.+)$/i.exec(raw);
  if (mPrefix) variants.push(`${mPrefix[1]}'s Shadow`, `${mPrefix[1]} Shadow`);
  const mPoss = /^(.+?)['’]s\s+shadow$/i.exec(raw);
  if (mPoss) variants.push(`Shadow ${mPoss[1]}`, mPoss[1]);
  return [...new Set(variants.filter(Boolean))];
}

/**
 * The names in an enemy name or a boss guide title, each as a list of words.
 * "Shadow Kanji, Nice Guy & Tough Guy" has three; "Black Mask (Goro Akechi)" has one main name and one
 * in brackets. "Yukiko's Shadow" reads as "Shadow Yukiko", and a count such as "x3" is dropped.
 */
function fightNames(title) {
  const text = normText(title).replace(/\s+x\d+\b/g, '');
  const words = part => (part.trim().replace(/^(.+?)'s\s+shadow$/, 'shadow $1').match(/[a-z0-9]+/g) || []).join(' ');
  const split = part => part.split(/\s*(?:&|\/|,|\band\b)\s*/).map(words).filter(Boolean);
  return {
    main: split(text.replace(/\([^)]*\)/g, ' ')),
    inBrackets: [...text.matchAll(/\(([^)]*)\)/g)].flatMap(m => split(m[1]))
  };
}

const isWordRun = (short, long) => ` ${long} `.includes(` ${short} `);

/**
 * How surely an enemy entry and a boss guide are the same fight, going by their names:
 * 3 the same name, 2 the enemy's name is the guide's name in brackets, 1 one name is whole words of
 * the other ("Jin" and "Jin Shirato"), 0 no relation ("Ose" and "Jose").
 */
function fightLink(enemy, guide) {
  const e = fightNames(enemy.name).main, g = fightNames(guide.name);
  if (e.some(n => g.main.includes(n))) return 3;
  if (e.some(n => g.inBrackets.includes(n))) return 2;
  if (e.some(n => g.main.some(m => isWordRun(n, m) || isWordRun(m, n)))) return 1;
  // A boss the guide names in passing, at the guide's own level: "Marie" and "Kusumi-no-Okami (Marie's Hollow Forest Boss)"
  if (isBossEntry(enemy) && levelGap(enemy, guide) === 0 && e.some(n => g.inBrackets.some(m => isWordRun(n, m)))) return 1;
  return 0;
}

const levelGap = (a, b) => (Number.isFinite(Number(a?.level)) && Number.isFinite(Number(b?.level)) ? Math.abs(Number(a.level) - Number(b.level)) : 999);
const isBossEntry = e => Boolean(e?.isBoss || e?.isMiniBoss);

/**
 * Whether a guide is about this enemy entry. The guide belongs to the entry that fits it best,
 * so a roaming Shadow that shares a boss's name gets none, and a boss fought twice is told apart by level.
 */
function guideFitsEnemy(enemy, guide, enemies) {
  const link = fightLink(enemy, guide);
  if (!link) return false;
  return !enemies.some(other => {
    if (other === enemy || !sameFightName(other, enemy, guide)) return false;
    const otherLink = fightLink(other, guide);
    if (otherLink !== link) return otherLink > link;
    if (isBossEntry(other) !== isBossEntry(enemy)) return isBossEntry(other);
    return levelGap(other, guide) < levelGap(enemy, guide);
  });
}

/** The guide written for this enemy's fight, or null. */
function guideForEnemy(enemy, enemies, guides) {
  return guides
    .map(guide => ({ guide, link: fightLink(enemy, guide) }))
    .filter(x => x.link > 0)
    .sort((a, b) => b.link - a.link || levelGap(enemy, a.guide) - levelGap(enemy, b.guide))
    .find(x => guideFitsEnemy(enemy, x.guide, enemies))?.guide || null;
}

/** Whether two enemies stand for the same name of a guide (two members of one fight are not rivals). */
function sameFightName(a, b, guide) {
  const g = fightNames(guide.name), all = [...g.main, ...g.inBrackets];
  const fits = (enemy, name) => fightNames(enemy.name).main.some(n => n === name || isWordRun(n, name) || isWordRun(name, n));
  return all.some(name => fits(a, name) && fits(b, name));
}

/** The enemy entry a guide is about, or null when the enemy list has none that another guide does not cover better. */
function enemyForGuide(guide, enemies, guides) {
  // Two guides for one entry ("Elizabeth" and "Theodore" for "Elizabeth / Theodore") both keep it
  const isOwnGuide = (enemy, link) => {
    const best = guideForEnemy(enemy, enemies, guides);
    return best === guide || (fightLink(enemy, best) === link && levelGap(enemy, best) === levelGap(enemy, guide));
  };
  return enemies
    .map(enemy => ({ enemy, link: fightLink(enemy, guide) }))
    .filter(x => x.link > 0)
    .sort((a, b) => b.link - a.link || Number(isBossEntry(b.enemy)) - Number(isBossEntry(a.enemy)) || levelGap(a.enemy, guide) - levelGap(b.enemy, guide))
    .find(x => guideFitsEnemy(x.enemy, guide, enemies) && isOwnGuide(x.enemy, x.link))?.enemy || null;
}

const areaOf = enemy => enemy?.area || enemy?.location || '';

/**
 * Finds the enemy entry and the boss guide a player means.
 * The same name beats a name that only contains the words. When several enemies share the name the first
 * is taken, unless `area` picks another, and the rest are listed in `others`. The enemy and the guide are
 * only returned together when they are the same fight.
 * `exact` is false when nothing has the name asked for and the closest one is answered instead.
 */
function findFight(enemies, guides, query, { area = '' } = {}) {
  const variants = bossQueryVariants(query).map(v => ({ q: normText(v), lq: looseNorm(v) })).filter(v => v.q);
  const first = pickRows => {
    for (const v of variants) {
      const rows = pickRows(v);
      if (rows.length) return rows;
    }
    return [];
  };
  const isName = (name, v) => normText(name) === v.q || (v.lq.length > 0 && looseNorm(name) === v.lq);
  const hasWords = (name, v) => normText(name).includes(v.q) || (v.lq.length >= 2 && looseNorm(name).includes(v.lq));

  let sameName = first(v => enemies.filter(e => isName(e.name, v)));
  const closeEnemy = sameName.length ? null : first(v => enemies.filter(e => hasWords(e.name, v)).slice(0, 1))[0] || null;
  const titled = first(v => guides.filter(g => isName(g.name, v)))[0]
    || first(v => guides.filter(g => {
      const names = fightNames(g.name), asked = fightNames(v.q).main;
      return asked.length > 0 && asked.every(n => names.main.includes(n) || names.inBrackets.includes(n));
    }))[0] || null;
  const closeGuide = titled ? null : first(v => guides.filter(g => hasWords(g.name, v)).slice(0, 1))[0] || null;

  let areaMissed = false;
  const wantArea = normText(area);
  if (wantArea && sameName.length > 1) {
    const inArea = sameName.filter(e => normText(areaOf(e)) === wantArea);
    const nearArea = inArea.length ? inArea : sameName.filter(e => normText(areaOf(e)).includes(wantArea));
    if (nearArea.length) sameName = [...nearArea, ...sameName.filter(e => !nearArea.includes(e))];
    else areaMissed = true;
  }

  const others = sameName.slice(1);
  if (sameName.length) {
    return { enemy: sameName[0], guide: guideForEnemy(sameName[0], enemies, guides), exact: true, others, areaMissed };
  }
  if (titled) return { enemy: enemyForGuide(titled, enemies, guides), guide: titled, exact: true, others, areaMissed };
  if (closeEnemy) return { enemy: closeEnemy, guide: guideForEnemy(closeEnemy, enemies, guides), exact: false, others, areaMissed };
  if (closeGuide) return { enemy: enemyForGuide(closeGuide, enemies, guides), guide: closeGuide, exact: false, others, areaMissed };
  return { enemy: null, guide: null, exact: false, others, areaMissed };
}

/** What the lookup tools add to an answer about how the name was matched. */
function fightMatchFields(found, query, gameId) {
  const notes = [];
  const out = {};
  if (!found.exact && (found.enemy || found.guide)) {
    out.matchedBy = 'partial';
    notes.push(`No enemy or boss is called "${String(query).slice(0, 80)}" in ${GAME_LABELS[gameId]}. This is the closest name: "${found.enemy?.name || found.guide?.name}".`);
  }
  if (found.others.length) {
    out.otherMatches = found.others.slice(0, 12).map(e => ({ name: e.name, area: areaOf(e), level: e.level }));
    notes.push(`${found.others.length + 1} enemies are called "${found.enemy.name}". This is the one in ${areaOf(found.enemy) || 'an unlisted area'}; pass area to see another.`);
  }
  if (found.areaMissed) notes.push('None of them is in the area that was asked for.');
  if (notes.length) out.note = notes.join(' ');
  return out;
}

function formatAffinitiesSummary(aff) {
  if (!aff || typeof aff !== 'object') return null;
  const groups = { Rp: [], Dr: [], Nu: [], Rs: [] };
  for (const [el, val] of Object.entries(aff)) {
    if (groups[val]) groups[val].push(el);
  }
  const labels = { Rp: 'Repel', Dr: 'Drain', Nu: 'Null', Rs: 'Resist' };
  const parts = Object.entries(groups)
    .filter(([, list]) => list.length)
    .map(([code, list]) => `${labels[code]}: ${list.join(', ')}`);
  return parts.length ? parts.join('; ') : null;
}

function aigisWarningsFor(game, rawAigis) {
  return rawAigis && game !== 'p3r'
    ? [`aigis: true only applies to Persona 3 Reload (p3r); ignored for ${GAME_LABELS[game]}.`]
    : [];
}

function femcWarningsFor(game, rawFemc) {
  return rawFemc === true && game !== 'p3p'
    ? [`femc: true only applies to Persona 3 Portable (p3p); ignored for ${GAME_LABELS[game]}.`]
    : [];
}

/* Daytime and evening are separate slots. null means the guide doesn't say. */
function freeTimeFor(guide) {
  const { daytime, evening, known } = DaySlots.of(guide);
  return { daytime: known ? daytime : null, evening: known ? evening : null, summary: DaySlots.text(guide) };
}

function validateDateInput(rawDate, game, hint = 'Pass a single M/D date (e.g. "6/8").') {
  if (rawDate === undefined || rawDate === null || rawDate === '') return null;
  const s = String(rawDate).trim();
  if (!s) return null;
  if (/\d{1,2}\/\d{1,2}\s*(?:\.\.|-|–|to)\s*\d{1,2}\/\d{1,2}/i.test(s)) {
    return { game, error: `Date ranges like "${rawDate}" are not supported. ${hint}` };
  }
  if (!DayPlanner.normalize(s)) {
    return { game, error: `Invalid in-game date "${rawDate}". Use M/D format like "6/8".` };
  }
  return null;
}

const ARCANA_CANON = {
  hangedman: 'hanged',
  highpriestess: 'priestess',
  counselor: 'councillor',
  judgment: 'judgement'
};

function normArcana(raw) {
  const k = looseNorm(raw);
  return ARCANA_CANON[k] || k;
}

function cleanItemName(raw) {
  return String(raw || '').replace(/\*+$/g, '').trim();
}

function cleanItemEffect(raw) {
  return String(raw || '')
    .replace(/\s+For\s*\.$/i, '')
    .replace(/\.\s*For Amada\.$/i, '.')
    .replace(/Electricsic/g, 'to Electric')
    .trim();
}

function cleanLocationText(raw) {
  if (!raw) return '';
  return String(raw)
    .split('\n')
    .map(line => {
      let s = line
        .replace(/\*+$/g, '')
        .replace(/(\d{1,2}\/\d{1,2})\s*-\s*,/g, '$1+,')
        .replace(/,{2,}/g, ',')
        .replace(/\s+,\s*/g, ', ')
        .trim();
      const colonIdx = s.indexOf(': ');
      if (colonIdx > 0) {
        const prefix = s.slice(0, colonIdx + 2);
        const rest = s.slice(colonIdx + 2);
        const parts = rest.split(',').map(p => p.trim()).filter(Boolean);
        const seen = new Set();
        const deduped = parts.filter(p => {
          const k = p.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        s = `${prefix}${deduped.join(', ')}`;
      }
      return s;
    })
    .filter(Boolean)
    .join('\n');
}

const AIGIS_METIS_RECIPES = [
  { name: 'Hephaestus Hammer', category: 'Weapon', price: 'AS Refined Material x1, Soul Sea Drop x2, Diamond x5', effect: 'For Metis. Attack 420, Accuracy 90. Endurance +5 / Ignore enemy resistances' },
  { name: 'Magne-Torso', category: 'Armor', price: 'Ergotite Shard x1, Soul Sea Driblet x2, Onyx x10', effect: 'For Metis. Defense 133. Orgia duration +1 turn' },
  { name: 'Smart Pied', category: 'Armor', price: 'Ergotite Shard x1, Soul Sea Driblet x1, Black Quartz x2', effect: 'For Metis. Evasion 64. Regenerate 1' },
  { name: 'Slayer Torso', category: 'Armor', price: 'Quality Nihil Cloth x1, Silver Quartz x2, Malachite x10', effect: 'For Metis. Defense 217. +50 HP' },
  { name: 'Oceanus Scale', category: 'Armor', price: 'Ergotite Chunk x1, Soul Sea Droplet x2, Emerald x5', effect: 'For Metis. Defense 257. Reduce magic dmg (med)' },
  { name: 'Exhaust Pied', category: 'Armor', price: 'Ergotite Chunk x1, Soul Sea Droplet x2, Topaz x5', effect: 'For Metis. Evasion 38. Faster overheat recovery' },
  { name: 'Black Unit', category: 'Armor', price: 'Prime Nihil Cloth x1, Emerald x3, Opal x3', effect: 'For Metis. Evasion 28. Null Light' },
  { name: 'Meseauzer', category: 'Armor', price: 'AS Refined Material x1, Soul Sea Drop x2, Gold Quartz x3', effect: 'For Metis. Defense 355. Orgia duration +1 turn' },
  { name: "Ella's Slippers", category: 'Armor', price: 'AS Refined Material x1, Soul Sea Drop x2, Gold Quartz x3', effect: 'For Metis. Evasion 100. Faster overheat recovery' },
  { name: 'Joruri Tengu', category: 'Armor', price: "Nihil Black Model x1, Susano-o's Cloth x1, Diamond x10, Ruby x3", effect: 'For Metis. Defense 398. Reduce Slash dmg (high)' },
  { name: "Leonidas' Vine", category: 'Armor', price: 'Nihil White Model x1, Sacrifice God Wrap x1, Diamond x10, Ruby x3', effect: 'For Metis. Evasion 122. Magic evasion (high)' }
];

// Boss guides name elements in prose ("Elec (Weak)", "Slash/Strike/Pierce"); P5 guides say Light/Dark for Bless/Curse.
const ELEMENT_ALIASES = {
  p3: { physical: ['Slash', 'Strike', 'Pierce'], phys: ['Slash', 'Strike', 'Pierce'], electric: ['Elec'], bless: ['Light'], curse: ['Dark'] },
  p4: { physical: ['Phys'], slash: ['Phys'], strike: ['Phys'], pierce: ['Phys'], electric: ['Elec'], bless: ['Light'], curse: ['Dark'] },
  p5: { physical: ['Phys'], slash: ['Phys'], strike: ['Phys'], electric: ['Elec'], light: ['Bless'], dark: ['Curse'], nuclear: ['Nuke'], psychic: ['Psy'] }
};

export function elementsInText(gameId, text) {
  const series = seriesOf(gameId);
  const found = new Set();
  const words = String(text || '').toLowerCase().match(/[a-z]+/g) || [];
  for (const w of words) {
    const direct = (ELEMENTS[series] || []).find(e => e.toLowerCase() === w);
    if (direct) found.add(direct);
    for (const e of ELEMENT_ALIASES[series]?.[w] || []) found.add(e);
  }
  return [...found];
}

export const TOOL_DEFINITIONS = [
  {
    name: 'search_game_data',
    description: 'Search across Personas, Enemies, Skills, Items, Social Links, and Requests for a Persona game. Compact and spoiler-aware.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        query: { type: 'string', description: 'Search keyword (e.g. "Yoshitsune", "Fire", "Kamoshida", "Ryuji")' },
        category: { type: 'string', enum: ['all', 'personas', 'enemies', 'skills', 'items', 'links', 'requests', 'dungeons'], description: 'Optional category filter (default: all)' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis data' },
        limit: { type: 'integer', description: 'Max results (default 10, max 25)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key (pc_...) for spoiler date & owned tags' }
      },
      required: ['game', 'query']
    }
  },
  {
    name: 'get_persona',
    description: 'Get full stats, elemental affinities, skills, inheritance rules, heart/itemization rewards, and an artwork link (image.url) for a Persona.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        name: { type: 'string', description: 'Persona name (e.g. "Pixie", "Yoshitsune")' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis compendium' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key to show owned status' }
      },
      required: ['game', 'name']
    }
  },
  {
    name: 'fuse_personas',
    description: 'Versatile Fusion Calculator: forward fusion (ingredients), cheapest reverse recipes (target), 2-step owned fusion tree (target + buildTree), forward explorer from one Persona (from), or all new Personas craftable right now from your Vault (craftableFromOwned).',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        ingredients: { type: 'array', items: { type: 'string' }, description: '2+ Persona names to fuse forward' },
        target: { type: 'string', description: 'Target Persona name for reverse recipe lookup or fusion tree' },
        from: { type: 'string', description: 'Explore what Personas you can fuse using this Persona as an ingredient' },
        craftableFromOwned: { type: 'boolean', description: 'List new Personas you can fuse right now using only Personas registered in your Vault' },
        buildTree: { type: 'boolean', description: 'Build a multi-step fusion tree for `target` prioritizing owned Personas as leaves' },
        maxLevel: { type: 'integer', description: 'Optional protagonist level cap (1-99) for craftableFromOwned or buildTree' },
        includeTriangle: { type: 'boolean', description: 'Include 3-way triangle recipes (P3FES/P3P/P4/P4G)' },
        ownedOnly: { type: 'boolean', description: 'Only return recipes using Personas registered in the user vault' },
        includeDlc: { type: 'boolean', description: 'Include DLC Personas in recipes (falls back to Vault preference, default true)' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis fusion table' },
        limit: { type: 'integer', description: 'Max recipes returned (default 8)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key for owned Personas & DLC preference' }
      },
      required: ['game']
    }
  },
  {
    name: 'find_fusion_path',
    description: 'Find the cheapest multi-step fusion chain (1 to 4 steps) turning one Persona into another using bidirectional meet-in-the-middle search. Respects DLC filters, player level cap, and Vault-owned Personas.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        from: { type: 'string', description: 'Starting Persona name (e.g. "Satanael", "Pixie")' },
        to: { type: 'string', description: 'Target Persona name (e.g. "Alice", "Jack Frost")' },
        maxSteps: { type: 'integer', minimum: 1, maximum: 4, description: 'Maximum fusion steps allowed (1-4, default 4)' },
        includeDlc: { type: 'boolean', description: 'Include DLC Personas as fusion ingredients (defaults to Vault preference or true)' },
        ownedOnly: { type: 'boolean', description: 'Only use partner Personas registered in the user Vault' },
        playerLevel: { type: 'integer', minimum: 1, maximum: 99, description: 'Optional protagonist level cap for intermediate/target results' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis fusion table' },
        limit: { type: 'integer', minimum: 1, maximum: 8, description: 'Max paths returned (default 3, max 8)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key (pc_...) for owned tags & DLC preference' }
      },
      required: ['game', 'from', 'to']
    }
  },
  {
    name: 'plan_skill_route',
    description: 'Globally optimize putting up to 4 skills onto a target Persona by combining fusion inheritance, owned Vault Personas, shared material accounting, and Electric Chair / Fusion Alarm skill cards.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        target: { type: 'string', description: 'Target Persona name' },
        skills: { type: 'array', items: { type: 'string' }, description: 'Up to 4 desired skill names' },
        playerLevel: { type: 'integer', description: 'Optional player level cap (1-99)' },
        includeDlc: { type: 'boolean', description: 'Include DLC Personas in skill routes (falls back to Vault preference, default true)' },
        allowAlarm: { type: 'boolean', description: 'Allow Fusion Alarm skill cards in optimalPlans (default true)' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis compendium' },
        limit: { type: 'integer', description: 'Max routes returned (default 5)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key to rank by owned Personas & DLC preference' }
      },
      required: ['game', 'target', 'skills']
    }
  },
  {
    name: 'get_enemy_or_boss',
    description: 'Look up enemy/shadow weaknesses, resistances, stats, drops, locations, boss strategy guides, and an artwork link (image.url) (spoiler-aware).',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        name: { type: 'string', description: 'Enemy or boss name' },
        area: { type: 'string', description: 'Optional area, to pick one of several enemies with the same name (the answer lists them in otherMatches)' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis (Abyss of Time) enemy table' },
        revealSpoilers: { type: 'boolean', description: 'Explicitly reveal late-game boss spoilers' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key for date-based spoiler filtering' }
      },
      required: ['game', 'name']
    }
  },
  {
    name: 'get_social_link',
    description: 'Get Social Link / Confidant dialogue answers, schedule, availability, rank rewards, and the social stats its ranks ask for (statNeeds, and nextStatNeed compared with the stats saved in the Vault).',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        arcanaOrName: { type: 'string', description: 'Arcana or character name (e.g. "Chariot", "Ryuji", "Strength")' },
        rank: { type: 'integer', description: 'Optional specific rank (1-10) to keep response compact' },
        femc: { type: 'boolean', description: 'Use P3P Female MC routes' },
        revealSpoilers: { type: 'boolean', description: 'Explicitly reveal spoiler links' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key to show current rank & spoiler date' }
      },
      required: ['game', 'arcanaOrName']
    }
  },
  {
    name: 'get_dungeon_or_ending',
    description: 'Dungeon walkthroughs (P5 Palaces and Mementos, P4 TV world, P3 Tartarus and Episode Aigis: route, puzzle answers, fights, loot, rest points, area by area) and how to get each ending (ranks and dates needed, the choices). For a dungeon, call without `area` for the overview, then with `area` for one part of the walkthrough.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        topic: { type: 'string', enum: ['dungeon', 'ending'], description: 'What to look up' },
        name: { type: 'string', description: 'Dungeon (e.g. "Kamoshida\'s Palace", "Casino", "Void Quest", "Arqa") or ending (e.g. "true ending"). Leave out to list them all' },
        area: { type: 'string', description: 'Dungeons only: an area title from the overview, a floor (e.g. "47F"), or "next" for the first area the player has not ticked off' },
        revealSpoilers: { type: 'boolean', description: 'Show later dungeons and the exact ending choices although No Spoilers Mode is on. Only when the player asks for them' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key for the saved date, link ranks, finished areas and spoiler protection' }
      },
      required: ['game', 'topic']
    }
  },
  {
    name: 'get_classroom_answer',
    description: 'Look up classroom questions, exam answers, P5/P5R crosswords and P5/P5R Leblanc TV quiz answers (Knowledge +1) by in-game date (e.g. "5/10") or keyword.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        date: { type: 'string', description: 'In-game date in M/D format (e.g. "4/12")' },
        query: { type: 'string', description: 'Keyword from the question, crossword clue or TV quiz answer' },
        limit: { type: 'integer', description: 'Max answers returned (default 8)' }
      },
      required: ['game']
    }
  },
  {
    name: 'get_shop_or_item',
    description: 'Look up an item, skill card source, weapon shop/trade (Mayoido Antiques, Daidara, Untouchable), or what a material unlocks.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        query: { type: 'string', description: 'Item name, material name, or shop name' },
        shop: { type: 'string', description: 'Optional shop name to browse (e.g. "Mayoido Antiques", "Daidara Metalworks")' },
        category: { type: 'string', description: 'Optional item category filter (Weapon, Armor, Accessory, Skill Card, Material, etc.)' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis items (includes Metis gear; defaults to false for base P3R)' },
        limit: { type: 'integer', description: 'Max entries returned (default 10)' }
      },
      required: ['game']
    }
  },
  {
    name: 'get_today_plan',
    description: 'Get a complete day-by-day briefing for an in-game date: classroom answers, crossword, TV quiz, day guide, whether the daytime and the evening are each free (freeTime), Social Links/Confidants that fit the free slots, upcoming exams/deadlines, and link deadline warnings.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        date: { type: 'string', description: 'In-game date (e.g. "6/14"). If omitted, uses the date saved in the user Vault.' },
        femc: { type: 'boolean', description: 'Use P3P Female MC schedule' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key to load saved date, link ranks, and spoiler protection' }
      },
      required: ['game']
    }
  },
  {
    name: 'get_progress',
    description: 'Read a player’s saved playthrough progress (current in-game date, Confidant/Social Link ranks, social stats, owned Personas, completed days & requests).',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: `Optional ${GAME_DESC}. If omitted, summarizes all started games.` },
        syncKey: { type: 'string', description: 'Vault Sync Key (pc_...) — omit in local stdio mode to use the default local vault' }
      }
    }
  },
  {
    name: 'update_progress',
    description: 'Save day-by-day progress to the user’s Vault in one atomic call (supports single update OR batch array of multi-day/rank/Persona changes). Monotonic merge never loses progress.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        currentDay: { type: 'string', description: 'Set in-game date in M/D format (e.g. "6/14")' },
        allowBacktrackDate: { type: 'boolean', description: 'Allow currentDay to move earlier than the saved date' },
        completeDay: { type: 'boolean', description: 'Mark currentDay as completed' },
        advanceDay: { oneOf: [{ type: 'boolean' }, { type: 'integer' }], description: 'Mark currentDay done and advance 1 (true) or N days' },
        setLinkRanks: { type: 'object', additionalProperties: { type: 'integer' }, description: 'Map of Arcana name to rank 1-10 (e.g. {"Chariot": 7})' },
        setStats: { type: 'object', additionalProperties: { oneOf: [{ type: 'integer' }, { type: 'string' }] }, description: 'Map of social stat to its level or level name (e.g. {"Charm": 4, "Guts": "Staunch"}). P3: Academics, Charm, Courage (1-6). P4: Knowledge, Courage, Diligence, Understanding, Expression (1-5). P5: Knowledge, Guts, Proficiency, Kindness, Charm (1-5)' },
        addOwnedPersonas: { type: 'array', items: { type: 'string' }, description: 'Persona names to mark registered/owned' },
        completeRequests: { type: 'array', items: { type: 'string' }, description: 'Request/Quest names to mark done' },
        completeDungeonAreas: { type: 'object', additionalProperties: { type: 'array', items: { type: 'string' } }, description: 'Map of dungeon to the areas finished, by title from get_dungeon_or_ending (e.g. {"Kaneshiro\'s Palace": ["Front Hall 1F"]}), or ["all"]' },
        pinLinks: { type: 'array', items: { type: 'string' }, description: 'Arcana names of links to pin' },
        p3pProtagonist: { type: 'string', enum: ['MALE', 'FEMC'], description: 'Persona 3 Portable protagonist' },
        batch: {
          type: 'array',
          description: 'Optional list of sequential progress patches applied atomically in a single write',
          items: { type: 'object' }
        },
        noSpoilersMode: { type: 'boolean', description: 'Toggle date-based No Spoilers Mode' },
        includeDlc: { type: 'boolean', description: 'Save DLC Persona preference for fusion & skill route calculations (syncs with Android & Web)' },
        episodeAigis: { type: 'boolean', description: 'Flag completed requests as Episode Aigis' },
        syncKey: { type: 'string', description: 'Vault Sync Key (pc_...) — if omitted in cloud mode, pass createIfMissing: true to mint a new key' },
        createIfMissing: { type: 'boolean', description: 'Mint a new Vault Sync Key if none is provided' }
      },
      required: ['game']
    }
  },
  {
    name: 'get_weapon_fusion',
    description: 'Look up Persona 3 Reload & Episode Aigis Mayoido Antiques Nihil weapon/gear fusion recipes and Persona Heart Item crafting links.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional weapon/gear name, Persona name, or Heart Item / Nihil material name' },
        aigis: { type: 'boolean', description: 'Use Episode Aigis Persona Heart Item table' },
        limit: { type: 'integer', description: 'Max recipes returned (default 10)' }
      }
    }
  },
  {
    name: 'rotate_sync_key',
    description: 'Revoke a leaked pc_... Sync Key and issue a new one while keeping your Vault ID and all saved playthrough progress intact.',
    inputSchema: {
      type: 'object',
      properties: {
        syncKey: { type: 'string', description: 'Current Vault Sync Key (pc_...) to rotate' }
      }
    }
  },
  {
    name: 'get_skill',
    description: 'Look up a skill’s exact cost, power, element, effect, every Persona that learns it (with level & owned status), Electric Chair / Fusion Alarm Skill Card itemizers, and Skill Card drop/shop locations.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        name: { type: 'string', description: 'Skill name (e.g. "Arms Master", "Concentrate", "Hassou Tobi")' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis Persona learner table' },
        limit: { type: 'integer', description: 'Max learners returned (default 15)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key to highlight owned learners' }
      },
      required: ['game', 'name']
    }
  },
  {
    name: 'get_requests',
    description: 'Browse or search Velvet Room Requests & Side Quests (Elizabeth 101, Theodore, Margaret, Mementos, P4G Quests), with pendingOnly Vault filtering, date filtering, and walkthrough hints.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        query: { type: 'string', description: 'Optional keyword (request name, target shadow, item, or reward)' },
        date: { type: 'string', description: 'Optional in-game date (e.g. "5/7") to filter requests available on or before that date' },
        pendingOnly: { type: 'boolean', description: 'Hide requests already marked complete in your Vault' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis requests' },
        femc: { type: 'boolean', description: 'Use P3P Female Protagonist (FeMC) route rewards (Naginatas/female outfits instead of Male 1H Swords/male outfits)' },
        limit: { type: 'integer', description: 'Max requests returned (default 12)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key to track completed requests' }
      },
      required: ['game']
    }
  },
  {
    name: 'get_negotiation',
    description: 'Get Shadow Negotiation guide (personality response matrix for Upbeat/Timid/Gloomy/Irritable, Sun Confidant perks, and specific Shadow personality lookup) or P3/P4 Shuffle Time mechanics.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        query: { type: 'string', description: 'Optional personality type (e.g. "Upbeat", "Gloomy") or Shadow name' }
      },
      required: ['game']
    }
  },
  {
    name: 'recommend_personas',
    description: 'Tactical Persona Finder & Boss Counter Engine: find and rank Personas by elemental immunities (Null/Repel/Drain), resistances, no-weakness constraints, skills/elements learned, level cap, or automatically counter a specific Enemy/Boss (spoiler-safe).',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        counterEnemy: { type: 'string', description: 'Optional Enemy or Boss name to automatically build counter recommendations for' },
        counterEnemyArea: { type: 'string', description: 'Optional area, to pick one of several enemies with the counterEnemy name' },
        nullOrBetter: { type: 'array', items: { type: 'string' }, description: 'Elements the Persona must Null, Repel, or Drain (e.g. ["Phys", "Curse"])' },
        resists: { type: 'array', items: { type: 'string' }, description: 'Elements the Persona must at least Resist (Rs/Nu/Rp/Dr)' },
        notWeakTo: { type: 'array', items: { type: 'string' }, description: 'Elements the Persona must NOT be Weak to' },
        hasElement: { type: 'string', description: 'Require learning at least one skill of this element (e.g. "Psy", "Healing")' },
        hasSkill: { type: 'string', description: 'Require learning this specific skill (e.g. "Charge", "Debilitate")' },
        arcana: { type: 'string', description: 'Optional Arcana filter' },
        maxLevel: { type: 'integer', description: 'Optional max Persona level (1-99)' },
        includeDlc: { type: 'boolean', description: 'Include DLC Personas in recommendations (falls back to Vault preference, default true)' },
        ownedOnly: { type: 'boolean', description: 'Restrict to Personas registered in your Vault' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis compendium' },
        revealSpoilers: { type: 'boolean', description: 'Reveal spoiler boss if counterEnemy is a late-game boss' },
        limit: { type: 'integer', description: 'Max Personas returned (default 8)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key for owned tags & spoiler date' }
      },
      required: ['game']
    }
  },
  {
    name: 'prepare_for_boss',
    description: 'Boss helper: one call that prepares the player for a boss. Returns boss and Persona artwork links, the boss weaknesses, resistances and attack elements, the suggested party and strategy, a level check, the best counter Personas the player already owns, the best ones to fuse next with their cheapest recipe, and a short checklist. Spoiler-safe.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        boss: { type: 'string', description: 'Boss or enemy name (e.g. "Shadow Kamoshida", "Yosuke\'s Shadow", "Priestess")' },
        area: { type: 'string', description: 'Optional area, to pick one of several enemies with the same name' },
        playerLevel: { type: 'integer', description: 'Protagonist level. Caps Persona suggestions; defaults to the boss level when omitted' },
        includeDlc: { type: 'boolean', description: 'Include DLC Personas (falls back to Vault preference, default true)' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis compendium' },
        revealSpoilers: { type: 'boolean', description: 'Show a boss that No Spoilers Mode would conceal' },
        limit: { type: 'integer', description: 'Personas per list (default 3, max 6)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key for owned Personas and spoiler date' }
      },
      required: ['game', 'boss']
    }
  },
  {
    name: 'sync_backup',
    description: 'Export or merge-import a full Persona Companion App JSON backup (100% compatible with Android app & Web PWA). A merge only adds, except for entries the app lists in "removed" (un-ticked on that device).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['export', 'import'], description: 'Export current Vault JSON or merge-import an Android/Web backup JSON' },
        backup: { type: 'object', description: 'Full BackupPayload JSON object (required when action is "import")' },
        syncKey: { type: 'string', description: 'Vault Sync Key (pc_...)' }
      },
      required: ['action']
    }
  }
];

const TOOL_ANNOTATIONS = {
  search_game_data: { title: 'Search Persona Compendium & Guides', readOnlyHint: true, idempotentHint: true },
  get_persona: { title: 'Get Persona Stats & Skills', readOnlyHint: true, idempotentHint: true },
  fuse_personas: { title: 'Fusion Calculator & Owned Explorer', readOnlyHint: true, idempotentHint: true },
  find_fusion_path: { title: 'Find Multi-Step Fusion Path', readOnlyHint: true, idempotentHint: true },
  plan_skill_route: { title: 'Plan Skill Inheritance Route', readOnlyHint: true, idempotentHint: true },
  get_enemy_or_boss: { title: 'Get Enemy Weaknesses & Boss Guide', readOnlyHint: true, idempotentHint: true },
  get_social_link: { title: 'Get Social Link / Confidant Guide', readOnlyHint: true, idempotentHint: true },
  get_dungeon_or_ending: { title: 'Get Dungeon Walkthrough or Ending Guide', readOnlyHint: true, idempotentHint: true },
  get_classroom_answer: { title: 'Get Classroom, Crossword & TV Quiz Answers', readOnlyHint: true, idempotentHint: true },
  get_shop_or_item: { title: 'Get Shop Trades & Item Sources', readOnlyHint: true, idempotentHint: true },
  get_today_plan: { title: 'Get Daily Playthrough Briefing', readOnlyHint: true, idempotentHint: true },
  get_progress: { title: 'Read Playthrough Vault Progress', readOnlyHint: true, idempotentHint: true },
  update_progress: { title: 'Save Playthrough Progress', readOnlyHint: false, idempotentHint: false },
  get_weapon_fusion: { title: 'P3R Mayoido Weapon Fusion', readOnlyHint: true, idempotentHint: true },
  rotate_sync_key: { title: 'Rotate Vault Sync Key', readOnlyHint: false, idempotentHint: false },
  get_skill: { title: 'Get Skill Learners & Card Sources', readOnlyHint: true, idempotentHint: true },
  get_requests: { title: 'Get Velvet Room Requests & Quests', readOnlyHint: true, idempotentHint: true },
  get_negotiation: { title: 'Get Shadow Negotiation Guide', readOnlyHint: true, idempotentHint: true },
  recommend_personas: { title: 'Recommend Counter Personas', readOnlyHint: true, idempotentHint: true },
  prepare_for_boss: { title: 'Boss Helper: Prepare Team & Personas', readOnlyHint: true, idempotentHint: true },
  sync_backup: { title: 'Export or Merge-Import Backup JSON', readOnlyHint: false, idempotentHint: false }
};

// The MCP spec defaults destructiveHint and openWorldHint to true, so state them explicitly:
// every tool works on a closed, bundled dataset or the user's own Vault.
const DESTRUCTIVE_TOOLS = new Set(['rotate_sync_key']);
for (const tool of TOOL_DEFINITIONS) {
  const base = TOOL_ANNOTATIONS[tool.name];
  if (!base) continue;
  tool.annotations = {
    ...base,
    openWorldHint: false,
    ...(base.readOnlyHint ? {} : { destructiveHint: DESTRUCTIVE_TOOLS.has(tool.name) })
  };
}

/** Bosses with several phases or parts: each with its own HP, readable affinities and skills. */
function enemyForms(game, enemy) {
  const read = list => list.map(({ resists, parts, ...x }) => ({
    ...x,
    affinities: decodeEnemyResists(game, resists),
    ...(parts?.length ? { parts: read(parts) } : {})
  }));
  const out = {};
  for (const key of ['phases', 'parts']) if (Array.isArray(enemy[key]) && enemy[key].length) out[key] = read(enemy[key]);
  // The boss itself carries no HP when its parts do
  const total = [...(enemy.phases || []), ...(enemy.parts || [])].reduce((sum, x) => sum + (x.hp || 0), 0);
  if (!enemy.hp && total) out.hp = total;
  return out;
}

export function createPersonaToolkit({ dataLoader, vaultService, defaultLocalVaultId = null }) {
  const fusionCache = new Map();

  async function getFusionIndex(gameId, { aigis = false, includeDlc = true, ownedSet = new Set(), pinnedNames = [] } = {}) {
    const pinnedKey = includeDlc ? '' : [...new Set([...ownedSet, ...pinnedNames.filter(Boolean)])].sort().join(',');
    const cacheKey = `${gameId}:${aigis ? 1 : 0}:${includeDlc ? 1 : 0}:${pinnedKey}`;
    if (fusionCache.has(cacheKey)) return fusionCache.get(cacheKey);
    const bundle = await dataLoader.getFusionBundle(gameId, { aigis });
    const personaMap = includeDlc
      ? bundle.personas
      : filterCompendiumMap(bundle.personas, { includeDlc: false, ownedSet, pinnedNames });
    const idx = indexFusionData(gameId, personaMap, bundle.special, bundle.chart, bundle.gemChart);
    idx.isAigis = Boolean(aigis && gameId === 'p3r');
    // Bound cache size for custom owned/pinned non-DLC views
    if (fusionCache.size > 48) fusionCache.clear();
    fusionCache.set(cacheKey, idx);
    return idx;
  }

  let imageResolver = null;
  async function images() {
    if (!imageResolver) imageResolver = createImageResolver(await dataLoader.getImageIndex?.());
    return imageResolver;
  }

  async function loadVaultContext(args, ctx = {}) {
    const syncKey = args?.syncKey || ctx.syncKey || null;
    const vaultId = ctx.vaultId || defaultLocalVaultId || null;
    const row = await vaultService.resolveVault({
      syncKey,
      vaultId,
      platform: ctx.platform,
      platformUserId: ctx.platformUserId,
      autoCreate: Boolean(ctx.autoCreateVault || args?.createIfMissing)
    });
    return row;
  }

  // Episode Aigis has its own compendium, saved as "p3r_aigis:Name"
  function ownedSetFor(payload, gameId, aigis = false) {
    const set = new Set(), episode = new Set();
    for (const raw of payload?.ownedPersonas || []) {
      const cleaned = String(raw).replace(/^p[345]_/, '');
      if (!cleaned.startsWith(`${gameId}_`)) continue;
      const name = cleaned.slice(gameId.length + 1);
      if (name.startsWith('aigis:')) episode.add(name.slice(6)); else set.add(name);
    }
    // Older saves have no Episode Aigis list, so the main one stands in
    return aigis && episode.size ? episode : set;
  }

  function spoilerSettings(payload, gameId, revealSpoilers = false) {
    const enabled = !revealSpoilers && payload?.preferences?.no_spoilers_mode !== 'false';
    const currentDate = payload?.currentDays?.[gameId] || null;
    return { enabled, currentDate };
  }

  /** Dungeons marked as spoilers, and with a saved date also those named after someone the story has not shown yet. */
  function hidesDungeon(sp, game, dungeon, spoilerDates) {
    const today = DayPlanner.ordinal(sp.currentDate), opens = DayPlanner.ordinal(dungeon.opens);
    if (!sp.enabled || (today !== null && opens !== null && opens <= today)) return false;
    return dungeon.spoiler === true
      || (today !== null && opens !== null && hidesUpcomingEvent({ enabled: true, gameId: game, title: dungeon.name, currentDate: sp.currentDate, spoilerDates }));
  }

  /** Rank 0 when a link has not been started. */
  const savedRankOf = (payload, game, arcana, femc) => {
    const key = linkKey(game, arcana, femc);
    return payload?.maxedSocialLinks?.includes(key) ? 10 : payload?.socialLinkRanks?.[key] || 0;
  };

  function dungeonAnswer({ game, args, sp, payload, dungeons, enemies, spoilerDates }) {
    const ticks = new Set(payload?.dungeonSteps || []);
    const isDone = (d, s) => ticks.has(DungeonGuide.stepKey(game, d, s));
    const shown = dungeons.filter(d => !hidesDungeon(sp, game, d, spoilerDates));
    const now = DungeonGuide.current(game, shown, sp.currentDate, ticks);
    const partOf = d => (d.aigis ? 'Episode Aigis' : d.answer ? 'The Answer' : undefined);
    const facts = d => ({
      name: d.name,
      part: partOf(d),
      opens: d.opens || undefined,
      deadline: d.deadline || undefined,
      status: DungeonGuide.status(d, sp.currentDate) || undefined,
      levels: d.levelMin ? `${d.levelMin} to ${d.levelMax}` : undefined,
      // Nothing ticked says little: most players never tick, so a past dungeon is not called unfinished
      areasDone: d.steps.filter(s => isDone(d, s)).length || undefined,
      areasTotal: d.steps.length
    });
    const concealed = `Later dungeons are concealed by No Spoilers Mode (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.`;
    const area = typeof args.area === 'string' ? args.area.trim() : '';
    const wantsNext = /^next( area)?$/i.test(area);

    let found;
    if (args.name) {
      const all = DungeonGuide.find(dungeons, args.name);
      found = all.filter(d => shown.includes(d));
      if (!found.length && all.length) return { game, topic: 'dungeon', spoilerHidden: true, message: concealed };
      if (!found.length) return { game, error: `No dungeon "${String(args.name).slice(0, 80)}" in ${GAME_LABELS[game]}. Known: ${shown.map(d => d.name).join(', ')}.` };
    } else if (wantsNext) {
      if (!now) return { game, error: sp.currentDate ? `No dungeon is open and unfinished on ${sp.currentDate}. Pass name.` : 'No in-game date is saved, so the current dungeon is unknown. Pass name.' };
      found = [now.dungeon];
    } else if (area) {
      // A floor or a room alone is enough when it exists once. The main game comes first in the list
      found = shown.filter(d => DungeonGuide.findAreas(d, area).length);
      if (!found.length) return { game, error: `No area "${area.slice(0, 80)}" in ${GAME_LABELS[game]}. Pass name to see a dungeon's areas.` };
      if (/^\D{0,8}\d+\s*f?$/i.test(area)) found = found.filter(d => partOf(d) === partOf(found[0]));
    } else {
      return {
        game,
        topic: 'dungeon',
        currentDate: sp.currentDate || undefined,
        ...(now ? { current: { name: now.dungeon.name, nextArea: now.next, areasDone: now.done, areasTotal: now.total, daysLeft: now.daysLeft ?? undefined } } : {}),
        dungeons: shown.map(facts),
        ...(shown.length < dungeons.length ? { concealed: dungeons.length - shown.length, note: concealed } : {})
      };
    }
    if (found.length > 1) {
      return { game, topic: 'dungeon', note: `More than one dungeon fits. Ask again with one of these names.`, dungeons: found.map(facts) };
    }

    const d = found[0];
    const foes = DungeonGuide.foes(d, enemies);
    // The same rule as for a boss lookup: a fight the story has not shown keeps its name and its tip to itself
    const line = (e, tip) => {
      if ((e.isBoss || e.isMiniBoss) && hidesBoss({ enabled: sp.enabled, gameId: game, name: e.name, currentDate: sp.currentDate, spoilerDates })) return { enemy: '[Spoiler Boss]' };
      const only = /\(Rain\)/.test(e.area) ? 'Only when it rains' : /\(Rare\)/.test(e.area) ? 'Rare' : undefined;
      return {
        enemy: e.name,
        persona: e.persona_name && e.persona_name !== e.name ? e.persona_name : undefined,
        level: e.level,
        weakness: DungeonGuide.weakText(game, e),
        only,
        tip
      };
    };

    if (!area) {
      const inAreas = new Set(d.steps.flatMap(s => (s.fights || []).map(f => DungeonGuide.fightEnemy(d, s, f.enemy, enemies))));
      const others = [...foes.bosses, ...foes.minis].filter(e => !inAreas.has(e)).map(e => line(e));
      const next = d.steps.find(s => !isDone(d, s));
      return {
        game,
        topic: 'dungeon',
        ...facts(d),
        where: d.floors || undefined,
        summary: d.summary,
        plan: d.plan || undefined,
        bring: d.bring?.length ? d.bring : undefined,
        tips: d.tips?.length ? d.tips : undefined,
        bestElements: DungeonGuide.bestText(game, foes.shadows) || undefined,
        nextArea: next?.title,
        areas: d.steps.map(s => {
          const fights = (s.fights || []).map(f => DungeonGuide.fightEnemy(d, s, f.enemy, enemies)).filter(Boolean);
          const has = [
            fights.some(e => e.isBoss) ? 'boss' : fights.some(e => e.isMiniBoss) ? 'mini-boss' : '',
            s.puzzles?.length ? 'puzzle' : '', s.loot?.length ? 'loot' : '', s.rest ? 'rest point' : ''
          ].filter(Boolean).join(', ');
          return { title: s.title, ...(has ? { has } : {}), ...(isDone(d, s) ? { done: true } : {}) };
        }),
        otherFights: others.length ? others : undefined,
        otherLoot: d.loot?.length ? d.loot : undefined,
        note: 'Pass area with one of the titles for its walkthrough: route, puzzle answers, fights and loot.'
      };
    }

    const areas = wantsNext ? d.steps.filter(s => !isDone(d, s)).slice(0, 1) : DungeonGuide.findAreas(d, area);
    if (!areas.length) {
      return {
        game,
        error: wantsNext ? `Every area of ${d.name} is ticked off.` : `No area "${area.slice(0, 80)}" in ${d.name}. Its areas: ${d.steps.map(s => s.title).join('; ')}.`
      };
    }
    const s = areas[0], here = DungeonGuide.stepShadows(d, s, foes.shadows);
    return {
      game,
      topic: 'dungeon',
      name: d.name,
      part: partOf(d),
      status: DungeonGuide.status(d, sp.currentDate) || undefined,
      area: s.title,
      ...(isDone(d, s) ? { done: true } : {}),
      route: s.do,
      puzzles: s.puzzles?.length ? s.puzzles : undefined,
      fights: s.fights?.length ? s.fights.map(f => {
        const e = DungeonGuide.fightEnemy(d, s, f.enemy, enemies);
        return e ? line(e, f.tip) : { enemy: f.enemy, tip: f.tip };
      }) : undefined,
      loot: s.loot?.length ? s.loot : undefined,
      restPoint: s.rest || undefined,
      enemiesHere: here.length ? here.map(e => line(e)) : undefined,
      bestElements: here.length ? DungeonGuide.bestText(game, here) || undefined : undefined,
      nextArea: d.steps[d.steps.indexOf(s) + 1]?.title,
      ...(areas.length > 1 ? { otherAreas: areas.slice(1, 8).map(x => x.title) } : {}),
      ...(wantsNext && s === d.steps[0] ? { note: 'No area is ticked off yet, so this is the first one. Ask the player where they are, and save finished areas with update_progress completeDungeonAreas.' } : {})
    };
  }

  function endingAnswer({ game, args, sp, payload, endings, spoilerDates }) {
    const protagonist = payload?.preferences?.p3p_protagonist === 'FEMC' ? 'FEMC' : 'MALE';
    const femc = game === 'p3p' && protagonist === 'FEMC';
    const mine = EndingGuide.forPlayer(endings, protagonist);
    const nameOf = e => EndingGuide.nameOf(e, sp.enabled);
    const found = args.name ? EndingGuide.find(mine, args.name) : mine;
    if (!found.length) return { game, error: `No ending "${String(args.name).slice(0, 80)}" in ${GAME_LABELS[game]}. Known: ${mine.map(nameOf).join(', ')}.` };
    const today = DayPlanner.ordinal(sp.currentDate);
    return {
      game,
      topic: 'ending',
      currentDate: sp.currentDate || undefined,
      ...(sp.enabled ? { spoilerNote: 'No Spoilers Mode is on, so the choices are left out. Tell the player the ranks and to save before each date. Pass revealSpoilers: true if they ask what to choose.' } : {}),
      endings: found.map(e => ({
        name: nameOf(e),
        kind: e.kind,
        ...(sp.enabled ? {} : { summary: e.summary }),
        needs: (e.links || []).filter(l => !l.protagonist || l.protagonist === protagonist).map(l => {
          const need = EndingGuide.need(l, savedRankOf(payload, game, l.arcana, femc), sp.currentDate);
          const hidden = hidesLink({ enabled: sp.enabled, gameId: game, arcana: l.arcana, currentDate: sp.currentDate, spoilerDates, femc });
          const character = game === 'p3p' ? P3P_LINK_CHARACTERS[femc ? 'femc' : 'male'][l.arcana] : LINK_CHARACTERS[game]?.[l.arcana];
          return {
            link: hidden ? '[Spoiler Link]' : l.arcana,
            ...(character && !hidden ? { character } : {}),
            rank: l.rank,
            by: l.by,
            ...(payload ? { status: need.text, ...(need.late ? { tooLate: true } : {}) } : {})
          };
        }),
        choices: (e.steps || []).map(s => ({
          date: s.date,
          ...(today !== null && DayPlanner.ordinal(s.date) < today ? { passed: true } : {}),
          choose: sp.enabled ? 'A choice for this ending. Save before this day.' : s.text
        }))
      }))
    };
  }

  function requireGame(raw) {
    const id = normalizeGameId(raw);
    if (!id) throw clientError(`Invalid game "${String(raw).slice(0, 40)}". Supported: ${VALID_GAMES.join(', ')}`);
    return id;
  }

  const handlers = {
    async search_game_data(args, ctx) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const aigisWarn = aigisWarningsFor(game, args.aigis);
      const resolvedQuery = resolveQueryAlias(args.query);
      const q = normText(resolvedQuery);
      const lq = looseNorm(resolvedQuery);
      const rawQ = normText(args.query);
      if (!String(args.query || '').trim()) return { error: 'Pass a query, such as a Persona, skill, item, enemy or character name.' };
      const matches = text => {
        const t = normText(text);
        return t.includes(q) || t.includes(rawQ) || (lq.length >= 2 && looseNorm(t).includes(lq));
      };
      const category = args.category || 'all';
      const limit = clampLimit(args.limit, 10, 25);
      const vault = await loadVaultContext(args, ctx);
      const sp = spoilerSettings(vault?.payload, game);
      const spoilerDates = sp.enabled ? await dataLoader.getSpoilerDates() : {};
      const results = [];

      if (category === 'all' || category === 'personas') {
        const personas = await dataLoader.getPersonas(game, { aigis });
        const owned = ownedSetFor(vault?.payload, game, aigis);
        for (const [name, p] of Object.entries(personas)) {
          if (matches(name) || matches(fusionArcana(p))) {
            results.push({ type: 'persona', name, arcana: fusionArcana(p), level: fusionLevel(p), owned: owned.has(name) });
          }
        }
      }
      if (category === 'all' || category === 'enemies') {
        const enemies = await dataLoader.getEnemies(game, game === 'p3r' ? { aigis } : undefined);
        for (const e of enemies) {
          if (matches(e.name) || matches(e.area || e.location)) {
            const hidden = hidesBoss({ enabled: sp.enabled, gameId: game, name: e.name, currentDate: sp.currentDate, spoilerDates });
            results.push({ type: 'enemy', name: hidden ? '[Spoiler Boss]' : e.name, level: e.level, area: hidden ? 'Concealed until in-game date' : (e.area || e.location || '') });
          }
        }
      }
      if (category === 'all' || category === 'skills') {
        const skills = await dataLoader.getSkills(game);
        for (const s of skills) {
          const effect = s.effect || s.description || '';
          if (matches(s.name) || matches(effect)) {
            const hidden = hidesSpoilerText({ enabled: sp.enabled, gameId: game, text: `${s.name} ${effect}`, currentDate: sp.currentDate, spoilerDates });
            results.push({
              type: 'skill',
              name: hidden ? '[Spoiler Skill]' : s.name,
              element: s.element || s.type || '',
              cost: s.cost || '',
              effect: hidden ? 'Concealed by No Spoilers Mode until late-game story progress.' : effect
            });
          }
        }
      }
      if (category === 'all' || category === 'items') {
        const items = await dataLoader.getItems(game);
        for (const i of items) {
          const effect = i.effect || i.description || '';
          if (matches(i.name) || matches(effect)) {
            const hidden = hidesSpoilerText({ enabled: sp.enabled, gameId: game, text: `${i.name} ${effect}`, currentDate: sp.currentDate, spoilerDates });
            results.push({
              type: 'item',
              name: hidden ? '[Spoiler Item]' : i.name,
              category: i.category || '',
              effect: hidden ? 'Concealed by No Spoilers Mode until late-game story progress.' : effect
            });
          }
        }
      }
      if ((category === 'all' || category === 'links') && !aigis) {
        const links = await dataLoader.getSocialLinks(game);
        for (const arcana of Object.keys(links || {})) {
          const route = vault?.payload?.preferences?.p3p_protagonist === 'FEMC' ? 'femc' : 'male';
          const character = (game === 'p3p' ? P3P_LINK_CHARACTERS[route] : LINK_CHARACTERS[game])?.[arcana];
          if (matches(arcana) || (character && matches(character))) {
            const hidden = hidesLink({ enabled: sp.enabled, gameId: game, arcana, currentDate: sp.currentDate, spoilerDates });
            results.push({ type: 'social_link', arcana: hidden ? '[Spoiler Link]' : arcana, ...(character && !hidden ? { character } : {}) });
          }
        }
      }
      if (category === 'all' || category === 'requests') {
        const reqs = await dataLoader.getRequests(game, { aigis });
        for (const r of reqs) {
          if (matches(r.name) || matches(r.target || r.description || r.remarks)) {
            results.push({ type: 'request', name: r.name, available: r.available || '', reward: r.reward || '' });
          }
        }
      }

      if (category === 'all' || category === 'dungeons') {
        for (const d of await dataLoader.getDungeons(game)) {
          // Areas and pick-ups count too, so "Nightwatch Armor" finds the room it is in
          const areas = d.steps.filter(s => matches(s.title) || (s.loot || []).some(x => matches(x.what))).map(s => s.title);
          const named = DungeonGuide.find([d], args.query).length > 0;
          if (Boolean(d.aigis) !== aigis || (!named && !areas.length)) continue;
          const hidden = hidesDungeon(sp, game, d, spoilerDates);
          results.push(hidden
            ? { type: 'dungeon', name: '[Spoiler Dungeon]' }
            : { type: 'dungeon', name: d.name, ...(d.opens ? { opens: d.opens } : {}), ...(areas.length ? { areas: areas.slice(0, 5) } : {}) });
        }
      }

      // Names first: exact, then starting with the query, then containing it. Text matches come last.
      const score = r => {
        const name = normText(r.name || r.character || r.arcana);
        const best = [q, rawQ].map(t => name === t ? 0 : name.startsWith(t) ? 1 : name.split(/[^a-z0-9]+/).includes(t) ? 2 : name.includes(t) ? 3 : 4);
        return Math.min(...best);
      };
      const ranked = results.map((r, i) => ({ r, i, s: score(r) })).sort((a, b) => a.s - b.s || a.i - b.i).map(x => x.r);

      const aigisLinksNote = aigis && category === 'links'
        ? 'Persona 3 Reload: Episode Aigis does not have Social Links (the epilogue takes place on a single looping day, 3/31). Omit aigis: true to search base Persona 3 Reload Social Links.'
        : null;

      return {
        game,
        query: args.query,
        resolvedQuery: resolvedQuery !== args.query ? resolvedQuery : undefined,
        total: results.length,
        ...(aigisLinksNote ? { note: aigisLinksNote } : /\bendings?\b/i.test(args.query) ? { note: 'For how to get an ending, call get_dungeon_or_ending with topic "ending".' } : {}),
        ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
        results: ranked.slice(0, limit)
      };
    },

    async get_persona(args, ctx) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const aigisWarn = aigisWarningsFor(game, args.aigis);
      const personas = await dataLoader.getPersonas(game, { aigis });
      const lookup = findNamed(personas, args.name);
      const found = lookup.hit;
      if (!found) return { error: `Persona "${args.name}" not found in ${GAME_LABELS[game]}.` };
      const vault = await loadVaultContext(args, ctx);
      const owned = ownedSetFor(vault?.payload, game, aigis).has(found.name);
      const formattedSkills = {};
      for (const [skillName, rawLv] of Object.entries(found.skills || {})) {
        const num = Number(rawLv);
        formattedSkills[skillName] = Number.isFinite(num) && num >= 100 ? 'Special' : rawLv;
      }
      return {
        game,
        name: found.name,
        ...partialMatchFields(lookup, args.name, 'Persona', game),
        arcana: fusionArcana(found),
        level: fusionLevel(found),
        owned,
        isDlc: isDlcPersona(found),
        summonCostYen: estimatePersonaCost(fusionLevel(found)),
        stats: found.stats || null,
        affinities: decodeResists(game, found.resists),
        inheritance: inheritanceText(game, found.inherits),
        heartItem: found.heart || null,
        itemization: found.item || found.itemr ? { normal: found.item || null, alarm: found.itemr || null } : null,
        skills: formattedSkills,
        image: (await images()).persona(found.name),
        ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
        ...buildTrace({
          game,
          aigis,
          method: 'direct_compendium_lookup',
          kind: 'database_fact',
          optimality: 'not_applicable',
          dataSources: ['personas']
        })
      };
    },

    async fuse_personas(args, ctx) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const aigisWarn = aigisWarningsFor(game, args.aigis);
      const vault = await loadVaultContext(args, ctx);
      const owned = ownedSetFor(vault?.payload, game, aigis);
      const effectiveIncludeDlc = resolveIncludeDlc({ includeDlc: args.includeDlc, vault });
      const pinned = [args.target, args.from, ...asList(args.ingredients)].filter(Boolean);
      const fullIdx = await getFusionIndex(game, { aigis, includeDlc: true });
      const resolvedPinned = pinned.map(n => findByName(fullIdx.personaMap, n)?.name || n);
      const idx = effectiveIncludeDlc
        ? fullIdx
        : await getFusionIndex(game, { aigis, includeDlc: false, ownedSet: owned, pinnedNames: resolvedPinned });
      const limit = clampLimit(args.limit, 8, 25);
      const maxLevel = Number(args.maxLevel) || 99;

      if (args.craftableFromOwned) {
        const trace = buildTrace({
          game, aigis, method: 'exhaustive_owned_pairs_and_specials',
          kind: 'deterministic_calculation', optimality: 'exact',
          includeDlc: effectiveIncludeDlc, usesCostEstimate: true,
          dataSources: ['personas', 'fusion_chart', 'special_fusions']
        });
        if (owned.size < 2) {
          return {
            game,
            mode: 'craftable_from_owned',
            includeDlc: effectiveIncludeDlc,
            ownedCount: owned.size,
            craftable: [],
            note: 'Register at least 2 Personas in your Vault (via update_progress) to see what you can fuse right now.',
            ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
            ...trace
          };
        }
        const craftable = calcCraftableFromOwned(idx, owned, { maxLevel, limit });
        return {
          game,
          mode: 'craftable_from_owned',
          includeDlc: effectiveIncludeDlc,
          ownedCount: owned.size,
          maxLevel,
          ...(aigis ? { note: 'Episode Aigis craftableFromOwned reads your Episode Aigis compendium, or your main P3R one if you have saved none for Episode Aigis.' } : {}),
          ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
          totalShown: craftable.length,
          craftable,
          ...trace
        };
      }

      if (args.from) {
        const found = findByName(idx.personaMap, args.from);
        if (!found) return { error: `Persona "${args.from}" not found in ${GAME_LABELS[game]}.` };
        const outputs = calcForwardFusionsFrom(idx, found.name, { owned, limit });
        return {
          game, mode: 'forward_from', includeDlc: effectiveIncludeDlc, source: found.name,
          totalShown: outputs.length, fusions: outputs,
          ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
          ...buildTrace({
            game, aigis, method: 'exhaustive_forward_partners',
            kind: 'deterministic_calculation', optimality: 'exact',
            includeDlc: effectiveIncludeDlc, usesCostEstimate: true,
            dataSources: ['personas', 'fusion_chart', 'special_fusions']
          })
        };
      }

      if (Array.isArray(args.ingredients) && args.ingredients.length >= 2) {
        const unknown = args.ingredients.filter(n => !findByName(idx.personaMap, n));
        if (unknown.length) return { error: `Not in ${GAME_LABELS[game]}${effectiveIncludeDlc ? '' : ' without DLC'}: ${unknown.join(', ')}.` };
        const resolved = args.ingredients.map(n => findByName(idx.personaMap, n).name);
        const result = fuseForward(idx, resolved);
        const trace = buildTrace({
          game, aigis, method: 'forward_fusion_formula',
          kind: 'deterministic_calculation', optimality: 'exact',
          includeDlc: effectiveIncludeDlc,
          dataSources: ['personas', 'fusion_chart', 'special_fusions']
        });
        if (!result) return { game, mode: 'forward', includeDlc: effectiveIncludeDlc, ingredients: resolved, result: null, note: 'No valid fusion result for these ingredients.', ...(aigisWarn.length ? { warnings: aigisWarn } : {}), ...trace };
        return {
          game,
          mode: 'forward',
          includeDlc: effectiveIncludeDlc,
          ingredients: resolved,
          result: {
            name: result.name,
            arcana: fusionArcana(result.data),
            level: fusionLevel(result.data),
            isSpecial: result.isSpecial,
            isDlc: isDlcPersona(result.data),
            affinities: decodeResists(game, result.data.resists)
          },
          ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
          ...trace
        };
      }

      if (args.target) {
        const found = findByName(idx.personaMap, args.target);
        if (!found) return { error: `Persona "${args.target}" not found in ${GAME_LABELS[game]}.` };
        if (args.buildTree) {
          const tree = buildFusionTree(idx, found.name, { owned, maxDepth: 2, maxLevel });
          return {
            game, mode: 'tree', includeDlc: effectiveIncludeDlc, target: found.name, maxLevel, tree,
            ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
            ...buildTrace({
              game, aigis, method: 'owned_aware_fusion_tree',
              kind: 'bounded_optimization', optimality: 'exact_within_depth_and_beam',
              bounds: { maxDepth: 2, candidatesPerNode: 6, maxLevel },
              includeDlc: effectiveIncludeDlc, usesCostEstimate: true,
              dataSources: ['personas', 'fusion_chart', 'special_fusions']
            })
          };
        }
        let recipes = calcFusionRecipes(idx, found.name);
        const totalBeforeOwnedFilter = recipes.length;
        const usedTriangle = Boolean(args.includeTriangle && !idx.isTriangular);
        if (usedTriangle) {
          recipes = [...recipes, ...calcTriangleRecipes(idx, found.name, 40)];
        }
        if (args.ownedOnly) {
          recipes = recipes.filter(r => r.every(ing => owned.has(ing.name)));
        }
        const oopCost = r => r.reduce((sum, ing) => sum + (owned.has(ing.name) ? 0 : estimatePersonaCost(fusionLevel(ing.data))), 0);
        recipes = [...recipes].sort((a, b) => oopCost(a) - oopCost(b) || getRecipeTotalCost(a) - getRecipeTotalCost(b));

        let diagnostics = null;
        if (recipes.length === 0) {
          const constraintsTriggered = [];
          const suggestions = [];
          if (args.ownedOnly && totalBeforeOwnedFilter > 0) {
            constraintsTriggered.push(`ownedOnly is true with ${owned.size} registered Persona(s); none of the ${totalBeforeOwnedFilter} recipe(s) for ${found.name} use only owned ingredients.`);
            suggestions.push('Pass ownedOnly: false to view all recipes ranked by lowest out-of-pocket cost.');
          } else if (!effectiveIncludeDlc && calcFusionRecipes(fullIdx, found.name).length > 0) {
            constraintsTriggered.push(`includeDlc is false, filtering out recipes that depend on DLC ingredients for ${found.name}.`);
            suggestions.push('Pass includeDlc: true if DLC Personas are owned.');
          } else {
            constraintsTriggered.push(`${found.name} has no fusion recipes in ${GAME_LABELS[game]} (base-only, starter, or Treasure Demon obtained by negotiation/capture).`);
            suggestions.push(`Call get_persona(game: "${game}", name: "${found.name}") to inspect its stats and unlock notes.`);
          }
          diagnostics = { status: 'no_recipes_found', constraintsTriggered, suggestions };
        }

        return {
          game,
          mode: 'reverse',
          includeDlc: effectiveIncludeDlc,
          target: found.name,
          isSpecial: Boolean(idx.specialData[found.name]?.length),
          isTreasureDemon: idx.gemNames.has(found.name),
          totalRecipes: recipes.length,
          recipes: recipes.slice(0, limit).map(r => ({
            ingredients: r.map(ing => ({ name: ing.name, level: fusionLevel(ing.data), owned: owned.has(ing.name), isDlc: isDlcPersona(ing.data) })),
            costYen: getRecipeTotalCost(r),
            outOfPocketCostYen: oopCost(r),
            requiredDlc: [...new Set([
              ...(isDlcPersona(found) ? [found.name] : []),
              ...r.filter(ing => isDlcPersona(ing.data)).map(ing => ing.name)
            ])].sort()
          })),
          ...(diagnostics ? { diagnostics } : {}),
          ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
          ...buildTrace({
            game, aigis,
            method: usedTriangle ? 'reverse_pairs_and_capped_triangle' : 'exhaustive_reverse_recipes',
            kind: usedTriangle ? 'bounded_optimization' : 'deterministic_calculation',
            optimality: usedTriangle ? 'exact_within_depth_and_beam' : 'exact',
            ...(usedTriangle ? { bounds: { triangleCap: 40 } } : {}),
            includeDlc: effectiveIncludeDlc,
            usesCostEstimate: true,
            dataSources: ['personas', 'fusion_chart', 'special_fusions']
          })
        };
      }

      return { error: 'Provide "ingredients", "target", "from", or "craftableFromOwned: true".' };
    },

    async find_fusion_path(args, ctx) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const aigisWarn = aigisWarningsFor(game, args.aigis);
      const vault = await loadVaultContext(args, ctx);
      const owned = ownedSetFor(vault?.payload, game, aigis);
      const effectiveIncludeDlc = resolveIncludeDlc({ includeDlc: args.includeDlc, vault });
      const fullIdx = await getFusionIndex(game, { aigis, includeDlc: true });
      const start = findByName(fullIdx.personaMap, args.from);
      const goal = findByName(fullIdx.personaMap, args.to);
      if (!start) return { error: `Unknown starting Persona "${args.from}" in ${GAME_LABELS[game]}.` };
      if (!goal) return { error: `Unknown target Persona "${args.to}" in ${GAME_LABELS[game]}.` };

      const idx = effectiveIncludeDlc
        ? fullIdx
        : await getFusionIndex(game, { aigis, includeDlc: false, ownedSet: owned, pinnedNames: [start.name, goal.name] });

      const res = findFusionPaths({
        fusionIndex: idx,
        fromName: start.name,
        toName: goal.name,
        maxSteps: args.maxSteps ?? 4,
        includeDlc: effectiveIncludeDlc,
        ownedOnly: Boolean(args.ownedOnly),
        playerLevel: args.playerLevel ?? 99,
        vault,
        ownedSet: owned,
        limit: args.limit ?? 3
      });
      return aigisWarn.length && !res.error ? { ...res, warnings: aigisWarn } : res;
    },

    async plan_skill_route(args, ctx) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const aigisWarn = aigisWarningsFor(game, args.aigis);
      const allowAlarm = game === 'p5r' && args.allowAlarm !== false;
      const vault = await loadVaultContext(args, ctx);
      const owned = ownedSetFor(vault?.payload, game, aigis);
      const effectiveIncludeDlc = resolveIncludeDlc({ includeDlc: args.includeDlc, vault });
      const fullIdx = await getFusionIndex(game, { aigis, includeDlc: true });
      const target = findByName(fullIdx.personaMap, args.target);
      if (!target) return { error: `Persona "${args.target}" not found in ${GAME_LABELS[game]}.` };
      const idx = effectiveIncludeDlc
        ? fullIdx
        : await getFusionIndex(game, { aigis, includeDlc: false, ownedSet: owned, pinnedNames: [target.name] });
      const skillsList = await dataLoader.getSkills(game);
      const plan = planSkills({
        fusionIndex: idx,
        skillsList,
        targetName: target.name,
        skillNames: args.skills,
        owned,
        level: Number(args.playerLevel) || 0,
        allowAlarm,
        includeDlc: effectiveIncludeDlc,
        limit: clampLimit(args.limit, 5, 15)
      });
      if (!plan) return { error: 'Could not build skill plan; provide at least 1 valid skill.' };
      return {
        game,
        includeDlc: effectiveIncludeDlc,
        allowAlarm,
        target: plan.targetName,
        targetInheritance: plan.targetInheritance,
        inheritanceAudit: plan.inheritanceAudit,
        naturalSkills: plan.naturalSkills,
        planned: plan.planned,
        notPlanned: plan.notPlanned,
        blocked: plan.blocked,
        unlearned: plan.unlearned,
        optimalPlans: plan.optimalPlans,
        ...(plan.diagnostics ? { diagnostics: plan.diagnostics } : {}),
        itemizers: plan.itemizers,
        unlocks: plan.unlocks,
        totalRoutes: plan.totalRoutes,
        routes: plan.routes.map(r => ({
          route: r.key,
          fusions: r.fusions,
          costYen: r.cost,
          outOfPocketCostYen: r.outOfPocketCostYen,
          requiredDlc: r.requiredDlc,
          maxLevel: r.level,
          needsLevel: r.needsLevel,
          missing: r.missing
        })),
        ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
        ...buildTrace({
          game,
          aigis,
          method: 'hybrid_fusion_and_skill_card_optimizer',
          kind: 'bounded_optimization',
          optimality: 'exact_within_depth_and_beam',
          bounds: {
            maxPlannedSkills: 4,
            fusionMaxDepth: 2,
            intermediateCarrierBeam: 4,
            fusionCardSplitsEvaluated: 1 << plan.planned.length,
            allowAlarm,
            playerLevelCap: Number(args.playerLevel) || 99
          },
          includeDlc: effectiveIncludeDlc,
          usesCostEstimate: true,
          dataSources: ['personas', 'skills', 'fusion_chart', 'special_fusions'],
          notes: [
            game === 'p5r'
              ? 'optimalPlans accounts for owned Vault Personas (first copy ¥0), duplicate-material re-summon costs, Electric Chair vs Fusion Alarm itemizers, and blocked inheritance bypassed by Skill Cards.'
              : 'optimalPlans accounts for owned Vault Personas (first copy ¥0), duplicate-material re-summon costs, Skill Card itemizers where available, and blocked inheritance bypassed by Skill Cards.'
          ]
        })
      };
    },

    async get_enemy_or_boss(args, ctx) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const aigisWarn = aigisWarningsFor(game, args.aigis);
      const [enemies, bossGuides, vault, spoilerDates] = await Promise.all([
        dataLoader.getEnemies(game, game === 'p3r' ? { aigis } : undefined),
        aigis ? Promise.resolve([]) : dataLoader.getBossGuides(game),
        loadVaultContext(args, ctx),
        dataLoader.getSpoilerDates()
      ]);
      const sp = spoilerSettings(vault?.payload, game, Boolean(args.revealSpoilers));
      const fight = findFight(enemies, bossGuides, args.name, { area: args.area });
      const { enemy, guide } = fight;
      if (!enemy && !guide) {
        if (game === 'p3r' && !aigis) {
          const aigisEnemies = await dataLoader.getEnemies('p3r', { aigis: true });
          const aigisMatch = findFight(aigisEnemies, [], args.name).enemy;
          if (aigisMatch) {
            if (hidesBoss({ enabled: sp.enabled, gameId: game, name: aigisMatch.name, currentDate: sp.currentDate, spoilerDates })) {
              return {
                game,
                spoilerHidden: true,
                message: `This boss is concealed by No Spoilers Mode (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.`
              };
            }
            return {
              game,
              error: `"${aigisMatch.name}" is an Episode Aigis (The Answer) enemy/boss. Pass aigis: true to view.`
            };
          }
        }
        return { error: `Enemy or boss "${args.name}" not found in ${GAME_LABELS[game]}.` };
      }

      const enemyHidden = enemy && hidesBoss({ enabled: sp.enabled, gameId: game, name: enemy.name, currentDate: sp.currentDate, spoilerDates });
      const guideHidden = guide && hidesBossGuide({ enabled: sp.enabled, gameId: game, title: guide.name, currentDate: sp.currentDate, spoilerDates });
      if (enemyHidden || (!enemy && guideHidden)) {
        return {
          game,
          spoilerHidden: true,
          message: `This boss is concealed by No Spoilers Mode (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.`
        };
      }

      const art = await images();
      return {
        game,
        image: art.enemy({ names: [enemy?.name, guide && !guideHidden ? guide.name : null], personaName: enemy?.persona_name, gameId: game }),
        enemy: enemy ? {
          name: enemy.name,
          arcana: enemy.arcana || '',
          level: enemy.level,
          hp: enemy.hp,
          sp: enemy.sp,
          area: enemy.area || enemy.location || '',
          affinities: decodeEnemyResists(game, enemy.resists),
          skills: enemy.skills || [],
          ...enemyForms(game, enemy),
          drops: enemy.drops || enemy.drop || null
        } : null,
        bossGuide: guide && !guideHidden ? {
          name: guide.name,
          level: guide.level,
          location: guide.location,
          weaknesses: guide.weaknesses,
          resistances: guide.resistances,
          party: guide.party || null,
          strategy: guide.strategy,
          buildPrep: guide.buildPrep || null,
          ...(guide.prep ? { prepChecklist: guide.prep } : {})
        } : null,
        ...fightMatchFields(fight, args.name, game),
        ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
        ...buildTrace({
          game,
          aigis,
          method: 'direct_enemy_and_boss_guide_lookup',
          kind: 'database_fact',
          optimality: 'not_applicable',
          dataSources: [enemy ? 'enemies' : null, guide && !guideHidden ? 'boss_guides' : null].filter(Boolean)
        })
      };
    },

    async get_social_link(args, ctx) {
      const game = requireGame(args.game);
      const femcWarn = femcWarningsFor(game, args.femc);
      const [vault, spoilerDates] = await Promise.all([
        loadVaultContext(args, ctx),
        dataLoader.getSpoilerDates()
      ]);
      const femc = game === 'p3p'
        ? (typeof args.femc === 'boolean' ? args.femc : vault?.payload?.preferences?.p3p_protagonist === 'FEMC')
        : false;
      const links = await dataLoader.getSocialLinks(game, { femc });
      const sp = spoilerSettings(vault?.payload, game, Boolean(args.revealSpoilers));
      const asked = typeof args.arcanaOrName === 'string' ? args.arcanaOrName.trim() : '';
      if (!asked) return { game, error: 'Pass arcanaOrName: an Arcana such as "Chariot", or a character name.' };
      // "EXTRA:" entries in the data are side activities, not Social Links
      const entries = Object.entries(links || {}).filter(([arcana]) => !/^EXTRA:/i.test(arcana));
      const found = resolveLinkQuery(game, femc, asked, entries.map(([arcana]) => arcana));
      if (found?.error) return { game, ...(game === 'p3p' ? { route: femc ? 'FeMC' : 'Male' } : {}), error: found.error };
      const match = found && entries.find(([arcana]) => arcana === found.arcana);
      if (!match) return { error: `Social Link / Confidant "${asked.slice(0, 80)}" not found in ${GAME_LABELS[game]}.` };

      const [arcana, data] = match;
      const character = game === 'p3p' ? (P3P_LINK_CHARACTERS[femc ? 'femc' : 'male'][arcana] || undefined) : undefined;
      // The words fitted more than one link: the first is answered, the rest are named so the player can ask again
      const otherMatches = found.others
        .filter(o => !hidesLink({ enabled: sp.enabled, gameId: game, arcana: o.arcana, characterName: game === 'p3p' ? o.character || '' : '', currentDate: sp.currentDate, spoilerDates, femc }))
        .map(o => ({ arcana: o.arcana, ...(o.character ? { character: o.character } : {}) }));
      const ambiguity = otherMatches.length
        ? { otherMatches, note: `"${asked.slice(0, 80)}" also fits ${otherMatches.map(o => o.arcana).join(', ')}. Ask by the full Arcana name to see another one.` }
        : {};
      if (hidesLink({ enabled: sp.enabled, gameId: game, arcana, characterName: character || '', currentDate: sp.currentDate, spoilerDates, femc })) {
        return {
          game,
          ...(game === 'p3p' ? { route: femc ? 'FeMC' : 'Male' } : {}),
          spoilerHidden: true,
          ...(femcWarn.length ? { warnings: femcWarn } : {}),
          message: `This Social Link is concealed by No Spoilers Mode (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.`
        };
      }

      const savedRank = vault?.payload?.socialLinkRanks?.[linkKey(game, arcana, femc)] || 0;
      const rankCutoff = hiddenRankCutoff({ enabled: sp.enabled, gameId: game, arcana, currentDate: sp.currentDate, femc });
      const stats = await dataLoader.getSocialStats(game, { femc });
      const shownStats = { needs: SocialStats.needsOf(stats, arcana).filter(n => !rankCutoff || n.rank < rankCutoff.minHiddenRank) };
      const nextStatNeed = SocialStats.nextNeed(shownStats, vault?.payload?.socialStats, game, arcana, savedRankOf(vault?.payload, game, arcana, femc));
      const statFields = needs => ({
        ...(needs.length ? { statNeeds: needs.map(({ rank, stat, level }) => ({ rank, stat, level, levelName: stats.stats.find(s => s.name === stat)?.levels[level - 1] })) } : {}),
        ...(nextStatNeed ? { nextStatNeed } : {})
      });
      const rankNumOfKey = k => {
        const m = /^Rank\s*(\d+)\b/i.exec(k);
        return m ? Number(m[1]) : null;
      };

      const filterLateRanks = obj => {
        if (!rankCutoff || !obj || typeof obj !== 'object') return obj;
        const copy = { ...obj };
        if (copy['Rank Up Progression'] && typeof copy['Rank Up Progression'] === 'object') {
          const kept = {};
          for (const [k, v] of Object.entries(copy['Rank Up Progression'])) {
            const rn = rankNumOfKey(k);
            if (rn !== null && rn >= rankCutoff.minHiddenRank) continue;
            kept[k] = v;
          }
          copy['Rank Up Progression'] = kept;
        }
        return copy;
      };

      const p3pMeta = game === 'p3p'
        ? { route: femc ? 'FeMC' : 'Male', ...(character ? { character } : {}) }
        : (found.character ? { character: found.character } : {});

      if (args.rank !== undefined && args.rank !== null && args.rank !== '' && data && typeof data === 'object') {
        const reqRank = Number(args.rank);
        if (!Number.isInteger(reqRank) || reqRank < 1 || reqRank > 10) {
          return {
            game,
            ...p3pMeta,
            arcana,
            error: `Invalid rank "${args.rank}". Social Link / Confidant rank must be an integer between 1 and 10.`
          };
        }
        if (rankCutoff && reqRank >= rankCutoff.minHiddenRank) {
          return {
            game,
            ...p3pMeta,
            arcana,
            requestedRank: reqRank,
            spoilerHidden: true,
            ...(femcWarn.length ? { warnings: femcWarn } : {}),
            message: `${arcana} Ranks ${rankCutoff.minHiddenRank}-10 are concealed by No Spoilers Mode until ${rankCutoff.unlockDate} (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.`
          };
        }
        const rankSource = (data['Rank Up Progression'] && typeof data['Rank Up Progression'] === 'object')
          ? data['Rank Up Progression']
          : data;
        const rankRe = new RegExp(`^Rank\\s*${reqRank}\\b(?!\\s*[–-]\\s*\\d)`, 'i');
        let matchedEntries = Object.entries(rankSource).filter(([k]) => rankRe.test(k));
        if (!matchedEntries.length) {
          matchedEntries = Object.entries(rankSource).filter(([k]) => {
            const rm = /^Rank\s*(\d+)\s*[–-]\s*(\d+)\b/i.exec(k);
            return rm && reqRank >= Number(rm[1]) && reqRank <= Number(rm[2]);
          });
        }
        let details = null;
        if (matchedEntries.length) {
          details = Object.fromEntries(matchedEntries);
        } else if (reqRank === 1) {
          details = {
            automatic: true,
            note: 'Rank 1 unlocks automatically when starting this Social Link / Confidant.',
            ...(data.Details ? { unlockDetails: data.Details } : {})
          };
        }
        return {
          game,
          ...p3pMeta,
          arcana,
          savedRank,
          requestedRank: reqRank,
          ...statFields(shownStats.needs.filter(n => n.rank === reqRank)),
          details,
          ...ambiguity,
          ...(femcWarn.length ? { warnings: femcWarn } : {})
        };
      }

      const safeData = filterLateRanks(data);
      return {
        game,
        ...p3pMeta,
        arcana,
        savedRank,
        ...statFields(shownStats.needs),
        ...ambiguity,
        ...(rankCutoff ? { spoilerNote: `Ranks ${rankCutoff.minHiddenRank}-10 are concealed by No Spoilers Mode until ${rankCutoff.unlockDate}. Pass revealSpoilers: true to view.` } : {}),
        ...(femcWarn.length ? { warnings: femcWarn } : {}),
        ranks: Object.keys(safeData?.['Rank Up Progression'] || safeData || {}),
        data: safeData
      };
    },

    async get_dungeon_or_ending(args, ctx) {
      const game = requireGame(args.game);
      if (args.topic !== 'dungeon' && args.topic !== 'ending') return { game, error: 'topic must be "dungeon" or "ending".' };
      const vault = await loadVaultContext(args, ctx);
      const sp = spoilerSettings(vault?.payload, game, Boolean(args.revealSpoilers));
      const spoilerDates = sp.enabled ? await dataLoader.getSpoilerDates() : {};
      const common = { game, args, sp, payload: vault?.payload, spoilerDates };
      const answer = args.topic === 'ending'
        ? endingAnswer({ ...common, endings: await dataLoader.getEndings(game) })
        : dungeonAnswer({ ...common, dungeons: await dataLoader.getDungeons(game), enemies: await dataLoader.getEnemies(game) });
      return answer.error || answer.spoilerHidden ? answer : {
        ...answer,
        ...buildTrace({ game, method: `${args.topic}_guide_lookup`, dataSources: args.topic === 'ending' ? ['endings'] : ['dungeons', 'enemies'] })
      };
    },

    async get_classroom_answer(args) {
      const game = requireGame(args.game);
      const dateErr = validateDateInput(args.date, game, 'Pass a single M/D date (e.g. "6/8") or omit date and use query.');
      if (dateErr) return dateErr;
      const [questions, crosswords, tvQuizzes] = await Promise.all([
        dataLoader.getClassroom(game),
        dataLoader.getCrosswords(game),
        dataLoader.getTvQuizzes(game)
      ]);
      const limit = clampLimit(args.limit, 8, 25);
      const date = args.date ? DayPlanner.normalize(args.date) : null;
      const q = normText(args.query);

      const matchedQ = questions.filter(row => {
        if (date && DayPlanner.normalize(row.Date) !== date) return false;
        if (q
          && !normText(row.Question).includes(q)
          && !normText(row.Answer).includes(q)
          && !normText(row.Date).includes(q)
          && !normText(row.Month).includes(q)
          && !normText(row.Type).includes(q)
          && !(q === 'exams' && normText(row.Type).includes('exam'))) return false;
        return true;
      }).slice(0, limit);

      const matchedC = crosswords.filter(c => {
        if (date && DayPlanner.normalize(c.date) !== date) return false;
        if (q
          && !normText(c.clue).includes(q)
          && !normText(c.answer).includes(q)
          && !normText(c.date).includes(q)
          && !normText(DayPlanner.monthName(c.date)).includes(q)) return false;
        return true;
      }).slice(0, limit);

      const matchedTv = tvQuizzes.filter(t => {
        if (date && DayPlanner.normalize(t.date) !== date) return false;
        if (q
          && !normText(t.question).includes(q)
          && !normText(t.answer).includes(q)
          && !normText(t.date).includes(q)
          && !normText(DayPlanner.monthName(t.date)).includes(q)
          && !(t.alsoWorded || []).some(w => normText(w).includes(q))) return false;
        return true;
      }).slice(0, limit);

      return {
        game, date, query: args.query || null, classroom: matchedQ, crosswords: matchedC,
        ...(tvQuizzes.length ? { tvQuizzes: matchedTv } : {})
      };
    },

    async get_shop_or_item(args) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const aigisWarn = aigisWarningsFor(game, args.aigis);
      let items = await dataLoader.getItems(game, { aigis });
      if (game === 'p3r') {
        items = items.filter(i => {
          const isMetis = /\bFor Metis\b/i.test(i.effect || i.description || '') || /\(Metis\)/i.test(i.name || '');
          if (!aigis && isMetis) return false;
          if (aigis && /\bFor Protagonist\b/i.test(i.effect || i.description || '')) return false;
          return true;
        });
      }
      const limit = clampLimit(args.limit, 10, 25);

      if (args.shop) {
        const guides = Shops.guide(game, items);
        const sq = normText(args.shop);
        const shop = guides.find(g => normText(g.shop).includes(sq) || normText(g.title).includes(sq));
        if (!shop) return { error: `Shop "${args.shop}" not found. Available: ${guides.map(g => g.title).join(', ') || 'None'}` };
        const q = normText(args.query);
        const entries = shop.groups.flatMap(g => g.entries.map(e => ({
          group: g.title,
          name: cleanItemName(e.item.name),
          category: e.item.category,
          price: e.item.price,
          effect: cleanItemEffect(e.item.effect || e.item.description),
          needs: (e.needs || []).map(n => ({ ...n, from: cleanLocationText(n.from) }))
        }))).filter(e => !q || normText(e.name).includes(q) || e.needs.some(n => normText(n.name).includes(q)));
        return {
          game: aigis ? 'p3r_aigis' : game,
          shop: shop.title,
          note: shop.note,
          ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
          total: entries.length,
          items: entries.slice(0, limit)
        };
      }

      const filtered = ItemFilters.apply(items, { category: args.category || null });
      const q = normText(args.query);
      const matched = q
        ? filtered.filter(i => normText(cleanItemName(i.name)).includes(q) || normText(cleanItemEffect(i.effect || i.description)).includes(q))
        : filtered;
      const uses = Shops.uses(game, items);

      return {
        game: aigis ? 'p3r_aigis' : game,
        ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
        total: matched.length,
        availableShops: Shops.SHOPS[game] || [],
        items: matched.slice(0, limit).map(i => ({
          name: cleanItemName(i.name),
          category: i.category,
          price: i.price || '',
          effect: cleanItemEffect(i.effect || i.description),
          location: cleanLocationText(i.location),
          tradeUses: uses[i.name] || []
        }))
      };
    },

    async get_today_plan(args, ctx) {
      const game = requireGame(args.game);
      const femcWarn = femcWarningsFor(game, args.femc);
      const dateErr = validateDateInput(args.date, game, 'Pass a single M/D date (e.g. "6/8"); the response automatically includes upcoming events.');
      if (dateErr) return dateErr;
      const vault = await loadVaultContext(args, ctx);
      const date = DayPlanner.normalize(args.date || vault?.payload?.currentDays?.[game]);
      if (!date) {
        return {
          game,
          error: 'No date provided and no currentDay saved in Vault. Pass date (e.g. "5/10") or call update_progress first.'
        };
      }
      const sp = spoilerSettings(vault?.payload, game);
      const femc = game === 'p3p'
        ? (typeof args.femc === 'boolean' ? args.femc : vault?.payload?.preferences?.p3p_protagonist === 'FEMC')
        : false;
      const [months, questions, crosswords, deadlines, links, requests, spoilerDates, tvQuizzes, stats, dungeons] = await Promise.all([
        dataLoader.getDayGuides(game),
        dataLoader.getClassroom(game),
        dataLoader.getCrosswords(game),
        dataLoader.getLinkDeadlines(game),
        dataLoader.getSocialLinks(game, { femc }),
        dataLoader.getRequests(game),
        sp.enabled ? dataLoader.getSpoilerDates() : Promise.resolve({}),
        dataLoader.getTvQuizzes(game),
        dataLoader.getSocialStats(game, { femc }),
        dataLoader.getDungeons(game)
      ]);
      const filteredMonths = game === 'p3p'
        ? (months || []).map(m => ({
          ...m,
          days: (m.days || []).filter(d => {
            const t = String(d.title || '');
            if (!femc && /\(FeMC\)/i.test(t)) return false;
            if (femc && /\(Male\)/i.test(t)) return false;
            return true;
          })
        }))
        : months;
      const timeline = DayPlanner.buildTimeline(filteredMonths, questions, crosswords);
      const todayEntry = timeline.find(d => d.date === date) || { date, month: DayPlanner.monthName(date), guide: null, questions: [], crosswords: [] };
      const weekdayIdx = DayPlanner.weekday(game, date);
      const completed = Boolean(vault?.payload?.completedDayTasks?.includes(DayPlanner.dayKey(game, date)));
      const ranks = vault?.payload?.socialLinkRanks || {};
      const maxed = vault?.payload?.maxedSocialLinks || [];
      const pinned = vault?.payload?.pinnedSocialLinks || [];

      const rawAvailableLinks = LinkAvailability.forDay(game, todayEntry, timeline, links, {
        rankOf: arcana => (maxed.includes(linkKey(game, arcana, femc)) ? 10 : (ranks[linkKey(game, arcana, femc)] || 0)),
        isPinned: arcana => pinned.includes(linkKey(game, arcana, femc)),
        isHidden: arcana => hidesLink({ enabled: sp.enabled, gameId: game, arcana, currentDate: date, spoilerDates, femc }),
        deadlines,
        femc
      });
      const availableLinks = rawAvailableLinks.map(l => {
        const character = game === 'p3p' ? P3P_LINK_CHARACTERS[femc ? 'femc' : 'male'][l.arcana] : null;
        const statNeed = SocialStats.blockedToday(stats, vault?.payload?.socialStats, game, l.arcana, savedRankOf(vault?.payload, game, l.arcana, femc));
        return { ...l, ...(character ? { character } : {}), ...(statNeed ? { statNeed } : {}) };
      });
      const place = DungeonGuide.current(game, dungeons, date, new Set(vault?.payload?.dungeonSteps || []));

      const unlockingRequests = (requests || [])
        .filter(r => DayPlanner.parseRequestDate(r.available)?.date === date)
        .map(r => ({
          name: String(r.name || '')
            .replace(/\b\d{2}\.0(?=[A-Z])/g, '')
            .replace(/(?:^|[\s\u00a0]+)\[?sic\]?(?=\s|$|[.,;)])/gi, '')
            .replace(/\u00a0/g, ' ')
            .trim(),
          target: r.target || undefined,
          deadline: r.deadline || undefined,
          reward: r.reward ? String(r.reward).replace(/(x\d+)(?=[A-Z])/g, '$1, ') : undefined
        }));

      const warnings = LinkAvailability.deadlineWarnings(game, date, deadlines, ranks, maxed, { femc });
      const rawUpcoming = DayPlanner.upcoming(timeline, date);
      const upcoming = sp.enabled
        ? rawUpcoming.map(u => {
          const hidden = hidesUpcomingEvent({
            enabled: true,
            gameId: game,
            title: u.title || '',
            description: u.description || '',
            currentDate: date,
            spoilerDates
          });
          return hidden ? { ...u, title: '[Spoiler Event]', description: 'Concealed by No Spoilers Mode until in-game date.' } : u;
        })
        : rawUpcoming;

      const dateOrd = DayPlanner.ordinal(date);
      let calendarNote = null;
      if (game === 'p5' && dateOrd !== null && dateOrd > DayPlanner.ordinal('12/24')) {
        calendarNote = 'Vanilla Persona 5 ends on 12/24 (the January–February Third Semester calendar is exclusive to Persona 5 Royal; use game: "p5r").';
      } else if (game === 'p4' && dateOrd !== null && dateOrd > DayPlanner.ordinal('12/24') && dateOrd < DayPlanner.ordinal('3/20')) {
        calendarNote = 'Vanilla Persona 4 skips from December directly to 3/20 (the January–February winter term is exclusive to Persona 4 Golden; use game: "p4g").';
      }

      return {
        game,
        ...(game === 'p3p' ? { route: femc ? 'FeMC' : 'Male' } : {}),
        date,
        month: todayEntry.month,
        weekday: weekdayIdx !== null ? DayPlanner.WEEKDAYS[weekdayIdx] : null,
        completed,
        ...(calendarNote ? { note: calendarNote } : {}),
        guide: todayEntry.guide,
        ...(todayEntry.guide ? { freeTime: freeTimeFor(todayEntry.guide) } : {}),
        classroomAnswers: todayEntry.questions,
        crosswords: todayEntry.crosswords,
        ...(tvQuizzes.length ? { tvQuiz: tvQuizzes.find(t => DayPlanner.normalize(t.date) === date) || null } : {}),
        availableLinks,
        ...(place ? { dungeon: { name: place.dungeon.name, nextArea: place.next, areasDone: place.done, areasTotal: place.total, daysLeft: place.daysLeft ?? undefined } } : {}),
        unlockingRequests,
        upcoming,
        deadlineWarnings: warnings,
        ...(femcWarn.length ? { warnings: femcWarn } : {})
      };
    },

    async get_progress(args, ctx) {
      const vault = await loadVaultContext(args, ctx);
      if (!vault) {
        return {
          error: 'No Vault found. Create one via POST /api/v1/vault or call update_progress with createIfMissing: true.'
        };
      }
      if (args.game) {
        const game = requireGame(args.game);
        return { version: vault.version, ...vaultService.summarizeGame(vault.payload, game) };
      }
      const games = {};
      for (const g of VALID_GAMES) {
        const summary = vaultService.summarizeGame(vault.payload, g);
        if (summary.currentDay || summary.socialStats || summary.counts.ownedPersonas || summary.counts.linksStarted || summary.counts.daysCompleted || summary.counts.requestsCompleted) {
          games[g] = summary;
        }
      }
      return { version: vault.version, games };
    },

    async update_progress(args, ctx) {
      const game = requireGame(args.game);
      let vault = await loadVaultContext(args, ctx);
      let mintedSyncKey = null;
      if (!vault && (args.createIfMissing || ctx.autoCreateVault)) {
        const created = await vaultService.createVault();
        vault = created;
        mintedSyncKey = created.syncKey;
        if (ctx.platform && ctx.platformUserId) {
          await vaultService.linkPlatformToSyncKey(ctx.platform, ctx.platformUserId, created.syncKey);
        }
      }
      if (!vault) {
        return { error: 'No Vault Sync Key provided. Pass syncKey ("pc_...") or createIfMissing: true to start a new cloud save.' };
      }

      // Validate Social Link / Confidant Arcana keys and rank bounds (1-10) before persisting
      const warnings = [];
      const sanitizeLinkPatch = async (patchObj, targetGame) => {
        if (!patchObj || typeof patchObj !== 'object') return patchObj;
        if (!patchObj.setLinkRanks || typeof patchObj.setLinkRanks !== 'object') return patchObj;
        const [maleLinks, femcLinks] = await Promise.all([
          dataLoader.getSocialLinks(targetGame),
          targetGame === 'p3p' ? dataLoader.getSocialLinks(targetGame, { femc: true }) : Promise.resolve({})
        ]);
        // "EXTRA:" entries in the data are side activities without ranks
        const validKeys = [...new Set([...Object.keys(maleLinks || {}), ...Object.keys(femcLinks || {})])].filter(k => !/^EXTRA:/i.test(k));
        const femc = targetGame === 'p3p' && (patchObj.p3pProtagonist || vault.payload?.preferences?.p3p_protagonist) === 'FEMC';
        const cleaned = {};
        for (const [rawKey, rawRank] of Object.entries(patchObj.setLinkRanks)) {
          const stripped = String(rawKey || '').replace(new RegExp(`^${targetGame}_`, 'i'), '').trim();
          const found = resolveLinkQuery(targetGame, femc, stripped, validKeys);
          const rankNum = Number(rawRank);
          if (found?.others?.length) {
            warnings.push(`Ignored "${rawKey}": it fits more than one link in ${GAME_LABELS[targetGame]} (${[found.arcana, ...found.others.map(o => o.arcana)].join(', ')}). Name one of them.`);
            continue;
          }
          const canonical = found?.arcana;
          if (!canonical) {
            warnings.push(`Ignored unknown Arcana "${rawKey}" for ${GAME_LABELS[targetGame]}${found?.error ? ` (${found.error})` : ''}. Valid: ${validKeys.join(', ')}.`);
            continue;
          }
          if (!Number.isInteger(rankNum) || rankNum < 1 || rankNum > 10) {
            warnings.push(`Ignored out-of-range rank ${rawRank} for "${canonical}" (must be integer 1-10).`);
            continue;
          }
          cleaned[canonical] = rankNum;
        }
        return { ...patchObj, setLinkRanks: cleaned };
      };

      // Names are saved as the game spells them. An unknown one is reported, not saved.
      const sanitizeNames = async (patchObj, targetGame) => {
        if (!patchObj || typeof patchObj !== 'object') return patchObj;
        const episode = targetGame === 'p3r' && Boolean(patchObj.episodeAigis);
        const out = { ...patchObj };
        if (patchObj.episodeAigis && targetGame !== 'p3r') {
          // Saved as main-game progress, and the player is told
          out.episodeAigis = false;
          warnings.push(`episodeAigis: true only applies to Persona 3 Reload (p3r); ignored for ${GAME_LABELS[targetGame]}, so this was saved as main-game progress.`);
        }
        const keepKnown = (names, known, what) => names.flatMap(raw => {
          const hit = known.get(looseNorm(cleanWikiText(raw) || ''));
          if (!hit) warnings.push(`Not saved: no ${what} called "${raw}" in ${GAME_LABELS[targetGame]}${episode ? ' (Episode Aigis)' : ''}.`);
          return hit ? [hit] : [];
        });
        if (Array.isArray(patchObj.addOwnedPersonas)) {
          const known = new Map(Object.keys(await dataLoader.getPersonas(targetGame, { aigis: episode })).map(n => [looseNorm(n), n]));
          out.addOwnedPersonas = keepKnown(patchObj.addOwnedPersonas.map(n => resolveQueryAlias(n)), known, 'Persona')
            .map(n => episode ? `aigis:${n}` : n);
        }
        if (Array.isArray(patchObj.completeRequests)) {
          const known = new Map((await dataLoader.getRequests(targetGame, { aigis: episode })).map(r => [looseNorm(cleanWikiText(r.name) || ''), r.name]));
          out.completeRequests = keepKnown(patchObj.completeRequests, known, 'request');
        }
        return out;
      };
      // "Charm": 4 or "Charm": "Smooth", saved under the game's own stat names
      const sanitizeStats = async (patchObj, targetGame) => {
        if (!patchObj || typeof patchObj !== 'object' || patchObj.setStats === undefined) return patchObj;
        const femc = targetGame === 'p3p' && (patchObj.p3pProtagonist || vault.payload?.preferences?.p3p_protagonist) === 'FEMC';
        const { levels, problems } = SocialStats.read(await dataLoader.getSocialStats(targetGame, { femc }), patchObj.setStats);
        warnings.push(...problems);
        return { ...patchObj, setStats: levels };
      };
      // Saved as the ticks the app and the website use
      const sanitizeAreas = async (patchObj, targetGame) => {
        if (!patchObj || typeof patchObj !== 'object') return patchObj;
        const { completeDungeonAreas: asked, dungeonSteps: _, ...rest } = patchObj;
        if (!asked || typeof asked !== 'object' || Array.isArray(asked)) return rest;
        const dungeons = await dataLoader.getDungeons(targetGame), dungeonSteps = [];
        for (const [name, list] of Object.entries(asked)) {
          const found = DungeonGuide.find(dungeons, name), d = found[0];
          if (found.length !== 1) {
            warnings.push(`Not saved: ${found.length ? `"${name}" fits more than one dungeon` : `no dungeon called "${name}"`} in ${GAME_LABELS[targetGame]}.`);
            continue;
          }
          for (const title of asList(list)) {
            const areas = normText(title) === 'all' ? d.steps : DungeonGuide.findAreas(d, title);
            if (areas.length === 1 || areas === d.steps) dungeonSteps.push(...areas.map(s => DungeonGuide.stepKey(targetGame, d, s)));
            else warnings.push(`Not saved: ${areas.length ? `"${title}" fits several areas (${areas.map(s => s.title).join('; ')})` : `no area called "${title}"`} in ${name}.`);
          }
        }
        return { ...rest, dungeonSteps };
      };
      const sanitize = async (patchObj, targetGame) =>
        sanitizeAreas(await sanitizeStats(await sanitizeNames(await sanitizeLinkPatch(patchObj, targetGame), targetGame), targetGame), targetGame);

      const sanitizedArgs = await sanitize(args, game);
      if (Array.isArray(sanitizedArgs.batch)) {
        sanitizedArgs.batch = await Promise.all(
          sanitizedArgs.batch.map(item => sanitize(item, item?.game ? requireGame(item.game) : game))
        );
      }

      const updated = await vaultService.applyProgressPatch(vault.vaultId, game, sanitizedArgs);
      const summary = vaultService.summarizeGame(updated.payload, game);
      // A save never goes backwards, so say when something was left as it was
      for (const patch of [sanitizedArgs, ...(Array.isArray(sanitizedArgs.batch) ? sanitizedArgs.batch : [])]) {
        const target = patch?.game ? requireGame(patch.game) : game;
        const after = target === game ? summary : vaultService.summarizeGame(updated.payload, target);
        const asked = patch?.currentDay && DayPlanner.ordinal(patch.currentDay), saved = after.currentDay && DayPlanner.ordinal(after.currentDay);
        if (asked != null && saved > asked && !patch.advanceDay && !Array.isArray(args.batch)) {
          warnings.push(`The saved date is still ${after.currentDay}, because ${patch.currentDay} is earlier. Pass allowBacktrackDate: true to go back.`);
        }
        for (const [arcana, rank] of Object.entries(patch?.setLinkRanks || {})) {
          if (after.socialLinkRanks[arcana] > rank && !Array.isArray(args.batch)) warnings.push(`${arcana} is still rank ${after.socialLinkRanks[arcana]}: ranks can't be lowered here.`);
        }
        for (const [stat, level] of Object.entries(patch?.setStats || {})) {
          if ((after.socialStats?.[stat] || 1) > level && !Array.isArray(args.batch)) warnings.push(`${stat} is still ${after.socialStats[stat]}: stats can't be lowered here. Lower it on the Links page of the app or website.`);
        }
        if ((patch?.completeDay || patch?.advanceDay) && !patch.currentDay && !after.currentDay) {
          warnings.push('No day was completed: no in-game date is saved yet. Pass currentDay too.');
        }
      }
      return {
        ok: true,
        version: updated.version,
        ...(mintedSyncKey || vault.newSyncKey ? { syncKey: mintedSyncKey || vault.newSyncKey, note: 'Save this syncKey to reuse your playthrough across Gemini, ChatGPT, and the Web PWA.' } : {}),
        ...(warnings.length ? { warnings } : {}),
        progress: summary
      };
    },

    async get_weapon_fusion(args) {
      const aigis = Boolean(args.aigis);
      const limit = clampLimit(args.limit, 10, 25);
      const [items, personas] = await Promise.all([
        dataLoader.getItems('p3r', { aigis }),
        dataLoader.getPersonas('p3r', { aigis })
      ]);

      // Map Heart Item name -> Persona(s) that grant it on level up
      const heartSources = new Map();
      for (const [pName, pData] of Object.entries(personas)) {
        if (pData.heart) {
          const list = heartSources.get(pData.heart) || [];
          list.push({ persona: pName, arcana: fusionArcana(pData), level: fusionLevel(pData) });
          heartSources.set(pData.heart, list);
        }
      }

      const itemByName = new Map(items.map(i => [i.name, i]));
      const resolveMatFrom = (matName, fallbackFrom) => {
        const locLines = String(itemByName.get(matName)?.location || '')
          .split('\n').map(s => s.trim()).filter(Boolean);
        if (aigis) {
          const aigisLoc = locLines.find(l => /Abyss of Time/i.test(l));
          if (aigisLoc) return aigisLoc;
          const baseLoc = fallbackFrom || locLines[0] || '';
          if (/\b(?:Thebel|Arqa|Yabbashah|Tziah|Harabah|Adamah|Tartarus)\b|\d+F\b/i.test(baseLoc)) {
            return 'Abyss of Time chests / Monad Doors (Episode Aigis)';
          }
          return baseLoc || undefined;
        }
        return fallbackFrom || locLines[0] || undefined;
      };

      const cleanGearEffect = raw => String(raw || '')
        .replace(/\s+For\s*\.$/i, '')
        .replace(/Electricsic/g, 'to Electric')
        .trim();

      const mayoido = Shops.guide('p3r', items).find(s => s.shop === 'Mayoido Antiques');
      let allEntries = (mayoido?.groups || []).flatMap(g => g.entries.map(e => {
        const materials = e.needs.map(n => ({
          name: n.name,
          count: n.count,
          from: resolveMatFrom(n.name, n.from),
          heartPersonas: heartSources.get(n.name) || undefined
        }));
        const effect = cleanGearEffect(e.item.effect || e.item.description);
        const price = e.item.price || '';
        return {
          name: e.item.name,
          category: e.item.category || g.title,
          effect,
          price,
          isNihil: /Nihil/i.test(price) || materials.some(m => /Nihil/i.test(m.name)),
          materials
        };
      })).filter(r =>
        r.isNihil
        || r.materials.some(m => m.heartPersonas?.length)
        || /AS (?:Generic|Refined) Material|Ergotite|Dead Moon/i.test(r.price)
      );

      if (aigis) {
        allEntries = allEntries
          .filter(r => !/\bFor Protagonist\b/i.test(r.effect) && r.name !== "Charun's Hammer")
          .map(r => (/\bFor Shinjiro\b/i.test(r.effect)
            ? { ...r, effect: r.effect.replace(/\bFor Shinjiro\b/gi, 'For Metis') }
            : r));
        const seenNames = new Set(allEntries.map(r => r.name));
        for (const rec of AIGIS_METIS_RECIPES) {
          if (seenNames.has(rec.name)) continue;
          const materials = rec.price.split(',').map(p => p.trim()).map(part => {
            const m = /^(.+?)\s+x(\d+)$/.exec(part);
            if (!m) return null;
            return {
              name: m[1],
              count: Number(m[2]),
              from: resolveMatFrom(m[1]),
              heartPersonas: heartSources.get(m[1]) || undefined
            };
          }).filter(Boolean);
          allEntries.push({
            name: rec.name,
            category: rec.category,
            effect: rec.effect,
            price: rec.price,
            isNihil: /Nihil/i.test(rec.price) || materials.some(m => /Nihil/i.test(m.name)),
            materials
          });
        }
        allEntries.sort((a, b) => a.name.localeCompare(b.name));
      } else {
        allEntries = allEntries.filter(r => !/\bFor Metis\b/i.test(r.effect) && !/\(Metis\)/i.test(r.name));
      }

      const q = normText(resolveQueryAlias(args.query || ''));
      const matched = q
        ? allEntries.filter(r =>
          normText(r.name).includes(q) ||
          normText(r.effect).includes(q) ||
          r.materials.some(m => normText(m.name).includes(q) || (m.heartPersonas || []).some(hp => normText(hp.persona).includes(q)))
        )
        : allEntries;

      return {
        game: aigis ? 'p3r_aigis' : 'p3r',
        shop: 'Mayoido Antiques',
        ...(aigis ? { note: 'Episode Aigis Mayoido Antiques: uses Episode Aigis Persona Heart Items, includes Metis weapons/armor, and excludes base-game Protagonist-only swords.' } : {}),
        total: matched.length,
        recipes: matched.slice(0, limit)
      };
    },

    async rotate_sync_key(args, ctx) {
      const vault = await loadVaultContext(args, ctx);
      if (!vault) return { error: 'No Vault found. Pass your current syncKey ("pc_...").' };
      const rotated = await vaultService.rotateKey(vault.vaultId);
      return {
        ok: true,
        vaultId: rotated.vaultId,
        syncKey: rotated.syncKey,
        version: rotated.version,
        note: 'Previous Sync Key is immediately revoked. Save this new pc_... key for your AI clients and Web PWA.'
      };
    },

    async get_skill(args, ctx) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const aigisWarn = aigisWarningsFor(game, args.aigis);
      const limit = clampLimit(args.limit, 15, 30);
      const [skills, personas, items, vault, spoilerDates] = await Promise.all([
        dataLoader.getSkills(game),
        dataLoader.getPersonas(game, { aigis }),
        dataLoader.getItems(game),
        loadVaultContext(args, ctx),
        dataLoader.getSpoilerDates()
      ]);
      const skillLookup = findNamed(skills, args.name);
      const sk = skillLookup.hit;
      if (!sk) return { error: `Skill "${args.name}" not found in ${GAME_LABELS[game]}.` };

      const sp = spoilerSettings(vault?.payload, game, Boolean(args.revealSpoilers));
      const skEffect = sk.effect || sk.description || '';
      if (hidesSpoilerText({ enabled: sp.enabled, gameId: game, text: `${sk.name} ${skEffect}`, currentDate: sp.currentDate, spoilerDates })) {
        return {
          game,
          spoilerHidden: true,
          message: `This skill is concealed by No Spoilers Mode (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.`
        };
      }

      const owned = ownedSetFor(vault?.payload, game, aigis);
      const learners = [];
      const itemizers = [];
      for (const [pName, p] of Object.entries(personas)) {
        if (p.skills && Object.hasOwn(p.skills, sk.name)) {
          const lv = Number(p.skills[sk.name]);
          learners.push({
            persona: pName,
            arcana: fusionArcana(p),
            baseLevel: fusionLevel(p),
            learnAt: lv < 1 ? 'Innate' : lv >= 100 ? 'Special' : `Lv. ${Math.floor(lv)}`,
            learnLevelNum: lv < 1 ? fusionLevel(p) : Math.floor(lv),
            owned: owned.has(pName)
          });
        }
        if (p.item === sk.name) itemizers.push({ persona: pName, method: 'Electric Chair / Itemize', owned: owned.has(pName) });
        if (p.itemr === sk.name) itemizers.push({ persona: pName, method: 'Fusion Alarm Itemize', owned: owned.has(pName) });
      }
      learners.sort((a, b) => Number(b.owned) - Number(a.owned) || a.learnLevelNum - b.learnLevelNum || a.persona.localeCompare(b.persona));

      const cardItem = items.find(i =>
        i.category === 'Skill Card' &&
        (looseNorm(i.name) === looseNorm(sk.name) || normText(i.effect || i.description).includes(`teaches ${normText(sk.name)}`))
      );

      return {
        game,
        name: sk.name,
        ...partialMatchFields(skillLookup, args.name, 'skill', game),
        element: sk.element || sk.type || '',
        cost: sk.cost ? `${sk.cost}${sk.costType ? ` ${sk.costType}` : ''}` : '',
        power: sk.power || null,
        accuracy: sk.accuracy || null,
        target: sk.target || '',
        effect: sk.effect || sk.description || '',
        totalLearners: learners.length,
        learnedBy: learners.slice(0, limit).map(({ learnLevelNum, ...rest }) => rest),
        skillCardItemizers: itemizers,
        skillCardLocation: cardItem?.location ? cleanLocationText(cardItem.location) : null,
        ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
        ...buildTrace({
          game,
          aigis,
          method: 'direct_skill_and_compendium_scan',
          kind: 'database_fact',
          optimality: 'not_applicable',
          dataSources: ['skills', 'personas', 'items']
        })
      };
    },

    async get_requests(args, ctx) {
      const game = requireGame(args.game);
      const dateErr = validateDateInput(args.date, game, 'Pass a single M/D date (e.g. "6/8") or omit date.');
      if (dateErr) return dateErr;
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const reqWarnings = [...aigisWarningsFor(game, args.aigis), ...femcWarningsFor(game, args.femc)];
      const limit = clampLimit(args.limit, 12, 30);
      const [requests, questGuides, vault] = await Promise.all([
        dataLoader.getRequests(game, { aigis }),
        dataLoader.getQuestGuides(game),
        loadVaultContext(args, ctx)
      ]);
      // Request names lost wiki leftovers ("04.0", "*", "sic") in the data; match old saved names too.
      const requestNameKey = name => looseNorm(cleanWikiText(name) || '');
      const completedSet = new Set(
        (vault?.payload?.completedRequests || [])
          .filter(r => r.gameId === game && Boolean(r.episodeAigis) === aigis && r.isCompleted !== false)
          .map(r => requestNameKey(r.name))
      );

      const q = normText(args.query);
      const ignoredAigisDate = Boolean(aigis && args.date);
      const byDate = (!ignoredAigisDate && args.date) ? DayPlanner.ordinal(args.date) : null;
      const guideMap = new Map();
      for (const group of questGuides || []) {
        for (const qItem of group.quests || []) {
          if (qItem.name) guideMap.set(looseNorm(qItem.name), qItem);
        }
      }


      // Map explicit request id -> array index (falls back to 1-based position)
      const indexById = new Map();
      requests.forEach((r, i) => {
        const numId = r?.id != null ? Number(r.id) : (i + 1);
        if (Number.isInteger(numId) && !indexById.has(numId)) indexById.set(numId, i);
      });

      // Resolve effective unlock date for chained requests ("Complete #N", "Monad", "NG+")
      const unlockMemo = new Map();
      const monadOrdinal = DayPlanner.ordinal('1/1');
      const effectiveUnlockInfo = (index, visiting = new Set()) => {
        if (index < 0 || index >= requests.length) return { ord: null, date: null };
        if (unlockMemo.has(index)) return unlockMemo.get(index);
        if (visiting.has(index)) return { ord: null, date: null };
        visiting.add(index);
        const r = requests[index];
        const avail = String(r?.available || '');
        const parsed = DayPlanner.parseRequestDate(avail);
        let bestOrd = parsed ? DayPlanner.ordinal(parsed.date) : null;
        let bestDate = parsed ? parsed.date : null;
        const consider = (ord, dateStr) => {
          if (ord !== null && (bestOrd === null || ord > bestOrd)) {
            bestOrd = ord;
            bestDate = dateStr;
          }
        };

        if (!aigis && /\b(?:Monad|NG\+)\b/i.test(avail) && monadOrdinal !== null) {
          consider(monadOrdinal, '1/1');
        }

        const prereqMatch = /\bComplete\s*#(\d+)\b/i.exec(avail);
        if (prereqMatch) {
          const pNum = Number(prereqMatch[1]);
          const pIdx = indexById.has(pNum) ? indexById.get(pNum) : (pNum - 1);
          const pInfo = effectiveUnlockInfo(pIdx, visiting);
          consider(pInfo.ord, pInfo.date);
        }

        // For requests with no explicit M/D date (e.g. "Complete #7" in P3P's 6/10 batch,
        // "Complete #42" in 10/5 batch, or "Complete 65 requests"), inherit the nearest
        // preceding dated monthly batch in the chronological request table.
        if (!parsed) {
          for (let j = index - 1; j >= 0; j--) {
            const prevParsed = DayPlanner.parseRequestDate(requests[j]?.available);
            if (prevParsed) {
              consider(DayPlanner.ordinal(prevParsed.date), prevParsed.date);
              break;
            }
          }
        }

        visiting.delete(index);
        const info = { ord: bestOrd, date: bestDate, hasExplicitDate: Boolean(parsed) };
        unlockMemo.set(index, info);
        return info;
      };

      const filteredEntries = [];
      requests.forEach((r, idx) => {
        const done = completedSet.has(requestNameKey(r.name));
        if (args.pendingOnly && done) return;
        const unlock = effectiveUnlockInfo(idx);
        if (byDate !== null && unlock.ord !== null && unlock.ord > byDate) return;
        if (q) {
          const hay = `${cleanWikiText(r.name) || ''} ${r.available || ''} ${r.target || ''} ${r.target_enemy || ''} ${r.demon_form || ''} ${r.location || ''} ${r.description || ''} ${r.remarks || ''} ${r.reward || ''}`.toLowerCase();
          if (!hay.includes(q)) return;
        }
        filteredEntries.push({ r, idx, unlock });
      });

      const hasExplicitRoute = game === 'p3p' && typeof args.femc === 'boolean';
      const formatReward = raw => {
        if (!raw) return undefined;
        const s = cleanWikiText(raw).replace(/Lacross Stick\b/g, 'Lacrosse Stick');
        // P3P rewards that differ by route are stored as "<male> (male) / <female> (female)".
        const routeMatch = /^(.+?) \(male\) \/ (.+?) \(female\)$/.exec(s);
        if (routeMatch && hasExplicitRoute) {
          return args.femc ? routeMatch[2] : routeMatch[1];
        }
        const splitMatch = /^(.+?x\d+)([A-Z].+?x\d+)$/.exec(s);
        if (splitMatch && hasExplicitRoute) {
          return args.femc ? splitMatch[2] : splitMatch[1];
        }
        return s.replace(/(x\d+)(?=[A-Z])/g, '$1, ');
      };

      return {
        game: aigis ? 'p3r_aigis' : game,
        ...(hasExplicitRoute ? { route: args.femc ? 'FeMC' : 'Male' } : {}),
        ...(ignoredAigisDate ? { note: 'Episode Aigis takes place on a single looping day (3/31); Elizabeth\'s requests unlock by Abyss of Time progression and prerequisite completion rather than calendar dates, so the date filter was ignored.' } : {}),
        ...(reqWarnings.length ? { warnings: reqWarnings } : {}),
        total: filteredEntries.length,
        completedCount: completedSet.size,
        requests: filteredEntries.slice(0, limit).map(({ r, idx, unlock }) => {
          const g = guideMap.get(looseNorm(r.name));
          return {
            ...(r.id != null ? { id: Number(r.id) } : { id: idx + 1 }),
            name: cleanWikiText(r.name),
            available: cleanWikiText(r.available) || '',
            ...(!unlock.hasExplicitDate && unlock.date ? { effectiveUnlockDate: unlock.date } : {}),
            deadline: cleanWikiText(r.deadline),
            target: cleanWikiText(r.target),
            targetEnemy: cleanWikiText(r.target_enemy),
            shadow: cleanWikiText(r.demon_form),
            weakness: cleanWikiText(r.weakness),
            location: cleanWikiText(r.location),
            reward: formatReward(r.reward),
            description: cleanWikiText(r.description || r.remarks || g?.solution || g?.guide),
            completed: completedSet.has(requestNameKey(r.name))
          };
        })
      };
    },

    async get_negotiation(args) {
      const game = requireGame(args.game);
      const series = (game === 'p3fes' || game === 'p3p')
        ? 'p3_classic'
        : (game === 'p4' ? 'p4_classic' : seriesOf(game));
      const rawData = await dataLoader.getNegotiationData(series);
      if (!rawData) return { error: `No negotiation / shuffle data found for ${GAME_LABELS[game]}.` };

      // The original Persona 5 has its own mechanics text and its own list of Shadows (other names, areas
      // and personalities than Royal). Both are served under the usual keys; the "_p5" keys never leave here.
      const { mechanics_p5: p5Mechanics, shadows_p5: p5Shadows, ...baseData } = rawData;
      const data = { ...baseData };
      if (game === 'p5' && Array.isArray(p5Mechanics)) data.mechanics = p5Mechanics;
      if (game === 'p5' && Array.isArray(p5Shadows)) data.shadows = p5Shadows;

      let cleanShadows = null;
      if (Array.isArray(data.shadows) && (game === 'p5' || game === 'p5r')) {
        const personas = await dataLoader.getPersonas(game);
        cleanShadows = data.shadows.flatMap(s => {
          if (!s?.persona_name) return [];
          if (/^(Shadow |Justine|Caroline|Lavenza)/i.test(s.name || '')) return [];
          if (SPOILER_BOSS_REGEX.test(`${s.name || ''} ${s.persona_name || ''}`)) return [];
          const canonicalName = Object.hasOwn(personas, s.persona_name)
            ? s.persona_name
            : (s.persona_name === 'Koropokguru' && Object.hasOwn(personas, 'Koropokkuru') ? 'Koropokkuru' : null);
          if (!canonicalName) return [];
          return [{
            ...s,
            persona_name: canonicalName,
            arcana: fusionArcana(personas[canonicalName])
          }];
        });
      }

      const q = normText(args.query);
      if (!q) {
        return {
          game,
          series,
          data: cleanShadows ? { ...data, shadows: cleanShadows } : data
        };
      }

      // Check personality matrix match (e.g. Upbeat, Timid, Gloomy, Irritable)
      const matrix = data.personality_matrix || {};
      const pMatch = Object.entries(matrix).find(([k]) => k.toLowerCase().includes(q));
      if (pMatch) {
        return { game, personality: pMatch[0], guide: pMatch[1], sunPerks: data.sun_confidant_perks || undefined };
      }

      // Filter P5/P5R recruitable shadows by shadow name, persona name, arcana, or area
      if (cleanShadows) {
        const ql = looseNorm(args.query);
        const matched = cleanShadows.filter(s =>
          normText(s.name).includes(q)
          || normText(s.persona_name).includes(q)
          || looseNorm(s.name) === ql
          || looseNorm(s.persona_name) === ql
          || normText(s.arcana) === q
          || (s.area && normText(s.area) !== 'unknown' && normText(s.area).includes(q))
        );
        if (matched.length) {
          return {
            game,
            series,
            query: args.query,
            totalMatches: matched.length,
            shadows: matched.slice(0, 15).map(s => ({
              ...s,
              personalityGuide: matrix[s.personality] || null
            })),
            sunPerks: data.sun_confidant_perks || undefined
          };
        }
      }

      // Check enemy/shadow personality lookup if present
      const enemies = await dataLoader.getEnemies(game);
      const enemy = findByName(enemies, args.query);
      if (enemy?.personality) {
        return {
          game,
          enemy: enemy.name,
          personality: enemy.personality,
          guide: matrix[enemy.personality] || null
        };
      }

      if (cleanShadows) {
        return {
          game,
          series,
          query: args.query,
          totalMatches: 0,
          shadows: [],
          note: `No recruitable Shadow matching "${args.query}" found in ${GAME_LABELS[game]}.`
        };
      }
      return { game, series, query: args.query, data };
    },

    async prepare_for_boss(args, ctx) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const aigisWarn = aigisWarningsFor(game, args.aigis);
      if (!args.boss) return { error: 'Name the boss to prepare for.' };
      const limit = clampLimit(args.limit, 3, 6);
      const shared = { game, aigis, includeDlc: args.includeDlc, revealSpoilers: args.revealSpoilers, syncKey: args.syncKey };

      const info = await handlers.get_enemy_or_boss({ ...shared, name: args.boss, area: args.area }, ctx);
      if (info.error || info.spoilerHidden) return info;
      const guide = info.bossGuide;
      const enemy = info.enemy;
      const bossLevel = Number(guide?.level ?? enemy?.level) || null;
      const playerLevel = Number(args.playerLevel) || null;
      const levelCap = playerLevel || bossLevel || 99;

      const rec = await handlers.recommend_personas({ ...shared, counterEnemy: args.boss, counterEnemyArea: args.area, maxLevel: levelCap, limit: 20 }, ctx);
      if (rec.error || rec.spoilerHidden) return rec;
      const all = rec.recommendations || [];
      const [art, idx] = await Promise.all([
        images(),
        getFusionIndex(game, { aigis, includeDlc: rec.includeDlc })
      ]);
      const brief = p => ({
        name: p.name, arcana: p.arcana, level: p.level, affinities: p.affinities, image: art.persona(p.name),
        ...(p.exploitsWeakness ? { exploitsWeakness: p.exploitsWeakness } : {}),
        keySkills: p.keySkills
      });
      const yourPersonas = all.filter(p => p.owned).slice(0, limit).map(brief);
      const fuseNext = [];
      for (const p of all.filter(c => !c.owned && !idx.gemNames.has(c.name))) {
        if (fuseNext.length >= limit) break;
        const fusion = await handlers.fuse_personas({ ...shared, target: p.name, limit: 1 }, ctx);
        const recipe = fusion?.recipes?.[0];
        if (!recipe) continue;
        fuseNext.push({
          ...brief(p),
          recipe: { ingredients: recipe.ingredients.map(i => i.name + (i.owned ? ' (owned)' : '')), costYen: recipe.costYen },
          ...(fusion?.isSpecial ? { specialFusion: true } : {})
        });
      }

      const weaknesses = rec.counterTarget?.weaknesses || [];
      const attacks = rec.counterTarget?.attackElements || [];
      const resistancesText = guide?.resistances || formatAffinitiesSummary(enemy?.affinities) || null;
      const isElizabeth = (game === 'p3r' || game === 'p3fes' || game === 'p3p')
        && /\belizabeth\b/i.test(guide?.name || enemy?.name || args.boss || '');
      const checklist = [];
      if (weaknesses.length) checklist.push(`Hit its weakness: ${weaknesses.join(', ')}.`);
      else checklist.push('No elemental weakness to exploit: use buffs, debuffs and your strongest attacks.');
      if (isElizabeth) {
        checklist.push('STRICT RULE: Never equip a Persona that Nulls, Repels, or Drains Elizabeth\'s active attack element (triggers instant 99,999 Megidolaon). Use Resist-only Personas such as Orpheus Telos.');
      } else if (attacks.length) {
        checklist.push(`Guard against ${attacks.join(', ')}: switch to a Persona that resists or nulls them.`);
      }
      if (resistancesText && !/^\s*none\b/i.test(resistancesText)) checklist.push(`Avoid attacks it resists/nulls/repels: ${resistancesText}.`);
      if (playerLevel && bossLevel) {
        const gap = bossLevel - playerLevel;
        if (gap >= 3) checklist.push(`You are ${gap} levels below the boss (Lv ${bossLevel}). Grind a few levels or bring more healing.`);
        else if (gap <= -5) checklist.push(`You are ${-gap} levels above the boss (Lv ${bossLevel}); this should be comfortable.`);
        else checklist.push(`Your level is about right for this boss (Lv ${bossLevel}).`);
      }
      if (guide?.buildPrep) checklist.push(guide.buildPrep);
      if (!yourPersonas.length) {
        const vault = await loadVaultContext(args, ctx);
        checklist.push(ownedSetFor(vault?.payload, game, aigis).size
          ? 'None of your registered Personas counter this boss yet; fuse one from the list below.'
          : 'Register the Personas you own (update_progress addOwnedPersonas) to see which of yours fit.');
      }

      return {
        game,
        boss: {
          name: guide?.name || enemy?.name,
          level: bossLevel,
          location: guide?.location || enemy?.area || null,
          image: info.image,
          weaknesses,
          weaknessNotes: guide?.weaknesses || null,
          resistances: resistancesText,
          attackElements: attacks,
          ...(enemy?.affinities && Object.keys(enemy.affinities).length ? { affinities: enemy.affinities } : {}),
          ...(enemy?.hp ? { hp: enemy.hp } : {})
        },
        team: {
          suggestedParty: guide?.party || null,
          strategy: guide?.strategy || null,
          prep: guide?.buildPrep || null,
          ...(guide?.prep ? { prepChecklist: guide.prep } : {})
        },
        ...(info.matchedBy ? { matchedBy: info.matchedBy } : {}),
        ...(info.otherMatches ? { otherMatches: info.otherMatches } : {}),
        ...(info.note ? { note: info.note } : {}),
        levelCap: { value: levelCap, basis: playerLevel ? 'your level' : (bossLevel ? 'boss level (pass playerLevel for your own)' : 'none') },
        yourPersonas,
        fuseNext,
        checklist,
        ...(aigisWarn.length ? { warnings: aigisWarn } : {}),
        ...buildTrace({
          game,
          aigis,
          method: 'boss_counter_synthesis_and_cheapest_recipe',
          kind: 'heuristic_recommendation',
          optimality: 'ranked_heuristic',
          includeDlc: rec.includeDlc,
          usesCostEstimate: true,
          dataSources: ['enemies', ...(aigis ? [] : ['boss_guides']), 'personas', 'skills', 'fusion_chart'],
          notes: ['Boss stats, affinities, and guide text are database facts; counter rankings and checklist items are heuristic recommendations.']
        })
      };
    },

    async recommend_personas(args, ctx) {
      const game = requireGame(args.game);
      const aigis = game === 'p3r' && Boolean(args.aigis);
      const warnings = [...aigisWarningsFor(game, args.aigis)];
      const limit = clampLimit(args.limit, 8, 20);
      let maxLevel = 99;
      if (args.maxLevel !== undefined && args.maxLevel !== null) {
        const rawMax = Number(args.maxLevel);
        if (!Number.isFinite(rawMax) || rawMax < 1 || rawMax > 99) {
          maxLevel = Math.min(99, Math.max(1, Number.isFinite(rawMax) ? Math.round(rawMax) : 1));
          warnings.push(`maxLevel ${args.maxLevel} is out of range (1-99); clamped to ${maxLevel}.`);
        } else {
          maxLevel = Math.round(rawMax);
        }
      }

      const series = seriesOf(game);
      const validElems = (ELEMENTS[series] || []).map(normText);
      const SKILL_CAT_ELEMS = new Set(['almighty', 'recovery', 'support', 'passive', 'ailment', 'special']);
      const SKILL_ELEM_NORM = {
        nuclear: 'nuke',
        psychic: 'psy',
        electric: 'elec',
        physical: 'phys',
        healing: 'recovery',
        heal: 'recovery'
      };
      const normSkillElem = raw => {
        const k = normText(raw);
        return SKILL_ELEM_NORM[k] || k;
      };
      const resolveElementInput = (rawEl, { allowSkillCat = false } = {}) => {
        const el = normText(rawEl);
        if (!el) return '';
        if (allowSkillCat && (el === 'healing' || el === 'heal')) return 'recovery';
        if (validElems.includes(el)) return el;
        if (allowSkillCat && SKILL_CAT_ELEMS.has(el)) return el;
        const aliasMap = series === 'p5'
          ? { light: 'bless', dark: 'curse', electric: 'elec', psychic: 'psy', nuclear: 'nuke', physical: 'phys', slash: 'phys', strike: 'phys', pierce: 'phys' }
          : series === 'p4'
            ? { bless: 'light', curse: 'dark', electric: 'elec', physical: 'phys', slash: 'phys', strike: 'phys', pierce: 'phys' }
            : { bless: 'light', curse: 'dark', electric: 'elec' };
        if (aliasMap[el]) {
          if (series !== 'p3' && (el === 'slash' || el === 'strike' || el === 'pierce')) {
            warnings.push(`Element "${rawEl}" does not exist in ${GAME_LABELS[game]}; aliased to "Phys".`);
          }
          return aliasMap[el];
        }
        warnings.push(`Element "${rawEl}" does not exist in ${GAME_LABELS[game]}. Valid elements: ${(ELEMENTS[series] || []).join(', ')}.`);
        return el;
      };

      const [personas, skillsList, enemies, bossGuides, vault, spoilerDates, fusionIdx] = await Promise.all([
        dataLoader.getPersonas(game, { aigis }),
        dataLoader.getSkills(game),
        args.counterEnemy ? dataLoader.getEnemies(game, game === 'p3r' ? { aigis } : undefined) : Promise.resolve([]),
        (args.counterEnemy && !aigis) ? dataLoader.getBossGuides(game) : Promise.resolve([]),
        loadVaultContext(args, ctx),
        dataLoader.getSpoilerDates(),
        getFusionIndex(game, { aigis, includeDlc: true })
      ]);
      const gemNames = fusionIdx?.gemNames || new Set();

      const owned = ownedSetFor(vault?.payload, game, aigis);
      const effectiveIncludeDlc = resolveIncludeDlc({ includeDlc: args.includeDlc, vault });
      const eligiblePersonas = effectiveIncludeDlc
        ? personas
        : filterCompendiumMap(personas, { includeDlc: false, ownedSet: owned });
      const sp = spoilerSettings(vault?.payload, game, Boolean(args.revealSpoilers));
      const skillElemMap = new Map();
      const skillElemLowerMap = new Map();
      for (const s of skillsList) {
        if (s.name) {
          const el = s.element || s.type || '';
          skillElemMap.set(s.name, el);
          skillElemLowerMap.set(normText(s.name), el);
        }
      }

      let targetWeaknesses = [];
      let avoidWeaknesses = new Set(asList(args.notWeakTo).map(e => resolveElementInput(e)));
      let enemySummary = null;
      let enemyAffLower = {};
      let hasBlockedElems = false;

      if (args.counterEnemy) {
        const fight = findFight(enemies, bossGuides, args.counterEnemy, { area: args.counterEnemyArea });
        const { enemy, guide } = fight;
        if (!enemy && !guide) {
          if (game === 'p3r' && !aigis) {
            const aigisEnemies = await dataLoader.getEnemies('p3r', { aigis: true });
            const aigisMatch = findFight(aigisEnemies, [], args.counterEnemy).enemy;
            if (aigisMatch) {
              if (hidesBoss({ enabled: sp.enabled, gameId: game, name: aigisMatch.name, currentDate: sp.currentDate, spoilerDates })) {
                return { game, spoilerHidden: true, message: `This boss is concealed by No Spoilers Mode (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.` };
              }
              return { game, error: `"${aigisMatch.name}" is an Episode Aigis (The Answer) enemy/boss. Pass aigis: true to view.` };
            }
          }
          return { error: `Enemy or boss "${args.counterEnemy}" not found in ${GAME_LABELS[game]}.` };
        }
        const hidden = (enemy && hidesBoss({ enabled: sp.enabled, gameId: game, name: enemy.name, currentDate: sp.currentDate, spoilerDates }))
          || (guide && hidesBossGuide({ enabled: sp.enabled, gameId: game, title: guide.name, currentDate: sp.currentDate, spoilerDates }));
        if (hidden) {
          return { game, spoilerHidden: true, message: `This boss is concealed by No Spoilers Mode (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.` };
        }
        const enemyAff = enemy ? decodeEnemyResists(game, enemy.resists) : {};
        enemyAffLower = Object.fromEntries(Object.entries(enemyAff).map(([k, v]) => [normText(k), v]));
        hasBlockedElems = Object.values(enemyAff).some(v => v === 'Rs' || v === 'Nu' || v === 'Rp' || v === 'Dr');
        targetWeaknesses = Object.entries(enemyAff).filter(([, v]) => v === 'Wk').map(([e]) => e);
        // Many bosses have no affinity data; their guide names the weaknesses in text
        if (!targetWeaknesses.length && guide?.weaknesses && !/^\s*none\b/i.test(guide.weaknesses)) {
          targetWeaknesses = elementsInText(game, guide.weaknesses);
        }
        const NON_DEFENSIVE_ELEM = /support|recovery|healing|passive|almighty|ailment|special/i;
        for (const skName of enemy?.skills || []) {
          const el = skillElemMap.get(skName);
          if (el && !NON_DEFENSIVE_ELEM.test(el)) {
            avoidWeaknesses.add(normSkillElem(el));
          }
        }
        // Fallback when enemy entry omits skills (e.g. P4G Shadow Yukiko): infer boss attack elements from guide text
        if (guide && !avoidWeaknesses.size) {
          const elemPat = '(?:fire|ice|elec(?:tric)?|wind|phys(?:ical)?|slash|strike|pierce|gun|psy(?:chic)?|nuke|nuclear|light|bless|dark|curse)';
          const strat = String(guide.strategy || '');
          const prep = String(guide.buildPrep || '');
          const matchedChunks = [];
          const dmgRe = new RegExp(`(?:heavy|massive|severe|strong|devastating|aoe|multi-hit|party-wide|high)?\\s*${elemPat}\\s+(?:damage|attacks?|skills?|magic|spells?)`, 'gi');
          const prepDefRe1 = new RegExp(`(?:null|resist|drain|repel|absorb|block|immune\\s+to)\\s+${elemPat}`, 'gi');
          const prepDefRe2 = new RegExp(`${elemPat}\\s+(?:resist|null|drain|repel|immunity)`, 'gi');
          for (const m of strat.matchAll(dmgRe)) matchedChunks.push(m[0]);
          for (const m of prep.matchAll(prepDefRe1)) matchedChunks.push(m[0]);
          for (const m of prep.matchAll(prepDefRe2)) matchedChunks.push(m[0]);
          for (const el of elementsInText(game, matchedChunks.join(' '))) {
            if (!NON_DEFENSIVE_ELEM.test(el)) avoidWeaknesses.add(normSkillElem(el));
          }
          const castRe = /(?:casts?|uses?|opens with|spams?|unleashes?|knocked down by)\s+['"]?([A-Z][A-Za-z0-9'-]+(?:\s+[A-Z][A-Za-z0-9'-]+)?)['"]?/g;
          for (const m of strat.matchAll(castRe)) {
            const el = skillElemLowerMap.get(normText(m[1]));
            if (el && !NON_DEFENSIVE_ELEM.test(el)) avoidWeaknesses.add(normSkillElem(el));
          }
        }
        const resistancesText = guide?.resistances || formatAffinitiesSummary(enemyAff) || null;
        enemySummary = {
          name: guide?.name || enemy?.name,
          level: guide?.level ?? enemy?.level,
          weaknesses: targetWeaknesses,
          ...(resistancesText ? { resistances: resistancesText } : {}),
          attackElements: [...avoidWeaknesses],
          ...fightMatchFields(fight, args.counterEnemy, game)
        };
      }

      const IMMUNE = new Set(['Nu', 'Rp', 'Dr']);
      const RESIST = new Set(['Rs', 'Nu', 'Rp', 'Dr']);
      const isElizabeth = (game === 'p3r' || game === 'p3fes' || game === 'p3p')
        && /\belizabeth\b/i.test(enemySummary?.name || args.counterEnemy || '');
      const needNull = asList(args.nullOrBetter).map(e => resolveElementInput(e));
      const needRes = asList(args.resists).map(e => resolveElementInput(e));
      const wantElem = args.hasElement ? resolveElementInput(args.hasElement, { allowSkillCat: true }) : '';
      const wantSkill = normText(args.hasSkill);
      const wantArcana = args.arcana ? normArcana(args.arcana) : '';

      const candidates = [];
      for (const [name, p] of Object.entries(eligiblePersonas)) {
        // Never recommend unfusable / non-equippable Treasure Demons as combat Personas
        if (p?.rare || gemNames.has(name)) continue;
        const level = fusionLevel(p);
        if (level > maxLevel) continue;
        if (args.ownedOnly && !owned.has(name)) continue;
        if (wantArcana && normArcana(fusionArcana(p)) !== wantArcana) continue;

        const aff = decodeResists(game, p.resists);
        const affLower = Object.fromEntries(Object.entries(aff).map(([k, v]) => [normText(k), v]));
        if (isElizabeth && Object.values(aff).some(v => IMMUNE.has(v))) continue;
        if (needNull.some(e => !IMMUNE.has(affLower[e]))) continue;
        if (needRes.some(e => !RESIST.has(affLower[e]))) continue;
        if ([...avoidWeaknesses].some(e => affLower[e] === 'Wk')) continue;

        const pSkills = Object.keys(p.skills || {});
        if (wantSkill && !pSkills.some(s => normText(s).includes(wantSkill))) continue;
        if (wantElem && !pSkills.some(s => normSkillElem(skillElemMap.get(s)) === wantElem)) continue;

        let score = 0;
        const weakCount = Object.values(aff).filter(v => v === 'Wk').length;
        const resistCount = Object.values(aff).filter(v => v === 'Rs').length;
        const immuneCount = Object.values(aff).filter(v => IMMUNE.has(v)).length;
        score += isElizabeth
          ? (resistCount * 5 - weakCount * 6)
          : (immuneCount * 4 - weakCount * 3);
        if (owned.has(name)) score += 3;

        const hitsWeakness = [];
        for (const w of targetWeaknesses) {
          // Skill files say "Nuclear" and "Psychic" where affinity charts say "Nuke" and "Psy"
          const hit = pSkills.find(s => normSkillElem(skillElemMap.get(s)) === normSkillElem(w));
          if (hit) { score += 12; hitsWeakness.push(`${hit} (${w})`); }
        }
        for (const atkEl of avoidWeaknesses) {
          if (!isElizabeth && IMMUNE.has(affLower[atkEl])) score += 8;
          else if (affLower[atkEl] === 'Rs') score += 4;
        }
        if (hasBlockedElems) {
          const NON_OFFENSIVE = /support|recovery|healing|passive|ailment|special/i;
          let repelDrainOff = 0;
          let nullOff = 0;
          let resistOff = 0;
          let usableOff = 0;
          for (const skName of pSkills) {
            const el = normSkillElem(skillElemMap.get(skName));
            if (!el || NON_OFFENSIVE.test(el)) continue;
            const affVal = enemyAffLower[el];
            if (affVal === 'Rp' || affVal === 'Dr') repelDrainOff++;
            else if (affVal === 'Nu') nullOff++;
            else if (affVal === 'Rs') resistOff++;
            else usableOff++;
          }
          score -= repelDrainOff * 7 + nullOff * 5 + resistOff * 1;
          score += Math.min(usableOff, 3) * 5;
          if (usableOff === 0 && (repelDrainOff + nullOff) > 0) score -= 25;
          else if (usableOff === 0 && resistOff > 0) score -= 15;
        }

        candidates.push({
          name,
          arcana: fusionArcana(p),
          level,
          owned: owned.has(name),
          score,
          affinities: aff,
          ...(hitsWeakness.length ? { exploitsWeakness: hitsWeakness } : {}),
          keySkills: pSkills.slice(0, 6)
        });
      }

      candidates.sort((a, b) => b.score - a.score || Number(b.owned) - Number(a.owned) || b.level - a.level);
      return {
        game,
        maxLevel,
        includeDlc: effectiveIncludeDlc,
        ...(enemySummary ? { counterTarget: enemySummary } : {}),
        totalMatches: candidates.length,
        recommendations: candidates.slice(0, limit),
        ...(warnings.length ? { warnings } : {}),
        ...buildTrace({
          game,
          aigis,
          method: 'affinity_and_skill_counter_scoring',
          kind: 'heuristic_recommendation',
          optimality: 'ranked_heuristic',
          includeDlc: effectiveIncludeDlc,
          dataSources: ['personas', 'skills', ...(args.counterEnemy ? (aigis ? ['enemies'] : ['enemies', 'boss_guides']) : [])]
        })
      };
    },

    async sync_backup(args, ctx) {
      const vault = await loadVaultContext(args, ctx);
      if (!vault) return { error: 'No Vault found. Pass syncKey ("pc_...").' };
      if (args.action === 'export') {
        return { version: vault.version, backup: mergeBackups(emptyBackupPayload(), vault.payload) };
      }
      if (args.action === 'import') {
        if (!args.backup || typeof args.backup !== 'object') return { error: 'Provide a valid backup JSON object.' };
        const updated = await vaultService.importBackup(vault.vaultId, args.backup);
        return {
          ok: true,
          version: updated.version,
          message: 'Backup merged. Nothing was lowered or removed, except what the backup lists in "removed".',
          // Playthrough slots of this backup that were left out because the game already has the most a vault keeps
          skippedPlaythroughs: updated.skippedPlaythroughs || []
        };
      }
      return { error: 'action must be "export" or "import".' };
    }
  };

  async function callTool(name, args = {}, ctx = {}) {
    const fn = handlers[name];
    if (!fn) throw clientError(`Unknown tool: ${name}`, 404);
    return fn(args || {}, ctx);
  }

  return {
    definitions: TOOL_DEFINITIONS,
    callTool,
    getFusionIndex,
    dataLoader,
    vaultService
  };
}
