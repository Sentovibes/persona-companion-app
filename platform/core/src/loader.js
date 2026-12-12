import {
  PERSONA_PATHS, FUSION_CHART_PATHS, SPECIAL_FUSION_PATHS, GEM_CHART_PATHS,
  ENEMY_PATHS, SKILL_PATHS, ITEM_PATHS, CLASSROOM_PATHS, SL_PATHS, REQUEST_PATHS
} from './constants.js';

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
    async getEnemies(gameId) {
      return normalizeList(await readJson(ENEMY_PATHS[gameId]), 'enemies');
    },
    async getSkills(gameId) {
      const list = normalizeList(await readJson(SKILL_PATHS[gameId]), 'skills');
      if (gameId === 'p4') {
        return list.filter(s => !/Shell of Denial/i.test(s?.name || '') && !/\bMarie\b|Hollow Forest/i.test(s?.effect || s?.description || ''));
      }
      return list;
    },
    async getItems(gameId) {
      return normalizeList(await readJson(ITEM_PATHS[gameId]), 'items');
    },
    async getClassroom(gameId) {
      const rows = flattenClassroom(await readJson(CLASSROOM_PATHS[gameId]));
      if (gameId === 'p4') {
        // Vanilla PS2 Persona 4 skips from December to 3/20 (Jan-Feb winter term is P4G-exclusive)
        return rows.filter(q => {
          const m = /^(\d{1,2})\/(\d{1,2})/.exec(String(q?.Date || '').trim());
          if (!m) return true;
          const mo = Number(m[1]);
          const day = Number(m[2]);
          return !(mo === 1 || mo === 2 || (mo === 3 && day < 20));
        });
      }
      return rows;
    },
    async getCrosswords(gameId) {
      if (gameId !== 'p5r') return [];
      return normalizeList(await readJson('classroom/p5_crossword_answers.json'), 'crosswords');
    },
    async getTvQuizzes(gameId) {
      if (gameId !== 'p5' && gameId !== 'p5r') return [];
      return normalizeList(await readJson('classroom/p5_tv_quiz_answers.json'), 'quizzes');
    },
    async getSocialLinks(gameId, { femc = false } = {}) {
      const key = gameId === 'p3p' && femc ? 'p3p_femc' : gameId;
      const raw = await readJson(SL_PATHS[key]);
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
          out[arcana] = data;
        }
        return out;
      }
      return raw;
    },
    async getRequests(gameId, { aigis = false } = {}) {
      const key = gameId === 'p3r' && aigis ? 'p3r_aigis' : gameId;
      const list = normalizeList(await readJson(REQUEST_PATHS[key]), 'requests');
      if (gameId === 'p5') {
        return list.filter(r =>
          !/\bDa'at\b/i.test(r?.location || '')
          && !/^1\/1[34]\b/.test(r?.available || '')
          && !/final palace/i.test(r?.available || '')
        );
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
      return entry?.bosses || [];
    },
    async getQuestGuides(gameId) {
      const all = await readJson('guides/quest_guides.json');
      return Array.isArray(all) ? all.filter(g => g.gameId === gameId) : [];
    },
    async getNegotiationData(series) {
      const all = await readJson('negotiation/negotiation_data.json');
      return all?.[series] || null;
    },
    async getLinkDeadlines(gameId) {
      const all = await readJson('guides/link_deadlines.json');
      return all?.[gameId] || null;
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
