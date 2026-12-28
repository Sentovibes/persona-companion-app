import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMemoryVaultStore } from '../../core/src/index.js';
import { createWorkerHandler } from '../src/index.js';
import { createD1VaultStore } from '../src/d1-store.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DATA_DIR = path.join(ROOT, 'docs/data');

function createMockAssetsBinding() {
  const seenUrls = [];
  return {
    seenUrls,
    async fetch(req) {
      const url = new URL(req.url);
      seenUrls.push(req.url);
      const rel = url.pathname.replace(/^\/+/, '');
      const full = path.join(DATA_DIR, rel);
      if (!fs.existsSync(full)) return new Response('Not Found', { status: 404 });
      return new Response(fs.readFileSync(full, 'utf8'), { status: 200, headers: { 'content-type': 'application/json' } });
    }
  };
}

test('Worker uses env.ASSETS.fetch internally, serves OpenAPI 3.1, and edge-caches public reads', async () => {
  const assets = createMockAssetsBinding();
  const handler = createWorkerHandler({ storeOverride: createMemoryVaultStore() });

  const openApiRes = await handler(new Request('https://example.workers.dev/openapi.json'), { ASSETS: assets });
  assert.equal(openApiRes.status, 200);
  const spec = await openApiRes.json();
  assert.equal(spec.openapi, '3.1.0');
  assert.equal(spec.info.version, '1.6.0');
  assert.ok(spec.paths['/api/v1/{game}/today']);
  assert.ok(spec.paths['/api/v1/{game}/fusion-path']);
  assert.ok(spec.paths['/api/v1/{game}/skills/{name}']);
  assert.ok(spec.paths['/api/v1/{game}/requests']);
  assert.ok(spec.paths['/api/v1/{game}/negotiation']);
  assert.ok(spec.paths['/api/v1/{game}/recommend']);

  const fuseRes = await handler(new Request('https://example.workers.dev/api/v1/p5r/fuse?ingredients=Regent,Jack%20Frost'), { ASSETS: assets });
  assert.equal(fuseRes.status, 200);
  assert.match(fuseRes.headers.get('cache-control'), /public, max-age=86400/);
  const fuseData = await fuseRes.json();
  assert.equal(fuseData.result.name, 'Nekomata');
  assert.ok(assets.seenUrls.every(u => u.startsWith('https://assets.local/')), 'Must use internal assets.local fetcher, never public Worker URL');
});

test('Worker serves fusion-path, skills, requests, negotiation, and recommend REST endpoints', async () => {
  const assets = createMockAssetsBinding();
  const handler = createWorkerHandler({ storeOverride: createMemoryVaultStore() });

  const pathRes = await handler(new Request('https://example.workers.dev/api/v1/p5r/fusion-path?from=Pixie&to=Alice&includeDlc=false'), { ASSETS: assets });
  assert.equal(pathRes.status, 200);
  const pathData = await pathRes.json();
  assert.equal(pathData.from, 'Pixie');
  assert.equal(pathData.to, 'Alice');
  assert.equal(pathData.includeDlc, false);
  assert.ok(pathData.paths.length > 0);

  const skillRes = await handler(new Request('https://example.workers.dev/api/v1/p5r/skills/Arms%20Master'), { ASSETS: assets });
  assert.equal(skillRes.status, 200);
  const skillData = await skillRes.json();
  assert.equal(skillData.name, 'Arms Master');
  assert.ok(skillData.learnedBy.length > 0);
  assert.ok(skillData.skillCardItemizers.length > 0);

  const reqRes = await handler(new Request('https://example.workers.dev/api/v1/p5r/requests?q=Clingy'), { ASSETS: assets });
  assert.equal(reqRes.status, 200);
  assert.ok((await reqRes.json()).total > 0);

  const negRes = await handler(new Request('https://example.workers.dev/api/v1/p5r/negotiation?q=Upbeat'), { ASSETS: assets });
  assert.equal(negRes.status, 200);
  assert.equal((await negRes.json()).personality, 'Upbeat');

  const recRes = await handler(new Request('https://example.workers.dev/api/v1/p5r/recommend?nullOrBetter=Phys&maxLevel=45&includeDlc=false'), { ASSETS: assets });
  assert.equal(recRes.status, 200);
  const recData = await recRes.json();
  assert.equal(recData.includeDlc, false);
  assert.ok(recData.recommendations.length > 0);

  const get = async path => { const r = await handler(new Request(`https://example.workers.dev/api/v1/${path}`), { ASSETS: assets }); return [r.status, await r.json()]; };
  const [status, room] = await get('p5r/guide?topic=dungeon&name=Kamoshida&area=West%20Building%201F%2C%20kitchen');
  assert.equal(status, 200);
  assert.equal(room.area, 'West Building 1F, kitchen');
  assert.ok(room.route.length > 0);
  assert.equal((await get('p4g/guide?topic=ending&name=true%20ending'))[1].endings[0].choices[0].choose, 'A choice for this ending. Save before this day.');
  assert.match((await get('p4g/guide?topic=ending&name=true%20ending&revealSpoilers=true'))[1].endings[0].choices[0].choose, /Yosuke/);
  assert.equal((await get('p5r/guide'))[0], 404);

  // Bot webhook routes must NOT exist on the public Worker
  const publicBot = await handler(new Request('https://example.workers.dev/webhooks/discord', { method: 'POST', body: '{}' }), { ASSETS: assets });
  assert.equal(publicBot.status, 404);
});

test('POST /mcp runs completely stateless across separate Worker isolates and exposes annotations & prompts', async () => {
  const sharedStore = createMemoryVaultStore();
  const assets = createMockAssetsBinding();
  const isolateA = createWorkerHandler({ storeOverride: sharedStore });
  const isolateB = createWorkerHandler({ storeOverride: sharedStore });

  // List tools & verify MCP annotations
  const listRes = await isolateA(new Request('https://example.workers.dev/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 0, method: 'tools/list', params: {} })
  }), { ASSETS: assets });
  const listBody = await listRes.json();
  assert.equal(listBody.result.tools.length, 21);
  const pathTool = listBody.result.tools.find(t => t.name === 'find_fusion_path');
  assert.equal(pathTool.annotations.title, 'Find Multi-Step Fusion Path');
  assert.equal(pathTool.annotations.readOnlyHint, true);

  // Call 1 hits Isolate A
  const r1 = await isolateA(new Request('https://example.workers.dev/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: { name: 'update_progress', arguments: { game: 'p5r', currentDay: '4/12', includeDlc: false, createIfMissing: true } }
    })
  }), { ASSETS: assets });
  const d1 = await r1.json();
  const syncKey = d1.result.structuredContent.syncKey;
  assert.ok(syncKey.startsWith('pc_'));
  assert.equal(d1.result.structuredContent.progress.includeDlc, false);

  // Call 2 hits a completely fresh Isolate B with zero in-memory session state
  const r2 = await isolateB(new Request('https://example.workers.dev/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-vault-key': syncKey },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 2, method: 'tools/call',
      params: { name: 'get_today_plan', arguments: { game: 'p5r' } }
    })
  }), { ASSETS: assets });
  const d2 = await r2.json();
  assert.equal(d2.result.structuredContent.date, '4/12');
});

test('D1VaultStore enforces optimistic version check in compareAndSwap', async () => {
  const rows = new Map();
  const mockDb = {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            async first() {
              if (sql.includes('WHERE vault_id = ?')) return rows.get(params[0]) || null;
              return null;
            },
            async run() {
              if (sql.startsWith('INSERT INTO vaults')) {
                rows.set(params[0], { vault_id: params[0], token_hash: params[1], payload_json: params[2], version: 1, updated_at: params[3] });
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith('UPDATE vaults')) {
                const [payloadJson, updatedAt, vaultId, expectedVersion] = params;
                const row = rows.get(vaultId);
                if (!row || row.version !== expectedVersion) return { meta: { changes: 0 } };
                row.payload_json = payloadJson;
                row.version += 1;
                row.updated_at = updatedAt;
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 0 } };
            }
          };
        }
      };
    }
  };

  const store = createD1VaultStore(mockDb);
  await store.create({ vaultId: 'v1', tokenHash: 'h1', payload: { a: 1 }, updatedAt: 100 });
  assert.equal(await store.compareAndSwap({ vaultId: 'v1', expectedVersion: 1, payload: { a: 2 }, updatedAt: 200 }), true);
  assert.equal(await store.compareAndSwap({ vaultId: 'v1', expectedVersion: 1, payload: { a: 3 }, updatedAt: 300 }), false, 'Stale version must fail CAS');
});

test('Worker REST Vault lifecycle: mint, patch, rotate-key, CORS allowlist, rate limit, and 1 MB cap', async () => {
  const assets = createMockAssetsBinding();
  const store = createMemoryVaultStore();
  const handler = createWorkerHandler({ storeOverride: store, mintLimitPerMinute: 2 });

  // 1. Explicit CORS allowlist on /api/v1/vault/*
  const okCors = await handler(new Request('https://example.workers.dev/api/v1/vault', {
    method: 'OPTIONS',
    headers: { origin: 'https://sentovibes.github.io' }
  }), { ASSETS: assets, ALLOWED_ORIGINS: 'https://sentovibes.github.io' });
  assert.equal(okCors.headers.get('access-control-allow-origin'), 'https://sentovibes.github.io');

  const blockedCors = await handler(new Request('https://example.workers.dev/api/v1/vault', {
    method: 'OPTIONS',
    headers: { origin: 'https://evil.example' }
  }), { ASSETS: assets, ALLOWED_ORIGINS: 'https://sentovibes.github.io' });
  assert.equal(blockedCors.headers.get('access-control-allow-origin'), null);

  // 2. Per-IP mint rate limiting (limit = 2)
  const ipHeaders = { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.7' };
  const m1 = await handler(new Request('https://example.workers.dev/api/v1/vault', { method: 'POST', headers: ipHeaders, body: '{}' }), { ASSETS: assets });
  const m2 = await handler(new Request('https://example.workers.dev/api/v1/vault', { method: 'POST', headers: ipHeaders, body: '{}' }), { ASSETS: assets });
  const m3 = await handler(new Request('https://example.workers.dev/api/v1/vault', { method: 'POST', headers: ipHeaders, body: '{}' }), { ASSETS: assets });
  assert.equal(m1.status, 201);
  assert.equal(m2.status, 201);
  assert.equal(m3.status, 429);
  assert.equal(m3.headers.get('retry-after'), '60');

  // 3. Patch progress and rotate key via REST
  const { syncKey } = await m1.json();
  const patchRes = await handler(new Request('https://example.workers.dev/api/v1/vault/progress', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-vault-key': syncKey },
    body: JSON.stringify({ game: 'p5r', currentDay: '4/13', setLinkRanks: { Chariot: 7 } })
  }), { ASSETS: assets });
  assert.equal(patchRes.status, 200);

  const rotRes = await handler(new Request('https://example.workers.dev/api/v1/vault/rotate-key', {
    method: 'POST',
    headers: { 'x-vault-key': syncKey }
  }), { ASSETS: assets });
  assert.equal(rotRes.status, 200);
  const { syncKey: newKey } = await rotRes.json();
  assert.ok(newKey.startsWith('pc_') && newKey !== syncKey);

  // Old key is revoked; new key reads preserved progress
  const oldKeyRes = await handler(new Request('https://example.workers.dev/api/v1/vault/progress?game=p5r', {
    headers: { 'x-vault-key': syncKey }
  }), { ASSETS: assets });
  assert.equal(oldKeyRes.status, 401);
  const newKeyRes = await handler(new Request('https://example.workers.dev/api/v1/vault/progress?game=p5r', {
    headers: { 'x-vault-key': newKey }
  }), { ASSETS: assets });
  const prog = await newKeyRes.json();
  assert.equal(prog.currentDay, '4/13');
  assert.equal(prog.socialLinkRanks.Chariot, 7);

  // 4. 1 MB payload cap returns 413
  const hugeBody = JSON.stringify({ backup: { pad: 'x'.repeat(1100 * 1024) } });
  const tooBig = await handler(new Request('https://example.workers.dev/api/v1/vault/backup', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-vault-key': newKey },
    body: hugeBody
  }), { ASSETS: assets });
  assert.equal(tooBig.status, 413);
});

test('DELETE /api/v1/vault erases the vault and its key stops working', async () => {
  const assets = createMockAssetsBinding();
  const handler = createWorkerHandler({ storeOverride: createMemoryVaultStore() });
  const env = { ASSETS: assets };

  const created = await (await handler(new Request('https://example.workers.dev/api/v1/vault', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ backup: { currentDays: { p5r: '6/14' } } })
  }), env)).json();
  const headers = { 'x-vault-key': created.syncKey };

  assert.equal((await handler(new Request('https://example.workers.dev/api/v1/vault', { method: 'DELETE' }), env)).status, 401);
  const del = await handler(new Request('https://example.workers.dev/api/v1/vault', { method: 'DELETE', headers }), env);
  assert.equal(del.status, 200);
  assert.equal((await del.json()).deleted, true);

  const after = await handler(new Request('https://example.workers.dev/api/v1/vault/backup', { headers }), env);
  assert.equal(after.ok, false);
  assert.match((await after.json()).error, /sync key/i);
});

test('GET /api/v1/:game/boss-prep/:name returns a boss plan', async () => {
  const handler = createWorkerHandler({ storeOverride: createMemoryVaultStore() });
  const res = await handler(new Request("https://example.workers.dev/api/v1/p4g/boss-prep/Yosuke's%20Shadow?playerLevel=5&revealSpoilers=true"), { ASSETS: createMockAssetsBinding() });
  assert.equal(res.status, 200);
  const plan = await res.json();
  assert.deepEqual(plan.boss.weaknesses, ['Elec']);
});
