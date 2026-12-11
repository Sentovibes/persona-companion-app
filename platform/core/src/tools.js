import { GAME_LABELS, VALID_GAMES, decodeResists, normalizeGameId } from './constants.js';
import { calcFusionRecipes, calcTriangleRecipes, estimatePersonaCost, fuseForward, fusionArcana, fusionLevel, getRecipeTotalCost, indexFusionData } from './fusion.js';
import { DayPlanner, LinkAvailability } from './planner.js';
import { ItemFilters, Shops } from './shops.js';
import { inheritanceText, planSkills } from './skill-planner.js';
import { hidesBoss, hidesBossGuide, hidesLink } from './spoilers.js';

const GAME_DESC = `Game ID: ${VALID_GAMES.join(', ')}`;
const clampLimit = (v, def = 10, max = 30) => Math.max(1, Math.min(max, Number(v) || def));
const normText = s => String(s || '').trim().toLowerCase();
const looseNorm = s => normText(s).replace(/[^a-z0-9]/g, '');

const PERSONA_ALIASES = {
  yoshi: 'yoshitsune',
  ino: 'izanagi-no-okami',
  izo: 'izanagi-no-okami',
  'ino picaro': 'izanagi-no-okami picaro'
};

const LINK_ALIASES = {
  akechi: 'justice',
  goro: 'justice',
  ryuji: 'chariot',
  ann: 'lovers',
  yusuke: 'emperor',
  makoto: 'priestess',
  futaba: 'hermit',
  haru: 'empress',
  sojiro: 'hierophant',
  takemi: 'death',
  kawakami: 'temperance',
  hifumi: 'star',
  mishima: 'moon',
  yoshida: 'sun',
  shinya: 'tower',
  iwai: 'hanged man',
  chihaya: 'fortune',
  ohya: 'devil',
  maruki: 'councillor',
  sumire: 'faith',
  kasumi: 'faith',
  yukari: 'lovers',
  mitsuru: 'empress',
  aigis: 'aeon',
  fuuka: 'priestess',
  akihiko: 'star',
  junpei: 'magician',
  adachi: 'jester',
  naoto: 'fortune',
  yosuke: 'magician',
  chie: 'chariot',
  yukiko: 'priestess',
  kanji: 'emperor',
  rise: 'lovers',
  dojima: 'hierophant',
  nanako: 'justice',
  marie: 'aeon'
};

export function resolveQueryAlias(query, kind = 'persona') {
  const q = normText(query);
  const lq = looseNorm(query);
  if (kind === 'link') return LINK_ALIASES[q] || LINK_ALIASES[lq] || query;
  if (kind === 'any') return PERSONA_ALIASES[q] || PERSONA_ALIASES[lq] || LINK_ALIASES[q] || LINK_ALIASES[lq] || query;
  return PERSONA_ALIASES[q] || PERSONA_ALIASES[lq] || query;
}

function findByName(mapOrList, query, nameOf = x => x.name, aliasKind = 'persona') {
  const resolved = resolveQueryAlias(query, aliasKind);
  const q = normText(resolved);
  const lq = looseNorm(resolved);
  if (!q) return null;
  if (!Array.isArray(mapOrList)) {
    const entries = Object.entries(mapOrList);
    const exact = entries.find(([k]) => k.toLowerCase() === q || looseNorm(k) === lq);
    if (exact) return { name: exact[0], ...exact[1] };
    const partial = entries.find(([k]) => k.toLowerCase().includes(q) || looseNorm(k).includes(lq));
    return partial ? { name: partial[0], ...partial[1] } : null;
  }
  return mapOrList.find(x => normText(nameOf(x)) === q || looseNorm(nameOf(x)) === lq)
    || mapOrList.find(x => normText(nameOf(x)).includes(q) || looseNorm(nameOf(x)).includes(lq))
    || null;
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
        category: { type: 'string', enum: ['all', 'personas', 'enemies', 'skills', 'items', 'links', 'requests'], description: 'Optional category filter (default: all)' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis data' },
        limit: { type: 'integer', description: 'Max results (default 10, max 25)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key (pc_...) for spoiler date & owned tags' }
      },
      required: ['game', 'query']
    }
  },
  {
    name: 'get_persona',
    description: 'Get full stats, elemental affinities, skills, inheritance rules, and heart/itemization rewards for a Persona.',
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
    description: 'Forward fusion (2-way, 3-way triangle, special, treasure demon) OR reverse fusion recipes sorted by cheapest Yen cost.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        ingredients: { type: 'array', items: { type: 'string' }, description: '2+ Persona names to fuse forward' },
        target: { type: 'string', description: 'Target Persona name for reverse recipe lookup' },
        includeTriangle: { type: 'boolean', description: 'Include 3-way triangle recipes (P3FES/P3P/P4/P4G)' },
        ownedOnly: { type: 'boolean', description: 'Only return recipes using Personas registered in the user vault' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis fusion table' },
        limit: { type: 'integer', description: 'Max recipes returned (default 8)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key for ownedOnly filtering' }
      },
      required: ['game']
    }
  },
  {
    name: 'plan_skill_route',
    description: 'Find optimal multi-step fusion routes to put up to 4 skills onto a target Persona, ranked by owned Personas and player level.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        target: { type: 'string', description: 'Target Persona name' },
        skills: { type: 'array', items: { type: 'string' }, description: 'Up to 4 desired skill names' },
        playerLevel: { type: 'integer', description: 'Optional player level cap (1-99)' },
        aigis: { type: 'boolean', description: 'Use P3R Episode Aigis compendium' },
        limit: { type: 'integer', description: 'Max routes returned (default 5)' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key to rank by owned Personas' }
      },
      required: ['game', 'target', 'skills']
    }
  },
  {
    name: 'get_enemy_or_boss',
    description: 'Look up enemy/shadow weaknesses, resistances, stats, drops, locations, and boss strategy guides (spoiler-aware).',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        name: { type: 'string', description: 'Enemy or boss name' },
        revealSpoilers: { type: 'boolean', description: 'Explicitly reveal late-game boss spoilers' },
        syncKey: { type: 'string', description: 'Optional Vault Sync Key for date-based spoiler filtering' }
      },
      required: ['game', 'name']
    }
  },
  {
    name: 'get_social_link',
    description: 'Get Social Link / Confidant dialogue answers, schedule, availability, and rank rewards.',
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
    name: 'get_classroom_answer',
    description: 'Look up classroom questions, exam answers, and P5/P5R crosswords by in-game date (e.g. "5/10") or keyword.',
    inputSchema: {
      type: 'object',
      properties: {
        game: { type: 'string', description: GAME_DESC },
        date: { type: 'string', description: 'In-game date in M/D format (e.g. "4/12")' },
        query: { type: 'string', description: 'Keyword from the question or crossword clue' },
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
        limit: { type: 'integer', description: 'Max entries returned (default 10)' }
      },
      required: ['game']
    }
  },
  {
    name: 'get_today_plan',
    description: 'Get a complete day-by-day briefing for an in-game date: classroom answers, crossword, day guide, available Social Links/Confidants, upcoming exams/deadlines, and link deadline warnings.',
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
    description: 'Read a player’s saved playthrough progress (current in-game date, Confidant/Social Link ranks, owned Personas, completed days & requests).',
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
        completeDay: { type: 'boolean', description: 'Mark currentDay as completed' },
        advanceDay: { oneOf: [{ type: 'boolean' }, { type: 'integer' }], description: 'Mark currentDay done and advance 1 (true) or N days' },
        setLinkRanks: { type: 'object', additionalProperties: { type: 'integer' }, description: 'Map of Arcana name to rank 1-10 (e.g. {"Chariot": 7})' },
        addOwnedPersonas: { type: 'array', items: { type: 'string' }, description: 'Persona names to mark registered/owned' },
        completeRequests: { type: 'array', items: { type: 'string' }, description: 'Request/Quest names to mark done' },
        batch: {
          type: 'array',
          description: 'Optional list of sequential progress patches applied atomically in a single write',
          items: { type: 'object' }
        },
        noSpoilersMode: { type: 'boolean', description: 'Toggle date-based No Spoilers Mode' },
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
    name: 'sync_backup',
    description: 'Export or merge-import a full Persona Companion App JSON backup (100% compatible with Android app & Web PWA).',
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

export function createPersonaToolkit({ dataLoader, vaultService, defaultLocalVaultId = null }) {
  const fusionCache = new Map();

  async function getFusionIndex(gameId, { aigis = false } = {}) {
    const cacheKey = `${gameId}:${aigis ? 1 : 0}`;
    if (fusionCache.has(cacheKey)) return fusionCache.get(cacheKey);
    const bundle = await dataLoader.getFusionBundle(gameId, { aigis });
    const idx = indexFusionData(gameId, bundle.personas, bundle.special, bundle.chart, bundle.gemChart);
    fusionCache.set(cacheKey, idx);
    return idx;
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

  function ownedSetFor(payload, gameId) {
    const set = new Set();
    for (const raw of payload?.ownedPersonas || []) {
      const cleaned = String(raw).replace(/^p[345]_/, '');
      if (cleaned.startsWith(`${gameId}_`)) set.add(cleaned.slice(gameId.length + 1));
    }
    return set;
  }

  function spoilerSettings(payload, gameId, revealSpoilers = false) {
    const enabled = !revealSpoilers && payload?.preferences?.no_spoilers_mode !== 'false';
    const currentDate = payload?.currentDays?.[gameId] || null;
    return { enabled, currentDate };
  }

  function requireGame(raw) {
    const id = normalizeGameId(raw);
    if (!id) throw new Error(`Invalid game "${raw}". Supported: ${VALID_GAMES.join(', ')}`);
    return id;
  }

  const handlers = {
    async search_game_data(args, ctx) {
      const game = requireGame(args.game);
      const resolvedQuery = resolveQueryAlias(args.query);
      const q = normText(resolvedQuery);
      const lq = looseNorm(resolvedQuery);
      const rawQ = normText(args.query);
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
        const personas = await dataLoader.getPersonas(game, { aigis: Boolean(args.aigis) });
        const owned = ownedSetFor(vault?.payload, game);
        for (const [name, p] of Object.entries(personas)) {
          if (matches(name) || matches(fusionArcana(p))) {
            results.push({ type: 'persona', name, arcana: fusionArcana(p), level: fusionLevel(p), owned: owned.has(name) });
          }
        }
      }
      if (category === 'all' || category === 'enemies') {
        const enemies = await dataLoader.getEnemies(game);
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
          if (matches(s.name) || matches(s.effect || s.description)) {
            results.push({ type: 'skill', name: s.name, element: s.element || s.type || '', cost: s.cost || '', effect: s.effect || s.description || '' });
          }
        }
      }
      if (category === 'all' || category === 'items') {
        const items = await dataLoader.getItems(game);
        for (const i of items) {
          if (matches(i.name) || matches(i.effect || i.description)) {
            results.push({ type: 'item', name: i.name, category: i.category || '', effect: i.effect || i.description || '' });
          }
        }
      }
      if (category === 'all' || category === 'links') {
        const links = await dataLoader.getSocialLinks(game);
        for (const arcana of Object.keys(links || {})) {
          if (matches(arcana)) {
            const hidden = hidesLink({ enabled: sp.enabled, gameId: game, arcana, currentDate: sp.currentDate, spoilerDates });
            results.push({ type: 'social_link', arcana: hidden ? '[Spoiler Link]' : arcana });
          }
        }
      }
      if (category === 'all' || category === 'requests') {
        const reqs = await dataLoader.getRequests(game, { aigis: Boolean(args.aigis) });
        for (const r of reqs) {
          if (matches(r.name) || matches(r.target || r.description)) {
            results.push({ type: 'request', name: r.name, available: r.available || '', reward: r.reward || '' });
          }
        }
      }

      return { game, query: args.query, resolvedQuery: resolvedQuery !== args.query ? resolvedQuery : undefined, total: results.length, results: results.slice(0, limit) };
    },

    async get_persona(args, ctx) {
      const game = requireGame(args.game);
      const personas = await dataLoader.getPersonas(game, { aigis: Boolean(args.aigis) });
      const found = findByName(personas, args.name);
      if (!found) return { error: `Persona "${args.name}" not found in ${GAME_LABELS[game]}.` };
      const vault = await loadVaultContext(args, ctx);
      const owned = ownedSetFor(vault?.payload, game).has(found.name);
      return {
        game,
        name: found.name,
        arcana: fusionArcana(found),
        level: fusionLevel(found),
        owned,
        summonCostYen: estimatePersonaCost(fusionLevel(found)),
        stats: found.stats || null,
        affinities: decodeResists(game, found.resists),
        inheritance: inheritanceText(game, found.inherits),
        heartItem: found.heart || null,
        itemization: found.item || found.itemr ? { normal: found.item || null, alarm: found.itemr || null } : null,
        skills: found.skills || {}
      };
    },

    async fuse_personas(args, ctx) {
      const game = requireGame(args.game);
      const idx = await getFusionIndex(game, { aigis: Boolean(args.aigis) });
      const limit = clampLimit(args.limit, 8, 25);

      if (Array.isArray(args.ingredients) && args.ingredients.length >= 2) {
        const resolved = args.ingredients.map(n => findByName(idx.personaMap, n)?.name || n);
        const result = fuseForward(idx, resolved);
        if (!result) return { game, mode: 'forward', ingredients: resolved, result: null, note: 'No valid fusion result for these ingredients.' };
        return {
          game,
          mode: 'forward',
          ingredients: resolved,
          result: {
            name: result.name,
            arcana: fusionArcana(result.data),
            level: fusionLevel(result.data),
            isSpecial: result.isSpecial,
            affinities: decodeResists(game, result.data.resists)
          }
        };
      }

      if (args.target) {
        const found = findByName(idx.personaMap, args.target);
        if (!found) return { error: `Persona "${args.target}" not found in ${GAME_LABELS[game]}.` };
        const vault = await loadVaultContext(args, ctx);
        const owned = ownedSetFor(vault?.payload, game);
        let recipes = calcFusionRecipes(idx, found.name);
        if (args.includeTriangle && !idx.isTriangular) {
          recipes = [...recipes, ...calcTriangleRecipes(idx, found.name, 40)]
            .sort((a, b) => getRecipeTotalCost(a) - getRecipeTotalCost(b));
        }
        if (args.ownedOnly) {
          recipes = recipes.filter(r => r.every(ing => owned.has(ing.name)));
        }
        return {
          game,
          mode: 'reverse',
          target: found.name,
          isSpecial: Boolean(idx.specialData[found.name]),
          totalRecipes: recipes.length,
          recipes: recipes.slice(0, limit).map(r => ({
            ingredients: r.map(ing => ({ name: ing.name, level: fusionLevel(ing.data), owned: owned.has(ing.name) })),
            costYen: getRecipeTotalCost(r)
          }))
        };
      }

      return { error: 'Provide either "ingredients" (2+ Persona names) for forward fusion, or "target" for reverse recipes.' };
    },

    async plan_skill_route(args, ctx) {
      const game = requireGame(args.game);
      const idx = await getFusionIndex(game, { aigis: Boolean(args.aigis) });
      const skillsList = await dataLoader.getSkills(game);
      const target = findByName(idx.personaMap, args.target);
      if (!target) return { error: `Persona "${args.target}" not found in ${GAME_LABELS[game]}.` };
      const vault = await loadVaultContext(args, ctx);
      const owned = ownedSetFor(vault?.payload, game);
      const plan = planSkills({
        fusionIndex: idx,
        skillsList,
        targetName: target.name,
        skillNames: args.skills,
        owned,
        level: Number(args.playerLevel) || 0,
        limit: clampLimit(args.limit, 5, 15)
      });
      if (!plan) return { error: 'Could not build skill plan; provide at least 1 valid skill.' };
      return {
        game,
        target: plan.targetName,
        naturalSkills: plan.naturalSkills,
        planned: plan.planned,
        notPlanned: plan.notPlanned,
        blocked: plan.blocked,
        unlearned: plan.unlearned,
        itemizers: plan.itemizers,
        unlocks: plan.unlocks,
        totalRoutes: plan.totalRoutes,
        routes: plan.routes.map(r => ({
          route: r.key,
          fusions: r.fusions,
          costYen: r.cost,
          maxLevel: r.level,
          needsLevel: r.needsLevel,
          missing: r.missing
        }))
      };
    },

    async get_enemy_or_boss(args, ctx) {
      const game = requireGame(args.game);
      const [enemies, bossGuides, vault, spoilerDates] = await Promise.all([
        dataLoader.getEnemies(game),
        dataLoader.getBossGuides(game),
        loadVaultContext(args, ctx),
        dataLoader.getSpoilerDates()
      ]);
      const sp = spoilerSettings(vault?.payload, game, Boolean(args.revealSpoilers));
      const enemy = findByName(enemies, args.name);
      const guide = findByName(bossGuides, args.name);
      if (!enemy && !guide) return { error: `Enemy or boss "${args.name}" not found in ${GAME_LABELS[game]}.` };

      const enemyHidden = enemy && hidesBoss({ enabled: sp.enabled, gameId: game, name: enemy.name, currentDate: sp.currentDate, spoilerDates });
      const guideHidden = guide && hidesBossGuide({ enabled: sp.enabled, gameId: game, title: guide.name, currentDate: sp.currentDate, spoilerDates });
      if (enemyHidden || (!enemy && guideHidden)) {
        return {
          game,
          spoilerHidden: true,
          message: `This boss is concealed by No Spoilers Mode (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.`
        };
      }

      return {
        game,
        enemy: enemy ? {
          name: enemy.name,
          arcana: enemy.arcana || '',
          level: enemy.level,
          hp: enemy.hp,
          sp: enemy.sp,
          area: enemy.area || enemy.location || '',
          affinities: decodeResists(game, enemy.resists),
          skills: enemy.skills || [],
          drops: enemy.drops || enemy.drop || null
        } : null,
        bossGuide: guide && !guideHidden ? {
          name: guide.name,
          level: guide.level,
          location: guide.location,
          weaknesses: guide.weaknesses,
          resistances: guide.resistances,
          strategy: guide.strategy
        } : null
      };
    },

    async get_social_link(args, ctx) {
      const game = requireGame(args.game);
      const [links, vault, spoilerDates] = await Promise.all([
        dataLoader.getSocialLinks(game, { femc: Boolean(args.femc) }),
        loadVaultContext(args, ctx),
        dataLoader.getSpoilerDates()
      ]);
      const sp = spoilerSettings(vault?.payload, game, Boolean(args.revealSpoilers));
      const entries = Object.entries(links || {});
      const q = normText(resolveQueryAlias(args.arcanaOrName, 'link'));
      const match = entries.find(([arcana]) => arcana.toLowerCase() === q)
        || entries.find(([arcana, data]) => arcana.toLowerCase().includes(q) || JSON.stringify(data).toLowerCase().includes(q));
      if (!match) return { error: `Social Link / Confidant "${args.arcanaOrName}" not found in ${GAME_LABELS[game]}.` };

      const [arcana, data] = match;
      if (hidesLink({ enabled: sp.enabled, gameId: game, arcana, currentDate: sp.currentDate, spoilerDates })) {
        return {
          game,
          spoilerHidden: true,
          message: `This Social Link is concealed by No Spoilers Mode (current date: ${sp.currentDate || 'not set'}). Pass revealSpoilers: true to view.`
        };
      }

      const savedRank = vault?.payload?.socialLinkRanks?.[`${game}_${arcana}`] || 0;
      if (args.rank && data && typeof data === 'object') {
        const rStr = String(args.rank);
        const rankEntry = Object.entries(data).find(([k]) => new RegExp(`\\bRank\\s*${rStr}\\b`, 'i').test(k));
        return {
          game,
          arcana,
          savedRank,
          requestedRank: args.rank,
          details: rankEntry ? { [rankEntry[0]]: rankEntry[1] } : null
        };
      }

      return {
        game,
        arcana,
        savedRank,
        ranks: Object.keys(data || {}),
        data
      };
    },

    async get_classroom_answer(args) {
      const game = requireGame(args.game);
      const [questions, crosswords] = await Promise.all([
        dataLoader.getClassroom(game),
        dataLoader.getCrosswords(game)
      ]);
      const limit = clampLimit(args.limit, 8, 25);
      const date = args.date ? DayPlanner.normalize(args.date) : null;
      const q = normText(args.query);

      const matchedQ = questions.filter(row => {
        if (date && DayPlanner.normalize(row.Date) !== date) return false;
        if (q && !normText(row.Question).includes(q) && !normText(row.Answer).includes(q) && !normText(row.Date).includes(q)) return false;
        return true;
      }).slice(0, limit);

      const matchedC = crosswords.filter(c => {
        if (date && DayPlanner.normalize(c.date) !== date) return false;
        if (q && !normText(c.clue).includes(q) && !normText(c.answer).includes(q)) return false;
        return true;
      }).slice(0, limit);

      return { game, date, query: args.query || null, classroom: matchedQ, crosswords: matchedC };
    },

    async get_shop_or_item(args) {
      const game = requireGame(args.game);
      const items = await dataLoader.getItems(game);
      const limit = clampLimit(args.limit, 10, 25);

      if (args.shop) {
        const guides = Shops.guide(game, items);
        const sq = normText(args.shop);
        const shop = guides.find(g => normText(g.shop).includes(sq) || normText(g.title).includes(sq));
        if (!shop) return { error: `Shop "${args.shop}" not found. Available: ${guides.map(g => g.title).join(', ') || 'None'}` };
        const q = normText(args.query);
        const entries = shop.groups.flatMap(g => g.entries.map(e => ({
          group: g.title,
          name: e.item.name,
          category: e.item.category,
          price: e.item.price,
          effect: e.item.effect || e.item.description || '',
          needs: e.needs
        }))).filter(e => !q || normText(e.name).includes(q) || e.needs.some(n => normText(n.name).includes(q)));
        return { game, shop: shop.title, note: shop.note, total: entries.length, items: entries.slice(0, limit) };
      }

      const filtered = ItemFilters.apply(items, { category: args.category || null });
      const q = normText(args.query);
      const matched = q
        ? filtered.filter(i => normText(i.name).includes(q) || normText(i.effect || i.description).includes(q))
        : filtered;
      const uses = Shops.uses(game, items);

      return {
        game,
        total: matched.length,
        availableShops: Shops.SHOPS[game] || [],
        items: matched.slice(0, limit).map(i => ({
          name: i.name,
          category: i.category,
          price: i.price || '',
          effect: i.effect || i.description || '',
          location: i.location || '',
          tradeUses: uses[i.name] || []
        }))
      };
    },

    async get_today_plan(args, ctx) {
      const game = requireGame(args.game);
      const vault = await loadVaultContext(args, ctx);
      const date = DayPlanner.normalize(args.date || vault?.payload?.currentDays?.[game]);
      if (!date) {
        return {
          game,
          error: 'No date provided and no currentDay saved in Vault. Pass date (e.g. "5/10") or call update_progress first.'
        };
      }
      const [months, questions, crosswords, deadlines] = await Promise.all([
        dataLoader.getDayGuides(game),
        dataLoader.getClassroom(game),
        dataLoader.getCrosswords(game),
        dataLoader.getLinkDeadlines(game)
      ]);
      const timeline = DayPlanner.buildTimeline(months, questions, crosswords);
      const todayEntry = timeline.find(d => d.date === date) || { date, month: DayPlanner.monthName(date), guide: null, questions: [], crosswords: [] };
      const weekdayIdx = DayPlanner.weekday(game, date);
      const completed = Boolean(vault?.payload?.completedDayTasks?.includes(DayPlanner.dayKey(game, date)));
      const warnings = LinkAvailability.deadlineWarnings(
        game, date, deadlines,
        vault?.payload?.socialLinkRanks || {},
        vault?.payload?.maxedSocialLinks || []
      );

      return {
        game,
        date,
        month: todayEntry.month,
        weekday: weekdayIdx !== null ? DayPlanner.WEEKDAYS[weekdayIdx] : null,
        completed,
        guide: todayEntry.guide,
        classroomAnswers: todayEntry.questions,
        crosswords: todayEntry.crosswords,
        upcoming: DayPlanner.upcoming(timeline, date),
        deadlineWarnings: warnings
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
        if (summary.currentDay || summary.counts.ownedPersonas || summary.counts.linksStarted || summary.counts.daysCompleted || summary.counts.requestsCompleted) {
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
      const updated = await vaultService.applyProgressPatch(vault.vaultId, game, args);
      const summary = vaultService.summarizeGame(updated.payload, game);
      return {
        ok: true,
        version: updated.version,
        ...(mintedSyncKey || vault.newSyncKey ? { syncKey: mintedSyncKey || vault.newSyncKey, note: 'Save this syncKey to reuse your playthrough across Gemini, ChatGPT, Claude, Discord, Telegram, and the Web PWA.' } : {}),
        progress: summary
      };
    },

    async get_weapon_fusion(args) {
      const aigis = Boolean(args.aigis);
      const limit = clampLimit(args.limit, 10, 25);
      const [items, personas] = await Promise.all([
        dataLoader.getItems('p3r'),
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

      const mayoido = Shops.guide('p3r', items).find(s => s.shop === 'Mayoido Antiques');
      const allEntries = (mayoido?.groups || []).flatMap(g => g.entries.map(e => {
        const materials = e.needs.map(n => ({
          name: n.name,
          count: n.count,
          from: n.from || undefined,
          heartPersonas: heartSources.get(n.name) || undefined
        }));
        return {
          name: e.item.name,
          category: e.item.category || g.title,
          effect: e.item.effect || e.item.description || '',
          price: e.item.price || '',
          isNihil: /Nihil/i.test(e.item.price || '') || materials.some(m => /Nihil/i.test(m.name)),
          materials
        };
      })).filter(r => r.isNihil || r.materials.some(m => m.heartPersonas?.length));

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
        note: 'Previous Sync Key is immediately revoked. Save this new pc_... key for your AI clients, Discord/Telegram, and Web PWA.'
      };
    },

    async sync_backup(args, ctx) {
      const vault = await loadVaultContext(args, ctx);
      if (!vault) return { error: 'No Vault found. Pass syncKey ("pc_...").' };
      if (args.action === 'export') {
        return { version: vault.version, backup: vault.payload };
      }
      if (args.action === 'import') {
        if (!args.backup || typeof args.backup !== 'object') return { error: 'Provide a valid backup JSON object.' };
        const updated = await vaultService.importBackup(vault.vaultId, args.backup);
        return { ok: true, version: updated.version, message: 'Backup merged cleanly using monotonic rules.' };
      }
      return { error: 'action must be "export" or "import".' };
    }
  };

  async function callTool(name, args = {}, ctx = {}) {
    const fn = handlers[name];
    if (!fn) throw new Error(`Unknown tool: ${name}`);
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
