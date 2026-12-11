import { GAME_LABELS, VALID_GAMES } from './constants.js';

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const MCP_SERVER_INFO = {
  name: 'persona-companion-mcp',
  title: 'Persona Companion',
  version: '1.1.0',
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
    description: 'Current game progress, in-game dates, Confidant/Social Link ranks, owned Persona counts, and No Spoilers status. Pin this resource into context to avoid extra tool calls.',
    mimeType: 'application/json'
  },
  {
    uri: 'persona://games/catalog',
    name: 'Supported Persona Games Catalog',
    description: 'Canonical game IDs, titles, and available Persona Companion MCP tools.',
    mimeType: 'application/json'
  }
];

export const MCP_PROMPTS = [
  {
    name: 'daily-briefing',
    description: 'Get a spoiler-safe day-by-day briefing (classroom answers, crosswords, available Social Links/Confidants, and deadline warnings) and offer to log progress.',
    arguments: [
      { name: 'game', description: 'Game ID (e.g. p5r, p4g, p3r)', required: true },
      { name: 'date', description: 'Optional in-game date (e.g. 6/14); defaults to your active Vault date', required: false }
    ]
  },
  {
    name: 'fuse-build',
    description: 'Plan an optimal Persona fusion and multi-skill inheritance route ranked by your owned Personas and player level.',
    arguments: [
      { name: 'game', description: 'Game ID (e.g. p5r, p3r, p4g)', required: true },
      { name: 'target', description: 'Target Persona name (e.g. Yoshitsune, Siegfried)', required: true },
      { name: 'skills', description: 'Optional comma-separated skills (up to 4)', required: false },
      { name: 'playerLevel', description: 'Optional protagonist level cap (1-99)', required: false }
    ]
  },
  {
    name: 'exam-prep',
    description: 'Look up upcoming classroom questions, exam blocks, and P5/P5R crosswords for your current in-game date.',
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
          text: `Give me my spoiler-safe daily briefing for ${game}${datePart}. Call get_today_plan (and check persona://vault/active if needed) to show today's classroom answers, crosswords, day guide, upcoming exams/deadlines, and any urgent Confidant/Social Link deadline warnings. When I tell you what I did today, save everything in one batch call to update_progress.`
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
          text: `Help me fuse ${target} in ${game}${skillsText}${lvlText}. First call get_persona to inspect ${target}'s affinities, inheritance restrictions, and natural skills. Then call ${args.skills ? 'plan_skill_route' : 'fuse_personas'} using my Vault's owned Personas to give me the cheapest, ready-to-fuse recipe or step-by-step skill inheritance tree.`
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
          text: `Prepare my classroom, exam, and crossword answers for ${game}${datePart}. Call get_today_plan and get_classroom_answer and present the exact answers concisely without spoiling future story events.`
        }
      }]
    };
  }
  return null;
}

/**
 * Stateless MCP JSON-RPC 2.0 handler (Streamable HTTP & stdio compatible).
 * Supports Tools, Resources, and Prompts with zero in-memory session state
 * (`sessionIdGenerator: undefined` semantics) for Cloudflare Worker isolates.
 */
export async function handleMcpMessage(toolkit, msg, ctx = {}) {
  if (!msg || typeof msg !== 'object') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }

  if (Array.isArray(msg)) {
    const replies = [];
    for (const item of msg) {
      const r = await handleMcpMessage(toolkit, item, ctx);
      if (r !== null) replies.push(r);
    }
    return replies.length ? replies : null;
  }

  const { id, method, params } = msg;
  const isNotification = id === undefined || id === null;

  try {
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: {},
            resources: {},
            prompts: {}
          },
          serverInfo: MCP_SERVER_INFO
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
            inputSchema: t.inputSchema
          }))
        }
      };
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      const data = await toolkit.callTool(toolName, toolArgs, ctx);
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
      return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource URI: ${uri}` } };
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
      error: { code: -32603, message: err?.message || 'Internal error' }
    };
  }
}
