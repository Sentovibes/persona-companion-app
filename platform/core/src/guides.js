/**
 * Social stats, dungeon guides and endings. The rules follow the app and the website (docs/social-stats.js,
 * docs/dungeons.js, docs/today-plan.js) and are tested against the same case files in tests/.
 */
import { decodeEnemyResists, seriesOf } from './constants.js';
import { DayPlanner } from './planner.js';
import { STATS } from './playthroughs.js';

const lower = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").trim().toLowerCase();
const slug = v => String(v).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ── Social stats ──────────────────────────────────────────────────────────── */
export const SocialStats = {
  levelOf: (saved, game, stat) => saved?.[`${game}_${stat}`] || 1,
  /** A player who saved nothing yet is not told "you have 1". */
  tracked: (saved, game) => STATS[seriesOf(game)].some(stat => SocialStats.levelOf(saved, game, stat) > 1),
  needsOf: (guide, link) => (guide?.needs || []).filter(n => n.link === link),

  /** The first rank above this one that asks for a stat the player does not have yet. A rank can ask for two. */
  nextUnmet(guide, link, rank, have) {
    const open = SocialStats.needsOf(guide, link).filter(n => n.rank > rank && have(n.stat) < n.level);
    const first = Math.min(...open.map(n => n.rank));
    return open.filter(n => n.rank === first);
  },

  /** "Needs Charm 6, you have 3" or "Needs Guts 5 for rank 8, you have 4" */
  describe(needs, have, showHave) {
    if (!needs.length) return '';
    const at = needs[0].rank > 1 ? ` for rank ${needs[0].rank}` : '';
    const mine = showHave ? `, you have ${needs.map(n => have(n.stat)).join(' and ')}` : '';
    return `Needs ${needs.map(n => `${n.stat} ${n.level}`).join(' and ')}${at}${mine}`;
  },

  /** The nearest stat that will stop this link, or '' */
  nextNeed(guide, saved, game, link, rank) {
    const have = stat => SocialStats.levelOf(saved, game, stat);
    return SocialStats.describe(SocialStats.nextUnmet(guide, link, rank, have), have, SocialStats.tracked(saved, game));
  },

  /** Only a stat that stops the very next rank. Without saved stats an unstarted link says nothing here. */
  blockedToday(guide, saved, game, link, rank) {
    const have = stat => SocialStats.levelOf(saved, game, stat);
    const mine = SocialStats.tracked(saved, game);
    const needs = SocialStats.nextUnmet(guide, link, rank, have).filter(n => n.rank === rank + 1);
    return !needs.length || (!mine && rank === 0) ? '' : SocialStats.describe(needs, have, mine);
  },

  /**
   * Reads { charm: 4 } or { Charm: "Smooth" }, the way a player says it.
   * Answers { levels: { Charm: 4 }, problems: [...] }.
   */
  read(guide, input) {
    const levels = {}, problems = [];
    for (const [rawName, rawLevel] of Object.entries(input && typeof input === 'object' && !Array.isArray(input) ? input : {})) {
      const stat = guide.stats.find(s => lower(s.name) === lower(rawName));
      if (!stat) {
        problems.push(`Not saved: no stat called "${String(rawName).slice(0, 40)}". This game has ${guide.stats.map(s => s.name).join(', ')}.`);
        continue;
      }
      const text = typeof rawLevel === 'number' ? String(rawLevel) : typeof rawLevel === 'string' ? rawLevel.trim() : '';
      const level = /^\d+$/.test(text) ? Number(text) : stat.levels.findIndex(l => lower(l) === lower(text)) + 1;
      if (level < 1 || level > stat.levels.length) {
        problems.push(`Not saved: ${stat.name} goes from 1 to ${stat.levels.length} (${stat.levels.join(', ')}), not "${String(rawLevel).slice(0, 40)}".`);
        continue;
      }
      levels[stat.name] = level;
    }
    return { levels, problems };
  }
};

/* ── Dungeons ──────────────────────────────────────────────────────────────── */
const lives = (dungeon, area) => area.split(' / ').some(part => (dungeon.areaMatch || []).some(a => part.startsWith(a)))
  && !(dungeon.areaExcept || []).some(a => area.includes(a));
const weaknesses = (game, e) => Object.entries(decodeEnemyResists(game, e.resists)).filter(([, v]) => v === 'Wk').map(([k]) => k);

export const DungeonGuide = {
  /** What fights here, lowest level first. */
  foes(dungeon, enemies) {
    const here = enemies.filter(e => lives(dungeon, String(e.area || '')))
      .sort((a, b) => (a.level || 0) - (b.level || 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return {
      bosses: here.filter(e => e.isBoss),
      minis: here.filter(e => e.isMiniBoss && !e.isBoss),
      shadows: here.filter(e => !e.isBoss && !e.isMiniBoss)
    };
  },

  /** "Elec hits 5 of 14 enemies, Wind 4" */
  bestText(game, shadows) {
    const count = new Map();
    for (const e of shadows) for (const el of weaknesses(game, e)) count.set(el, (count.get(el) || 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1]).slice(0, 4)
      .map(([el, n], i) => i ? `${el} ${n}` : `${el} hits ${n} of ${shadows.length} enemies`).join(', ');
  },

  /** A fight with several parts or forms often has its weaknesses there and none of its own. */
  weakText(game, enemy) {
    const weak = weaknesses(game, enemy);
    if (weak.length) return `Weak to ${weak.join(', ')}`;
    return [...(enemy.phases || []), ...(enemy.parts || [])].some(x => weaknesses(game, x).length) ? 'Weakness varies' : 'No weakness';
  },

  /** Where the saved day stands. Empty when that is unknown. */
  status(dungeon, today) {
    const at = DayPlanner.ordinal(today), opens = DayPlanner.ordinal(dungeon.opens), ends = DayPlanner.ordinal(dungeon.deadline);
    if (at === null || opens === null) return '';
    const days = n => `${n} ${n === 1 ? 'day' : 'days'}`;
    if (at < opens) return `Opens in ${days(opens - at)}`;
    if (ends === null) return 'Open now';
    if (at > ends) return 'Deadline passed';
    return at === ends ? 'Open now, last day' : `Open now, ${days(ends - at)} left`;
  },

  /** How a finished area is saved: p5r|kamoshida-s-palace|central-hall-2f */
  stepKey: (game, dungeon, step) => `${game}|${slug(dungeon.name)}|${slug(step.title)}`,

  /** Which enemies live on the floors of one area. Empty for areas without floors. */
  stepShadows(dungeon, step, shadows) {
    if (!step.floors && !step.zone) return [];
    const [from, to] = step.floors || [];
    const onFloors = part => part.split(/,\s*(?=[A-Z][a-z]{2,})/).some(zone => (!step.zone || zone.startsWith(step.zone))
      && (!step.floors || [...zone.matchAll(/(\d+)(?:-(\d+))?/g)].some(m => Number(m[1]) <= to && Number(m[2] || m[1]) >= from)));
    return shadows.filter(e => String(e.area || '').split(' / ')
      .some(part => (dungeon.areaMatch || []).some(a => part.startsWith(a)) && onFloors(part)));
  },

  /** The enemy a fight means. A guardian often shares its name with an ordinary enemy of later floors. */
  fightEnemy(dungeon, step, name, enemies) {
    const known = enemies.filter(e => e.name === name), here = known.filter(e => lives(dungeon, String(e.area || '')));
    const list = here.length ? here : known, onFloors = DungeonGuide.stepShadows(dungeon, step, list), door = step.title.includes('Monad Door');
    const rank = e => (String(e.area).includes('Monad Door') === door ? 0 : 4) + (onFloors.includes(e) ? 0 : 2) + (e.isBoss || e.isMiniBoss ? 0 : 1);
    return list.map((e, i) => [rank(e), e.level || 0, i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])[0]?.[3] || null;
  },

  /** The dungeon to go on with on a day: open and not finished, the nearest deadline first, else the newest. */
  current(game, dungeons, today, ticks) {
    const at = DayPlanner.ordinal(today);
    if (at === null) return null;
    const list = [];
    for (const d of dungeons) {
      const opens = DayPlanner.ordinal(d.opens), ends = DayPlanner.ordinal(d.deadline);
      if (d.aigis || d.answer || opens === null || at < opens || (ends !== null && at > ends)) continue;
      const left = d.steps.filter(s => !ticks.has(DungeonGuide.stepKey(game, d, s)));
      if (left.length) list.push({ dungeon: d, opens, ends, total: d.steps.length, done: d.steps.length - left.length, next: left[0].title });
    }
    list.sort((a, b) => (a.ends === null) - (b.ends === null) || (a.ends ?? 0) - (b.ends ?? 0) || b.opens - a.opens);
    if (!list.length) return null;
    const { dungeon, ends, total, done, next } = list[0];
    return { dungeon, total, done, next, daysLeft: ends === null ? null : ends - at };
  },

  /** Dungeons whose name, or a place in them, has every word asked for. "Casino" is Niijima's Palace. */
  find(dungeons, query) {
    const names = d => [d.name, ...(d.areaMatch || []), ...(DUNGEON_NICKNAMES[d.name] || [])];
    const asked = lower(query);
    const same = dungeons.filter(d => names(d).some(n => lower(n) === asked));
    if (same.length) return same;
    const words = placeWords(query);
    return words.length ? dungeons.filter(d => names(d).some(n => { const has = placeWords(n); return words.every(w => has.includes(w)); })) : [];
  },

  /** The areas a title or a floor ("47F", "floor 47") means. */
  findAreas(dungeon, query) {
    const asked = lower(query);
    const same = dungeon.steps.filter(s => lower(s.title) === asked);
    if (same.length) return same;
    const floor = /^(?:floor|chapter|f|b)?\s*(\d{1,3})\s*f?$/.exec(asked);
    if (floor) return dungeon.steps.filter(s => s.floors && Number(floor[1]) >= s.floors[0] && Number(floor[1]) <= s.floors[1]);
    return dungeon.steps.filter(s => lower(s.title).includes(asked));
  }
};

/* What players call a dungeon when it is not in the guide's own names */
const DUNGEON_NICKNAMES = {
  "Kamoshida's Palace": ['Castle of Lust'],
  "Madarame's Palace": ['Museum of Vanity'],
  "Kaneshiro's Palace": ['Bank of Gluttony'],
  "Futaba's Palace": ['Pyramid of Wrath'],
  "Okumura's Palace": ['Spaceport of Greed', 'Space Station', 'Space Base'],
  "Niijima's Palace": ['Casino of Envy', "Sae's Palace", "Sae Niijima's Palace"],
  "Shido's Palace": ['Cruiser of Pride', 'Cruise Ship'],
  "Maruki's Palace": ['Laboratory of Sorrow', 'Research Lab'],
  'Marukyu Striptease': ['Strip Club', "Rise's dungeon"],
  'Steamy Bathhouse': ['Sauna', "Kanji's dungeon"],
  "Yukiko's Castle": ["Yukiko's dungeon"],
  'Void Quest': ["Mitsuo's dungeon"],
  'Secret Laboratory': ["Naoto's dungeon", 'Secret Base'],
  Heaven: ["Nanako's dungeon"],
  'Hollow Forest': ["Marie's dungeon"]
};
const PLACE_FILLER = new Set(['the', 'of', 'in', 'a', 'palace', 'dungeon', 'block', 'tartarus', 'answer', 's', 'and']);
function placeWords(text) {
  return lower(text).replace(/'s\b/g, '').split(/[^a-z0-9]+/).filter(w => w && !PLACE_FILLER.has(w));
}

/* ── Endings ───────────────────────────────────────────────────────────────── */
export const EndingGuide = {
  forPlayer: (endings, protagonist) => (endings || []).filter(e => !e.protagonist || e.protagonist === protagonist),
  /** Some names give the story away, so those have a second one for No Spoilers Mode. */
  nameOf: (ending, noSpoilers) => noSpoilers && ending.safeName || ending.name,

  /** What an ending still asks of one link on a date, and whether it is too late. */
  need(link, rank, date) {
    if (rank >= link.rank) return { text: `Rank ${link.rank} reached`, late: false };
    const at = DayPlanner.ordinal(date), by = DayPlanner.ordinal(link.by);
    const late = at !== null && by !== null && at > by;
    return { text: late ? `Rank ${link.rank} was due by ${link.by}` : `Rank ${link.rank} by ${link.by}. You have rank ${rank}`, late };
  },

  /** "true ending" is that ending and not "true ending with…"; "true" and "bad" also name a kind. */
  find(endings, query) {
    const asked = lower(query).replace(/\bendings?\b/g, '').replace(/^the\b/, '').trim();
    if (!asked) return endings;
    const names = e => [e.name, e.safeName, e.id].filter(Boolean).map(n => lower(n).replace(/_/g, ' '));
    const bare = n => n.replace(/\bending\b/g, '').replace(/\s+/g, ' ').trim();
    const same = endings.filter(e => names(e).some(n => n === lower(query) || bare(n) === asked));
    if (same.length) return same;
    const words = asked.split(/[^a-z0-9]+/).filter(Boolean);
    const some = endings.filter(e => names(e).some(n => words.every(w => n.includes(w))));
    return some.length ? some : endings.filter(e => e.kind === asked);
  }
};
