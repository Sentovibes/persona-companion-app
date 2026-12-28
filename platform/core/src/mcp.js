import { GAME_LABELS, VALID_GAMES } from './constants.js';

export const MCP_PROTOCOL_VERSION = '2025-06-18';
/** Protocol revisions this server can speak, newest first. */
export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

export function negotiateProtocolVersion(requested) {
  return SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : MCP_PROTOCOL_VERSION;
}

export const MCP_INSTRUCTIONS = [
  'Persona Companion answers questions about Persona 3 FES/Portable/Reload, Persona 4/Golden and Persona 5/Royal.',
  'Every tool takes a `game` ID: p3fes, p3p, p3r, p4, p4g, p5, p5r. Ask which game if the user did not say.',
  'Read persona://vault/active first when the answer depends on the player (date, owned Personas, link ranks).',
  'Respect No Spoilers Mode: do not reveal concealed boss or link names unless the user asks.',
  'For "how do I beat this boss" questions, call prepare_for_boss once instead of several lookups.',
  'Results may include image.url: artwork hosted on the public GitHub Pages site. When the user asks to see a Persona, enemy or boss, show it as a markdown image ![name](url). If image is null there is no artwork; say so instead of inventing a link.',
  'When planning skill builds with plan_skill_route, prefer `optimalPlans` (which jointly optimizes fusion inheritance, owned Personas, shared materials, and Electric Chair / Alarm skill cards). Respect `verification.optimality` and `verification.summonCostModel`: do not claim a bounded search or level-formula cost estimate is an exact in-game Compendium minimum.',
  'For dungeon questions (Palaces, the TV world, Tartarus) call get_dungeon_or_ending with topic "dungeon": first the overview, then one area at a time. For endings use topic "ending"; while No Spoilers Mode is on it leaves the choices out, so pass revealSpoilers only when the user asks what to choose.',
  'Social stats are saved with update_progress setStats. nextStatNeed and statNeed say which stat stops a link; mention them when planning.',
  'Save everything the user reports doing in one update_progress call, using `batch` for several changes.'
].join(' ');

export const MCP_SERVER_INFO = {
  name: 'persona-companion-mcp',
  title: 'Persona Companion',
  version: '1.6.0',
  websiteUrl: 'https://sentovibes.github.io/persona-companion-app/',
  icons: [
    {
      src: 'https://sentovibes.github.io/persona-companion-app/icon.webp',
      mimeType: 'image/webp',
      sizes: ['360x360']
    }
  ]
};

export const MCP_RESOURCES = [
  {
    uri: 'persona://vault/active',
    name: 'Active Playthrough Vault',
    description: 'Current game progress, in-game dates, Confidant/Social Link ranks, owned Persona counts, DLC preference, and No Spoilers status. Pin this resource into context to avoid extra tool calls.',
    mimeType: 'application/json'
  },
  {
    uri: 'persona://games/catalog',
    name: 'Supported Persona Games Catalog',
    description: 'Canonical game IDs, titles, and available Persona Companion MCP tools.',
    mimeType: 'application/json'
  }
];

export const MCP_RESOURCE_TEMPLATES = [
  {
    uriTemplate: 'persona://{game}/personas/{name}',
    name: 'Persona entry',
    description: 'Stats, affinities, skills and inheritance rules for one Persona.',
    mimeType: 'application/json'
  },
  {
    uriTemplate: 'persona://{game}/today/{date}',
    name: 'Daily briefing',
    description: 'Classroom answers, crosswords, TV quiz, available links and deadlines for an in-game date (M-D, e.g. 6-14).',
    mimeType: 'application/json'
  }
];

const TEMPLATE_PATTERNS = [
  { re: /^persona:\/\/([a-z0-9]+)\/personas\/(.+)$/i, tool: 'get_persona', args: m => ({ game: m[1], name: decodeURIComponent(m[2]) }) },
  { re: /^persona:\/\/([a-z0-9]+)\/today\/(\d{1,2})[-/](\d{1,2})$/i, tool: 'get_today_plan', args: m => ({ game: m[1], date: `${Number(m[2])}/${Number(m[3])}` }) }
];

export const MCP_PROMPTS = [
  {
    name: 'daily-briefing',
    description: 'Get a spoiler-safe day-by-day briefing (classroom answers, crosswords, available Social Links/Confidants, unlocking requests, and deadline warnings) and offer to log progress.',
    arguments: [
      { name: 'game', description: 'Game ID (e.g. p5r, p4g, p3r)', required: true },
      { name: 'date', description: 'Optional in-game date (e.g. 6/14); defaults to your active Vault date', required: false }
    ]
  },
  {
    name: 'fuse-build',
    description: 'Plan an optimal Persona fusion, multi-step fusion path, or multi-skill inheritance route ranked by your owned Personas, DLC setting, and player level.',
    arguments: [
      { name: 'game', description: 'Game ID (e.g. p5r, p3r, p4g)', required: true },
      { name: 'target', description: 'Target Persona name (e.g. Yoshitsune, Alice, Siegfried)', required: true },
      { name: 'skills', description: 'Optional comma-separated skills (up to 4)', required: false },
      { name: 'playerLevel', description: 'Optional protagonist level cap (1-99)', required: false }
    ]
  },
  {
    name: 'boss-prep',
    description: 'Get ready for a boss: weaknesses, suggested party, strategy, your best counter Personas and what to fuse next (prepare_for_boss).',
    arguments: [
      { name: 'game', description: 'Game ID (e.g. p5r, p3r, p4g)', required: true },
      { name: 'boss', description: 'Enemy or boss name (e.g. Shadow Okumura, Matador)', required: true },
      { name: 'playerLevel', description: 'Optional protagonist level cap (1-99)', required: false }
    ]
  },
  {
    name: 'what-to-fuse',
    description: 'Check what strong new Personas you can fuse right now using only the Personas registered in your Vault.',
    arguments: [
      { name: 'game', description: 'Game ID (e.g. p5r, p3r, p4g)', required: true },
      { name: 'playerLevel', description: 'Optional protagonist level cap (1-99)', required: false }
    ]
  },
  {
    name: 'exam-prep',
    description: 'Look up upcoming classroom questions, exam blocks, and P5/P5R crosswords and Leblanc TV quiz answers for your current in-game date.',
    arguments: [
      { name: 'game', description: 'Game ID (e.g. p5r, p4g, p3r)', required: true },
      { name: 'date', description: 'Optional in-game date or month (e.g. 5/11)', required: false }
    ]
  }
];

function buildPromptMessages(name, args = {}) {
  const game = args.game || 'p5r';
  if (name === 'daily-briefing') {
    const datePart = args.date ? ` for date ${args.date}` : ' using my saved Vault date';
    return {
      description: `Spoiler-safe daily briefing for ${game}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Give me my spoiler-safe daily briefing for ${game}${datePart}. Call get_today_plan (and check persona://vault/active if needed) to show today's classroom answers, crosswords, available Social Links/Confidants, unlocking requests, day guide, upcoming exams/deadlines, and any urgent link deadline warnings. When I tell you what I did today, save everything in one atomic batch call to update_progress.`
        }
      }]
    };
  }
  if (name === 'fuse-build') {
    const target = args.target || 'Yoshitsune';
    const skillsText = args.skills ? ` with skills: ${args.skills}` : '';
    const lvlText = args.playerLevel ? ` (my protagonist level is ${args.playerLevel})` : '';
    return {
      description: `Fusion & skill route build planner for ${target} in ${game}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Help me fuse ${target} in ${game}${skillsText}${lvlText}. First call get_persona to inspect ${target}'s affinities, inheritance restrictions, and natural skills. Then call ${args.skills ? 'plan_skill_route' : 'fuse_personas (with buildTree: true)'} using my Vault's owned Personas and DLC preference to give me the cheapest, ready-to-fuse recipe or step-by-step skill inheritance chain.`
        }
      }]
    };
  }
  if (name === 'boss-prep') {
    const boss = args.boss || 'Shadow Kamoshida';
    const lvlText = args.playerLevel ? ` at level ${args.playerLevel}` : '';
    return {
      description: `Spoiler-safe boss helper for ${boss} in ${game}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Help me get ready for ${boss} in ${game}${lvlText}. Call prepare_for_boss (game: "${game}", boss: "${boss}"${args.playerLevel ? `, playerLevel: ${args.playerLevel}` : ''}). Then give me, briefly: the party to bring, how to fight it, which of my Personas to use, and the one or two Personas worth fusing first with their recipes. Keep it spoiler-safe.`
        }
      }]
    };
  }
  if (name === 'what-to-fuse') {
    const lvlText = args.playerLevel ? ` up to level ${args.playerLevel}` : '';
    return {
      description: `Check craftable new Personas from owned Vault in ${game}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Check what strong new Personas I can fuse right now in ${game}${lvlText} using only Personas registered in my Vault. Call fuse_personas with craftableFromOwned: true${args.playerLevel ? ` and maxLevel: ${args.playerLevel}` : ''}, highlight the strongest options, and note any great skills they learn.`
        }
      }]
    };
  }
  if (name === 'exam-prep') {
    const datePart = args.date ? ` around ${args.date}` : ' for my current Vault date';
    return {
      description: `Classroom & exam answer prep for ${game}`,
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Prepare my classroom, exam, and crossword answers for ${game}${datePart}. Call get_today_plan and get_classroom_answer and include P5/P5R TV quiz answers when present, and present the exact answers concisely without spoiling future story events.`
        }
      }]
    };
  }
  return null;
}

/** Most JSON-RPC messages accepted in one batch. */
export const MAX_BATCH_REQUESTS = 20;

/**
 * Stateless MCP JSON-RPC 2.0 handler (Streamable HTTP & stdio compatible).
 * Supports Tools (with MCP annotations), Resources, and Prompts with zero in-memory session state
 * (`sessionIdGenerator: undefined` semantics) for Cloudflare Worker isolates.
 */
export async function handleMcpMessage(toolkit, msg, ctx = {}) {
  if (!msg || typeof msg !== 'object') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }

  if (Array.isArray(msg)) {
    // One request may not stand in for an unlimited number of tool calls
    if (msg.length > MAX_BATCH_REQUESTS) {
      return {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: `Batch too large: ${msg.length} messages, at most ${MAX_BATCH_REQUESTS} are accepted in one request.` }
      };
    }
    const replies = [];
    for (const item of msg) {
      // A batch inside a batch is not a JSON-RPC message
      const r = Array.isArray(item)
        ? { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }
        : await handleMcpMessage(toolkit, item, ctx);
      if (r !== null) replies.push(r);
    }
    return replies.length ? replies : null;
  }

  const { id, method, params } = msg;
  const isNotification = id === undefined;
  if (msg.jsonrpc !== '2.0' || typeof method !== 'string') {
    return isNotification ? null : { jsonrpc: '2.0', id: id ?? null, error: { code: -32600, message: 'Invalid Request: expected a JSON-RPC 2.0 message with a method.' } };
  }

  try {
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: negotiateProtocolVersion(params?.protocolVersion),
          capabilities: {
            tools: { listChanged: false },
            resources: { listChanged: false, subscribe: false },
            prompts: { listChanged: false },
            completions: {}
          },
          serverInfo: MCP_SERVER_INFO,
          instructions: MCP_INSTRUCTIONS
        }
      };
    }

    if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
      return null;
    }

    if (method === 'ping') {
      return isNotification ? null : { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          tools: toolkit.definitions.map(t => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
            ...(t.annotations ? { annotations: t.annotations } : {})
          }))
        }
      };
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments) ? params.arguments : {};
      if (!toolkit.definitions.some(t => t.name === toolName)) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool: ${toolName}` } };
      }
      let data;
      try {
        data = await toolkit.callTool(toolName, toolArgs, ctx);
      } catch (err) {
        // Tool failures are results the model can read and recover from, not protocol errors.
        // Only messages written for the caller are passed on; anything else may describe the server's insides.
        data = { error: err?.status ? err.message : 'Tool failed.' };
      }
      const isError = Boolean(data && typeof data === 'object' && data.error);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data) }],
          structuredContent: data,
          isError
        }
      };
    }

    if (method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { resources: MCP_RESOURCES }
      };
    }

    if (method === 'resources/read') {
      const uri = params?.uri;
      if (uri === 'persona://vault/active') {
        const progress = await toolkit.callTool('get_progress', {}, ctx);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(progress)
            }]
          }
        };
      }
      if (uri === 'persona://games/catalog') {
        const catalog = {
          games: VALID_GAMES.map(id => ({ id, title: GAME_LABELS[id] })),
          tools: toolkit.definitions.map(t => t.name)
        };
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(catalog)
            }]
          }
        };
      }
      for (const t of TEMPLATE_PATTERNS) {
        const m = t.re.exec(String(uri || ''));
        if (!m) continue;
        const data = await toolkit.callTool(t.tool, t.args(m), ctx);
        if (data?.error) {
          return { jsonrpc: '2.0', id, error: { code: -32002, message: data.error, data: { uri } } };
        }
        return {
          jsonrpc: '2.0',
          id,
          result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(data) }] }
        };
      }
      return { jsonrpc: '2.0', id, error: { code: -32002, message: `Resource not found: ${uri}`, data: { uri } } };
    }

    if (method === 'resources/templates/list') {
      return { jsonrpc: '2.0', id, result: { resourceTemplates: MCP_RESOURCE_TEMPLATES } };
    }

    if (method === 'completion/complete') {
      const argName = params?.argument?.name;
      const prefix = String(params?.argument?.value || '').toLowerCase();
      const values = argName === 'game'
        ? VALID_GAMES.filter(g => g.startsWith(prefix))
        : [];
      return {
        jsonrpc: '2.0',
        id,
        result: { completion: { values, total: values.length, hasMore: false } }
      };
    }


    if (method === 'prompts/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { prompts: MCP_PROMPTS }
      };
    }

    if (method === 'prompts/get') {
      const built = buildPromptMessages(params?.name, params?.arguments || {});
      if (!built) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown prompt: ${params?.name}` } };
      }
      return { jsonrpc: '2.0', id, result: built };
    }

    if (isNotification) return null;
    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
  } catch (err) {
    if (isNotification) return null;
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err?.status ? err.message : 'Internal error' }
    };
  }
}
