import {
  PERSONA_PATHS, FUSION_CHART_PATHS, SPECIAL_FUSION_PATHS, GEM_CHART_PATHS,
  ENEMY_PATHS, SKILL_PATHS, ITEM_PATHS, CLASSROOM_PATHS,
  DUNGEON_PATHS, SL_PATHS, REQUEST_PATHS
} from './constants.js';
import { DayPlanner, editionOf } from './planner.js';

const P5_TV_QUIZ_QUESTIONS = {
  '6/23': 'Which of these acts is considered a crime of fraud?',
  '8/4': 'Which of these acts is considered theft under the law?',
  '9/22': 'What is the maximum penalty for theft under the Penal Code?',
  '9/29': 'Which of these acts is considered defamation under the law?',
  '11/10': 'Who is eligible to serve as a lay judge in a criminal trial?',
  '11/24': 'What happens when a vote in the National Diet ends in a tie?',
  '12/8': 'What crime is charged when someone acts with intent to kill, even if the victim survives?',
  '12/15': 'What is true regarding voluntary surrender (turning yourself in for a reduced sentence)?'
};

const P4_TEAMMATE_CONTEXT = {
  '4/20': "[Topic: How many parts are in Haruki Murakami's The Wind-Up Bird Chronicle?]",
  '9/28': "[Topic: What part of the body is the Adam's apple located in?]",
  '10/5': '[Topic: Where is Japan located on a foreign world map?]',
  '11/4': '[Topic: What kind of bird is a kanko-dori?]',
  '12/17': '[Topic: What is the meaning of the Japanese proverb about compassion?]',
  '12/21': "[Topic: Which Cleopatra was known as one of the world's three great beauties?]"
};

// The shared P5/P5R confidant file stores vanilla-only text as "P5 Task" / "P5 Guide" / "P5 Requirements".
function withVanillaP5Ranks(data) {
  const ranks = data?.['Rank Up Progression'];
  if (!ranks || typeof ranks !== 'object') return data;
  const out = {};
  for (const [rank, v] of Object.entries(ranks)) {
    if (!v || typeof v !== 'object') { out[rank] = v; continue; }
    const { 'P5 Task': task, 'P5 Guide': guide, 'P5 Requirements': needs, ...rest } = v;
    if (needs !== undefined) delete rest.Requirements;
    out[rank] = { ...rest, ...(needs ? { Requirements: needs } : {}), ...(task ? { Task: task } : {}), ...(guide ? { Guide: guide } : {}) };
  }
  return { ...data, 'Rank Up Progression': out };
}

function withoutVanillaP5Fields(raw) {
  const out = {};
  for (const [arcana, data] of Object.entries(raw || {})) {
    const ranks = data?.['Rank Up Progression'];
    if (!ranks || typeof ranks !== 'object') { out[arcana] = data; continue; }
    const clean = {};
    for (const [rank, v] of Object.entries(ranks)) {
      if (!v || typeof v !== 'object') { clean[rank] = v; continue; }
      const { 'P5 Task': _t, 'P5 Guide': _g, 'P5 Requirements': _r, ...rest } = v;
      clean[rank] = rest;
    }
    out[arcana] = { ...data, 'Rank Up Progression': clean };
  }
  return out;
}

function cleanClassroomText(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/\bFour Color Therom\b/g, 'Four Color Theorem')
    .replace(/\b1:1:618\b/g, '1:1.618')
    .replace(/\bNagarasawa\b/g, 'Nagaragawa')
    .replace(/\bCrows eyes\b/g, "Crow's eyes")
    .replace(/\bTsukini:/g, 'Tsukimi:')
    .replace(/<protagonist>/gi, 'Protagonist')
    .replace(/\bthe the\b/gi, 'the')
    .replace(/disproven!\/Something about laborers\?/i, 'disproven?')
    .replace(/\bHeian-ero\b/g, 'Heian-era')
    .replace(/\bWhich roman goddess\b/g, 'Which Roman goddess')
    .replace(/\bTaira No Masakado\b/g, 'Taira no Masakado');
}

const AIGIS_REQUEST_BACKFILL = {
  1: { remarks: 'Buy from Aohige Pharmacy; Unlocks #2' },
  6: { available: 'Complete #5', reward: 'Endure Skill Card' },
  7: { available: 'Reach Antenora', reward: 'Quality Nihil Ore x1' },
  8: { available: 'Complete #6', reward: 'Multi-Target Boost Skill Card' },
  9: { available: 'Reach Ptolomea', reward: 'Prime Nihil Ore x1' },
  10: { available: 'Reach Judecca', reward: 'AS Refined Material x1' },
  11: { available: 'Complete #8', reward: 'Nihil White Model x1' },
  15: { reward: 'Magic Mirror x3' },
  16: { reward: 'Atrophying Sutra x4' },
  20: { reward: 'Debilitator Sutra x3' },
  22: { reward: 'Maid Outfit (Metis)' },
  23: { reward: 'Black Leotard (Metis)' },
  24: { reward: 'Shujin Academy Uniform (Metis)' },
  25: { reward: 'Yasogami High Uniform (Metis)' },
  26: { reward: 'Velvet Outfit (Metis)' },
  27: { available: 'Reach Caina', reward: 'Onyx x7' },
  28: { reward: 'ASIII Custom Part x1' },
  29: { available: 'Reach Ptolomea', reward: 'TE Custom Part x1' },
  31: { available: 'Caina Monad Door', reward: 'Judgement Tarot x1' },
  32: { available: 'Antenora Monad Door', reward: 'Devil Tarot x1' },
  33: { available: 'Ptolomea Monad Door', reward: 'Temperance Tarot x1' },
  34: { available: 'Ptolomea Monad Door', reward: 'Tower Tarot x1' },
  35: { available: 'Judecca Monad Door', reward: 'Sun Tarot x1' },
  36: { available: 'Judecca Monad Door', reward: 'Star Tarot x1' },
  37: { available: 'Antenora Monad Door', reward: 'Book of Samech x1' },
  38: { available: 'Ptolomea Monad Door', reward: 'Book of Ayin x1' },
  39: { available: 'Ptolomea Monad Door', reward: 'Book of Pe x1' },
  40: { available: 'Ptolomea Monad Door', reward: 'Book of Tsadi x1' },
  41: { available: 'Ptolomea Monad Door', reward: 'Book of Qof x1' },
  42: { available: 'Empyrean Monad Door', reward: 'Book of Resh x1' },
  52: { reward: 'Precious Egg x2' },
  54: { reward: 'AS Generic Material x3' },
  55: { reward: 'Emerald x3' },
  57: { reward: 'Homunculus x3' },
  58: { available: 'Register Succubus & Incubus', reward: 'Bus Stop Sign x1' },
  59: { available: 'Defeat The Reaper', reward: 'Divine Pillar x1' }
};

export function stripBom(text) {
  return typeof text === 'string' ? text.replace(/^\uFEFF/, '') : '';
}

export function normalizeList(raw, key) {
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw[key])) return raw[key];
  if (raw && typeof raw === 'object') {
    return Object.entries(raw).map(([k, v]) => (v && typeof v === 'object' ? { name: v.name || k, ...v } : { name: k, value: v }));
  }
  return [];
}

/**
 * Flatten classroom JSON (supports both month-nested { April: { Classroom: { "4/12": [...] } } }
 * and flat array formats) into [{ Date, Month, Type, Question, Answer, Choice }].
 */
export function flattenClassroom(raw) {
  if (Array.isArray(raw)) return raw;
  const rows = [];
  if (!raw || typeof raw !== 'object') return rows;
  for (const [month, sections] of Object.entries(raw)) {
    if (!sections || typeof sections !== 'object') continue;
    for (const [sectionName, dates] of Object.entries(sections)) {
      if (Array.isArray(dates)) {
        for (const q of dates) rows.push({ Month: month, Type: sectionName, ...q });
      } else if (dates && typeof dates === 'object') {
        for (const [date, list] of Object.entries(dates)) {
          const items = Array.isArray(list) ? list : [list];
          for (const q of items) {
            if (q && typeof q === 'object') {
              rows.push({
                Month: month,
                Type: sectionName,
                Date: q.Date || date,
                Question: q.Question || q.question || '',
                Answer: q.Answer || q.answer || '',
                Choice: q.Choice ?? q.choice ?? null
              });
            }
          }
        }
      }
    }
  }
  return rows;
}

/**
 * Creates a runtime-agnostic DataLoader using an injected fetch function.
 * On Cloudflare Workers, pass `fetcher: req => env.ASSETS.fetch(req)` with `baseUrl: 'https://assets.local'`
 * to read bundled static JSON directly from the edge runtime without self-fetching the public Worker URL.
 */
export function createFetchDataLoader({ fetcher, baseUrl = 'https://assets.local' }) {
  const cache = new Map();
  const base = baseUrl.replace(/\/+$/, '');

  async function readJson(relPath) {
    if (cache.has(relPath)) return cache.get(relPath);
    const url = `${base}/${relPath.replace(/^\/+/, '')}`;
    const res = await fetcher(new Request(url, { method: 'GET' }));
    if (!res || !res.ok) {
      throw new Error(`Failed to load dataset "${relPath}" (HTTP ${res?.status ?? 'ERR'})`);
    }
    const text = stripBom(await res.text());
    const parsed = JSON.parse(text);
    cache.set(relPath, parsed);
    return parsed;
  }

  return createGameDataFacade(readJson);
}

export function createGameDataFacade(readJson) {
  return {
    readJson,
    async getPersonas(gameId, { aigis = false } = {}) {
      const key = gameId === 'p3r' && aigis ? 'p3r_aigis' : gameId;
      const map = await readJson(PERSONA_PATHS[key]);
      for (const [name, data] of Object.entries(map)) {
        if (data && !data.name) data.name = name;
      }
      return map;
    },
    async getFusionBundle(gameId, { aigis = false } = {}) {
      const [personas, chart, rawSpecial, gemChart] = await Promise.all([
        this.getPersonas(gameId, { aigis }),
        readJson(FUSION_CHART_PATHS[gameId]),
        readJson(SPECIAL_FUSION_PATHS[gameId]),
        GEM_CHART_PATHS[gameId] ? readJson(GEM_CHART_PATHS[gameId]) : Promise.resolve(null)
      ]);
      let special = rawSpecial;
      if ((gameId === 'p3fes' || gameId === 'p3p') && personas['Orpheus Telos'] && !rawSpecial['Orpheus Telos']) {
        special = {
          ...rawSpecial,
          'Orpheus Telos': [['Thanatos', 'Asura', 'Chi You', 'Metatron', 'Helel', 'Messiah']]
        };
      }
      return { personas, chart, special, gemChart };
    },
    async getEnemies(gameId, { aigis } = {}) {
      const list = normalizeList(await readJson(ENEMY_PATHS[gameId]), 'enemies');
      if (gameId === 'p3r' && typeof aigis === 'boolean') {
        return list.filter(e => Boolean(e?.episodeAigis) === aigis);
      }
      return list;
    },
    async getSkills(gameId) {
      const list = normalizeList(await readJson(SKILL_PATHS[gameId]), 'skills');
      if (gameId === 'p4') {
        return list.filter(s => !/Shell of Denial/i.test(s?.name || '') && !/\bMarie\b|Hollow Forest/i.test(s?.effect || s?.description || ''));
      }
      return list;
    },
    async getItems(gameId, { aigis = false } = {}) {
      const base = normalizeList(await readJson(ITEM_PATHS[gameId]), 'items');
      if (gameId !== 'p3r') return base;
      if (!aigis) return base.filter(it => it?.episodeAigis !== true);
      const aigisItems = normalizeList(await readJson(ITEM_PATHS.p3r_aigis), 'items')
        .map(it => (it && typeof it === 'object' ? { ...it, episodeAigis: true } : it));
      const names = new Set(aigisItems.map(it => it?.name));
      return base.filter(it => it?.episodeAigis !== true && !names.has(it?.name)).concat(aigisItems);
    },
    async getClassroom(gameId) {
      const isP4 = gameId === 'p4' || gameId === 'p4g';
      let rows = flattenClassroom(await readJson(CLASSROOM_PATHS[gameId])).map(q => {
        const normDate = DayPlanner.normalize(q.Date);
        const derivedMonth = normDate ? DayPlanner.monthName(normDate) : null;
        let question = cleanClassroomText(q.Question);
        if (isP4 && normDate === '7/23' && /^Final day of midterms$/i.test(question)) {
          question = 'Final day of finals';
        }
        if (isP4 && normDate && P4_TEAMMATE_CONTEXT[normDate] && !question.includes('[Topic:')) {
          question = `${question} ${P4_TEAMMATE_CONTEXT[normDate]}`;
        }
        return {
          ...q,
          Month: derivedMonth || q.Month,
          Question: question,
          Answer: cleanClassroomText(q.Answer),
          Choice: q.Choice === 0 ? null : (q.Choice ?? null)
        };
      });
      if (gameId === 'p4') {
        // Vanilla PS2 Persona 4 skips from December to 3/20 (Jan-Feb winter term is P4G-exclusive)
        rows = rows.filter(q => {
          const m = /^(\d{1,2})\/(\d{1,2})/.exec(String(q?.Date || '').trim());
          if (!m) return true;
          const mo = Number(m[1]);
          const day = Number(m[2]);
          return !(mo === 1 || mo === 2 || (mo === 3 && day < 20));
        });
      }
      if (gameId === 'p4g' && !rows.some(r => DayPlanner.normalize(r.Date) === '2/10')) {
        rows.push({
          Month: 'February',
          Type: 'Exam',
          Date: '2/10',
          Question: 'Final day of finals',
          Answer: 'Automatic based on Knowledge stat',
          Choice: null
        });
      }
      // Sort chronologically by in-game date (keeps Exam rows in date order instead of after month's Classroom rows)
      return rows.sort((a, b) => (DayPlanner.ordinal(a.Date) ?? Infinity) - (DayPlanner.ordinal(b.Date) ?? Infinity));
    },
    async getCrosswords(gameId) {
      if (gameId !== 'p5r') return [];
      return normalizeList(await readJson('classroom/p5_crossword_answers.json'), 'crosswords').map(c => ({
        ...c,
        clue: cleanClassroomText(c.clue)
      }));
    },
    async getTvQuizzes(gameId) {
      if (gameId !== 'p5' && gameId !== 'p5r') return [];
      // Only 3 of the 11 questions are sourced. The others in P5_TV_QUIZ_QUESTIONS were
      // reconstructed from the known answers, so they are flagged as approximate.
      return normalizeList(await readJson('classroom/p5_tv_quiz_answers.json'), 'quizzes').map(q => {
        if (q.question) return { ...q, questionApproximate: false };
        const approx = P5_TV_QUIZ_QUESTIONS[q.date] || null;
        return {
          ...q,
          question: approx,
          questionApproximate: Boolean(approx),
          ...(approx ? { questionNote: 'Reconstructed from the answer, not the exact in-game wording. Pick the choice that matches the answer text.' } : {})
        };
      });
    },
    async getSocialLinks(gameId, { femc = false } = {}) {
      const key = gameId === 'p3p' && femc ? 'p3p_femc' : gameId;
      let raw = await readJson(SL_PATHS[key]);
      if (gameId === 'p4' || gameId === 'p4g') {
        raw = Object.fromEntries(Object.entries(raw || {}).map(([arcana, data]) => [arcana, data?.Details?.Schedule
          ? { ...data, Details: { ...data.Details, Schedule: editionOf(gameId, data.Details.Schedule) } } : data]));
      }
      if (gameId === 'p4') {
        const out = {};
        for (const [arcana, data] of Object.entries(raw || {})) {
          if (data?.['P4G Exclusive'] || data?.Details?.['P4G Exclusive']) continue;
          out[arcana] = data;
        }
        return out;
      }
      if (gameId === 'p5') {
        const out = {};
        for (const [arcana, data] of Object.entries(raw || {})) {
          if (data?.['P5R Exclusive'] || data?.Details?.['P5R Exclusive']) continue;
          if (arcana === 'Justice' && (data?.['P5R Reworked'] || data?.Details?.['P5R Reworked'])) {
            out[arcana] = {
              Details: {
                Trigger: 'Automatic on June 10 (main story progression)',
                Schedule: 'Automatic (Story Progression)',
                'Time of Day': 'Story Events',
                Location: 'Main Story (Manual Kichijoji hangouts were added in Persona 5 Royal)'
              },
              'Rank Up Progression': {
                'Rank 1–10': 'In vanilla Persona 5, Goro Akechi (Justice) advances automatically through story events from June 10 through November/December. Dialogue choices do not grant Confidant points; manual hangouts and Rank 1–8 dialogue choices are exclusive to Persona 5 Royal (use game: "p5r").'
              }
            };
            continue;
          }
          out[arcana] = withVanillaP5Ranks(data);
        }
        return out;
      }
      if (gameId === 'p5r') return withoutVanillaP5Fields(raw);
      return raw;
    },
    async getRequests(gameId, { aigis = false } = {}) {
      const key = gameId === 'p3r' && aigis ? 'p3r_aigis' : gameId;
      const list = normalizeList(await readJson(REQUEST_PATHS[key]), 'requests');
      if (gameId === 'p5') {
        return list.filter(r => !r?.royalOnly);
      }
      if (gameId === 'p3r' && aigis) {
        return list.map(r => {
          const patch = AIGIS_REQUEST_BACKFILL[Number(r?.id)];
          if (!patch) return r;
          return {
            ...r,
            available: r.available?.trim() ? r.available : (patch.available || '-'),
            reward: r.reward?.trim() ? r.reward : (patch.reward || ''),
            ...(patch.remarks ? { remarks: patch.remarks } : {})
          };
        });
      }
      return list;
    },
    async getDayGuides(gameId) {
      const all = await readJson('guides/day_guides.json');
      const entry = Array.isArray(all) ? all.find(g => g.gameId === gameId) : null;
      return entry?.months || [];
    },
    async getBossGuides(gameId) {
      const all = await readJson('guides/boss_guides.json');
      const entry = Array.isArray(all) ? all.find(g => g.gameId === gameId) : null;
      const bosses = entry?.bosses || [];
      if (gameId !== 'p3r') return bosses;
      const fixP3rTerms = text => (typeof text === 'string'
        ? text
          .replace(/\bMind Charge\b/g, 'Concentrate')
          .replace(/\bArmageddon Fusion Spell\b/g, 'Armageddon Theurgy')
        : text);
      return bosses.map(b => ({
        ...b,
        strategy: fixP3rTerms(b.strategy),
        buildPrep: fixP3rTerms(b.buildPrep)
      }));
    },
    async getQuestGuides(gameId) {
      const all = await readJson('guides/quest_guides.json');
      return Array.isArray(all) ? all.filter(g => g.gameId === gameId) : [];
    },
    async getNegotiationData(series) {
      const all = await readJson('negotiation/negotiation_data.json');
      const raw = all?.[series] || null;
      if (series === 'p3' && raw && Array.isArray(raw.dungeon_personas)) {
        const cleanFloor = s => (typeof s === 'string'
          ? s
            .replace(/(\d+\s*-\s*\d+)\s+(?=\d+\s*-\s*\d+)/g, '$1; ')
            .replace(/;+/g, ';')
            .replace(/\s*;\s*/g, '; ')
            .replace(/;\s*$/, '')
            .trim()
          : s);
        const cleanNote = s => (typeof s === 'string' ? s.replace(/\b2st\b/gi, '2nd') : s);
        return {
          ...raw,
          dungeon_personas: raw.dungeon_personas.map(block => ({
            ...block,
            personas: Array.isArray(block.personas)
              ? block.personas.map(p => ({ ...p, floor: cleanFloor(p.floor), note: cleanNote(p.note) }))
              : block.personas
          }))
        };
      }
      return raw;
    },
    async getLinkDeadlines(gameId) {
      const all = await readJson('guides/link_deadlines.json');
      return all?.[gameId] || null;
    },
    /** { stats: [{ name, levels }], needs: [{ link, rank, stat, level }] } */
    async getSocialStats(gameId, { femc = false } = {}) {
      const all = await readJson('guides/social_stats.json');
      return all?.games?.[gameId === 'p3p' && femc ? 'p3p_femc' : gameId] || null;
    },
    async getDungeons(gameId) {
      return readJson(DUNGEON_PATHS[gameId]);
    },
    async getEndings(gameId) {
      const all = await readJson('guides/endings.json');
      return all?.[gameId] || [];
    },
    /** Which artwork files exist on the public site; null when the index is missing. */
    async getImageIndex() {
      try {
        return await readJson('image-index.json');
      } catch {
        return null;
      }
    },
    async getSpoilerDates() {
      return readJson('guides/spoiler_dates.json');
    }
  };
}
