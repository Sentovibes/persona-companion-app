import {
  clientError,
  createFetchDataLoader,
  createMemoryVaultStore,
  createPersonaToolkit,
  createVaultService,
  handleMcpMessage
} from '../../core/src/index.js';
import { createD1VaultStore } from './d1-store.js';
import { buildOpenApiSpec } from './openapi.js';

// 1 MB cap on vault & MCP write payloads: a complete backup of all seven games with New Game+ copies fits.
// The vault itself may hold more (MAX_VAULT_BYTES in core/src/vault.js), so a full backup can still be merged in.
const MAX_BODY_BYTES = 1024 * 1024;
const DEFAULT_ALLOWED_ORIGINS = ['https://sentovibes.github.io'];

const CACHE_PUBLIC = 'public, max-age=86400, s-maxage=86400';
const CACHE_PRIVATE = 'no-store';

function isAllowedVaultOrigin(origin, env) {
  if (!origin) return false;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  const configured = String(env?.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const allowlist = configured.length ? configured : DEFAULT_ALLOWED_ORIGINS;
  return allowlist.includes('*') || allowlist.includes(origin);
}

function corsHeadersFor(request, env, isVaultRoute) {
  const base = {
    'access-control-allow-headers': 'content-type, authorization, x-vault-key',
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS'
  };
  if (!isVaultRoute) {
    return { 'access-control-allow-origin': '*', ...base };
  }
  const origin = request.headers.get('origin');
  if (origin && isAllowedVaultOrigin(origin, env)) {
    return { 'access-control-allow-origin': origin, vary: 'Origin', ...base };
  }
  return { vary: 'Origin', ...base };
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extraHeaders }
  });
}

function getSyncKey(request) {
  const header = request.headers.get('x-vault-key');
  if (header) return header.trim();
  const auth = request.headers.get('authorization') || '';
  const m = /^Bearer\s+(.+)$/i.exec(auth);
  return m ? m[1].trim() : null;
}

/**
 * Reads a JSON body of at most maxBytes. A body sent without a content-length is read piece by piece
 * and dropped as soon as it passes the cap, so an endless upload is never held in memory.
 */
async function readJsonWithCap(request, maxBytes = MAX_BODY_BYTES) {
  const tooLarge = () => clientError(`Payload exceeds ${Math.floor(maxBytes / 1024)} KB limit.`, 413);
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > maxBytes) throw tooLarge();

  const chunks = [];
  let total = 0;
  if (request.body) {
    const reader = request.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw tooLarge();
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  const text = new TextDecoder().decode(bytes);
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw clientError('Request body is not valid JSON.', 400);
  }
}

/**
 * Factory for the Cloudflare Worker fetch handler.
 * Accepts optional overrides for testing (in-memory D1 store, custom asset fetcher, custom mint rate limit).
 */
export function createWorkerHandler({ storeOverride = null, fetcherOverride = null, mintLimitPerMinute = 5 } = {}) {
  let cachedAssetsBinding = null;
  let cachedDataLoader = null;
  const fallbackMintBuckets = new Map();

  async function checkMintRateLimit(request, env) {
    const ip = request.headers.get('cf-connecting-ip')
      || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || 'anonymous';

    if (env?.VAULT_MINT_LIMITER && typeof env.VAULT_MINT_LIMITER.limit === 'function') {
      const outcome = await env.VAULT_MINT_LIMITER.limit({ key: `mint:${ip}` });
      return Boolean(outcome?.success);
    }

    const now = Date.now();
    const windowMs = 60_000;
    const recent = (fallbackMintBuckets.get(ip) || []).filter(ts => now - ts < windowMs);
    if (recent.length >= mintLimitPerMinute) {
      fallbackMintBuckets.set(ip, recent);
      return false;
    }
    recent.push(now);
    fallbackMintBuckets.set(ip, recent);
    return true;
  }

  function getToolkit(request, env) {
    // Inject env.ASSETS.fetch directly so reads stay internal to the edge runtime (no self-fetch loop!)
    if (!cachedDataLoader || cachedAssetsBinding !== env?.ASSETS) {
      cachedAssetsBinding = env?.ASSETS || null;
      const fetcher = fetcherOverride || (req => env.ASSETS.fetch(req));
      cachedDataLoader = createFetchDataLoader({ fetcher, baseUrl: 'https://assets.local' });
    }
    const store = storeOverride || (env?.VAULT_DB ? createD1VaultStore(env.VAULT_DB) : createMemoryVaultStore());
    // Every new vault counts against the caller's limit, whether it comes from the REST route,
    // from a progress update that starts a save, or from an AI tool call over /mcp.
    const vaultService = createVaultService(store, { canCreate: () => checkMintRateLimit(request, env) });
    return createPersonaToolkit({ dataLoader: cachedDataLoader, vaultService });
  }

  return async function fetch(request, env = {}) {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;
    const isVaultRoute = pathname.startsWith('/api/v1/vault');
    const cors = corsHeadersFor(request, env, isVaultRoute);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const syncKey = getSyncKey(request);

    try {
      if (pathname === '/health') {
        return json({ ok: true, service: 'persona-companion-api', statelessMcp: true }, 200, { ...cors, 'cache-control': CACHE_PRIVATE });
      }

      if (pathname === '/openapi.json') {
        return json(buildOpenApiSpec(url.origin), 200, { ...cors, 'cache-control': CACHE_PUBLIC });
      }

      if (pathname === '/llms.txt') {
        const text = [
          '# Persona Companion Open Platform',
          '',
          `OpenAPI 3.1: ${url.origin}/openapi.json`,
          `Stateless Remote MCP (Streamable HTTP — Tools, Resources & Prompts): POST ${url.origin}/mcp`,
          'Local Zero-Limit stdio MCP: npx -y persona-companion-mcp',
          '',
          'Supports Persona 3 FES, P3P, P3R (+ Episode Aigis), P4, P4G, P5, P5R.',
          'Create a Cloud Progress Vault via POST /api/v1/vault to get a pc_... Sync Key (rotate anytime via POST /api/v1/vault/rotate-key).'
        ].join('\n');
        return new Response(text, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8', ...cors, 'cache-control': CACHE_PUBLIC } });
      }

      if (pathname === '/favicon.ico' || pathname === '/icon.webp' || pathname === '/apple-touch-icon.png' || pathname === '/logo.png') {
        const iconRes = await fetch('https://sentovibes.github.io/persona-companion-app/icon.webp');
        if (iconRes.ok) {
          return new Response(iconRes.body, {
            status: 200,
            headers: {
              'content-type': iconRes.headers.get('content-type') || 'image/webp',
              'cache-control': CACHE_PUBLIC,
              ...cors
            }
          });
        }
        return Response.redirect('https://sentovibes.github.io/persona-companion-app/icon.webp', 302);
      }

      const toolkit = getToolkit(request, env);

      // Stateless Streamable HTTP MCP endpoint (Tools, Resources & Prompts; sessionIdGenerator: undefined semantics)
      if (pathname === '/mcp') {
        if (request.method === 'GET') {
          return new Response(null, { status: 405, headers: { ...cors, allow: 'POST, OPTIONS' } });
        }
        if (request.method === 'POST') {
          let body;
          try {
            body = await readJsonWithCap(request);
          } catch (err) {
            if (err.status !== 400) throw err;
            return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400, { ...cors, 'cache-control': CACHE_PRIVATE });
          }
          const reply = await handleMcpMessage(toolkit, body, { syncKey });
          if (reply === null) return new Response(null, { status: 202, headers: cors });
          return json(reply, 200, { ...cors, 'cache-control': CACHE_PRIVATE });
        }
      }

      // Cloud Progress Vault REST endpoints (explicit CORS allowlist + 1 MB cap + mint rate limit).
      // A wrong or missing Sync Key is a 401 on every one of them.
      if (pathname === '/api/v1/vault' && request.method === 'POST') {
        const body = await readJsonWithCap(request);
        const created = await toolkit.vaultService.createVault(body?.backup || null);
        return json({ vaultId: created.vaultId, syncKey: created.syncKey, version: created.version }, 201, { ...cors, 'cache-control': CACHE_PRIVATE });
      }

      if (pathname === '/api/v1/vault' && request.method === 'DELETE') {
        const data = await toolkit.vaultService.deleteVault(syncKey);
        return json(data, 200, { ...cors, 'cache-control': CACHE_PRIVATE });
      }

      if (pathname === '/api/v1/vault/rotate-key' && request.method === 'POST') {
        const data = await toolkit.callTool('rotate_sync_key', {}, { syncKey });
        return json(data, data.error ? 401 : 200, { ...cors, 'cache-control': CACHE_PRIVATE });
      }

      if (pathname === '/api/v1/vault/progress') {
        if (request.method === 'GET') {
          const data = await toolkit.callTool('get_progress', { game: searchParams.get('game') || undefined }, { syncKey });
          return json(data, data.error ? 401 : 200, { ...cors, 'cache-control': CACHE_PRIVATE });
        }
        if (request.method === 'PATCH' || request.method === 'POST') {
          const body = await readJsonWithCap(request);
          const data = await toolkit.callTool('update_progress', body, { syncKey });
          const hasKey = Boolean(syncKey || body?.syncKey);
          return json(data, data.error ? (hasKey ? 400 : 401) : 200, { ...cors, 'cache-control': CACHE_PRIVATE });
        }
      }

      if (pathname === '/api/v1/vault/backup') {
        if (request.method === 'GET') {
          const data = await toolkit.callTool('sync_backup', { action: 'export' }, { syncKey });
          return json(data, data.error ? 401 : 200, { ...cors, 'cache-control': CACHE_PRIVATE });
        }
        if (request.method === 'POST') {
          const body = await readJsonWithCap(request);
          const backup = body?.backup || body;
          const data = await toolkit.callTool('sync_backup', { action: 'import', backup }, { syncKey });
          return json(data, data.error ? (syncKey ? 400 : 401) : 200, { ...cors, 'cache-control': CACHE_PRIVATE });
        }
      }

      // Edge-cached Read-Only Game REST endpoints: /api/v1/:game/...
      const m = /^\/api\/v1\/([a-z0-9]+)\/([a-z-]+)(?:\/(.+))?$/i.exec(pathname);
      if (m && request.method === 'GET') {
        const game = m[1];
        const resource = m[2];
        let param = null;
        if (m[3]) {
          try {
            param = decodeURIComponent(m[3]);
          } catch {
            throw clientError('The name in the address is not valid URL encoding.', 400);
          }
        }
        const cacheHeader = syncKey ? CACHE_PRIVATE : CACHE_PUBLIC;
        const bool = k => searchParams.get(k) === 'true' || searchParams.get(k) === '1';
        const optBool = k => (searchParams.has(k) ? bool(k) : undefined);
        const csv = k => (searchParams.get(k) ? searchParams.get(k).split(',').map(s => s.trim()).filter(Boolean) : undefined);

        let data;
        if (resource === 'search') {
          data = await toolkit.callTool('search_game_data', {
            game, query: searchParams.get('q') || '', category: searchParams.get('category') || 'all',
            aigis: bool('aigis'), limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'personas' && param) {
          data = await toolkit.callTool('get_persona', { game, name: param, aigis: bool('aigis') }, { syncKey });
        } else if (resource === 'fuse') {
          data = await toolkit.callTool('fuse_personas', {
            game,
            ingredients: csv('ingredients'),
            target: searchParams.get('target') || undefined,
            from: searchParams.get('from') || undefined,
            craftableFromOwned: bool('craftableFromOwned'),
            buildTree: bool('buildTree'),
            maxLevel: searchParams.get('maxLevel') ? Number(searchParams.get('maxLevel')) : undefined,
            includeTriangle: bool('includeTriangle'),
            ownedOnly: bool('ownedOnly'),
            includeDlc: optBool('includeDlc'),
            aigis: bool('aigis'),
            limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'fusion-path') {
          data = await toolkit.callTool('find_fusion_path', {
            game,
            from: searchParams.get('from') || '',
            to: searchParams.get('to') || '',
            maxSteps: searchParams.get('maxSteps') ? Number(searchParams.get('maxSteps')) : undefined,
            includeDlc: optBool('includeDlc'),
            ownedOnly: bool('ownedOnly'),
            playerLevel: searchParams.get('playerLevel') ? Number(searchParams.get('playerLevel')) : undefined,
            aigis: bool('aigis'),
            limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'skill-plan') {
          data = await toolkit.callTool('plan_skill_route', {
            game, target: searchParams.get('target') || '', skills: csv('skills') || [],
            playerLevel: searchParams.get('playerLevel'), includeDlc: optBool('includeDlc'),
            allowAlarm: optBool('allowAlarm'),
            aigis: bool('aigis'), limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'skills' && param) {
          data = await toolkit.callTool('get_skill', {
            game, name: param, aigis: bool('aigis'), limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'requests') {
          data = await toolkit.callTool('get_requests', {
            game, query: searchParams.get('q') || undefined, date: searchParams.get('date') || undefined,
            pendingOnly: bool('pendingOnly'), aigis: bool('aigis'), limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'negotiation') {
          data = await toolkit.callTool('get_negotiation', {
            game, query: searchParams.get('q') || undefined
          }, { syncKey });
        } else if (resource === 'recommend') {
          data = await toolkit.callTool('recommend_personas', {
            game,
            counterEnemy: searchParams.get('counterEnemy') || undefined,
            counterEnemyArea: searchParams.get('area') || undefined,
            nullOrBetter: csv('nullOrBetter'),
            resists: csv('resists'),
            notWeakTo: csv('notWeakTo'),
            hasElement: searchParams.get('hasElement') || undefined,
            hasSkill: searchParams.get('hasSkill') || undefined,
            arcana: searchParams.get('arcana') || undefined,
            maxLevel: searchParams.get('maxLevel') ? Number(searchParams.get('maxLevel')) : undefined,
            includeDlc: optBool('includeDlc'),
            ownedOnly: bool('ownedOnly'),
            aigis: bool('aigis'),
            revealSpoilers: bool('revealSpoilers'),
            limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'boss-prep' && param) {
          data = await toolkit.callTool('prepare_for_boss', {
            game, boss: param, area: searchParams.get('area') || undefined,
            playerLevel: searchParams.get('playerLevel') ? Number(searchParams.get('playerLevel')) : undefined,
            includeDlc: optBool('includeDlc'), aigis: bool('aigis'), revealSpoilers: bool('revealSpoilers'),
            limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'weapon-fusion') {
          data = await toolkit.callTool('get_weapon_fusion', {
            query: searchParams.get('q') || undefined, aigis: bool('aigis'), limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'enemies' && param) {
          data = await toolkit.callTool('get_enemy_or_boss', {
            game, name: param, area: searchParams.get('area') || undefined, aigis: bool('aigis'), revealSpoilers: bool('revealSpoilers')
          }, { syncKey });
        } else if (resource === 'links' && param) {
          data = await toolkit.callTool('get_social_link', {
            game, arcanaOrName: param, rank: searchParams.get('rank') ? Number(searchParams.get('rank')) : undefined,
            femc: bool('femc'), revealSpoilers: bool('revealSpoilers')
          }, { syncKey });
        } else if (resource === 'guide') {
          data = await toolkit.callTool('get_dungeon_or_ending', {
            game, topic: searchParams.get('topic') || undefined, name: searchParams.get('name') || undefined,
            area: searchParams.get('area') || undefined, revealSpoilers: bool('revealSpoilers')
          }, { syncKey });
        } else if (resource === 'classroom') {
          data = await toolkit.callTool('get_classroom_answer', {
            game, date: searchParams.get('date') || undefined, query: searchParams.get('q') || undefined, limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'items') {
          data = await toolkit.callTool('get_shop_or_item', {
            game, query: searchParams.get('q') || undefined, shop: searchParams.get('shop') || undefined,
            category: searchParams.get('category') || undefined, aigis: bool('aigis'), limit: searchParams.get('limit')
          }, { syncKey });
        } else if (resource === 'today') {
          data = await toolkit.callTool('get_today_plan', {
            game, date: searchParams.get('date') || undefined, femc: bool('femc')
          }, { syncKey });
        } else {
          return json({ error: 'Unknown API endpoint.' }, 404, cors);
        }

        return json(data, data?.error ? 404 : 200, { ...cors, 'cache-control': cacheHeader });
      }

      return json({ error: 'Not found. See /openapi.json or /llms.txt.' }, 404, cors);
    } catch (err) {
      // Errors raised with a status were written for the caller. Anything else is a fault on this side,
      // and its text (table names, stack details) stays in the log.
      if (!err?.status) {
        console.error('Unhandled error:', err);
        return json({ error: 'Internal server error' }, 500, { ...cors, 'cache-control': CACHE_PRIVATE });
      }
      const retry = err.status === 429 ? { 'retry-after': '60' } : {};
      return json({ error: err.message }, err.status, { ...cors, 'cache-control': CACHE_PRIVATE, ...retry });
    }
  };
}

export default { fetch: createWorkerHandler() };
