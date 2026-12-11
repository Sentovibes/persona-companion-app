import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFetchDataLoader, createMemoryVaultStore, createPersonaToolkit, createVaultService } from '../../core/src/index.js';
import { createWorkerHandler } from '../src/index.js';
import { createD1VaultStore } from '../src/d1-store.js';
import { handleDiscordWebhook } from '../src/bots/discord.js';
import { handleTelegramWebhook } from '../src/bots/telegram.js';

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
  assert.ok(spec.paths['/api/v1/{game}/today']);

  const fuseRes = await handler(new Request('https://example.workers.dev/api/v1/p5r/fuse?ingredients=Regent,Jack%20Frost'), { ASSETS: assets });
  assert.equal(fuseRes.status, 200);
  assert.match(fuseRes.headers.get('cache-control'), /public, max-age=86400/);
  const fuseData = await fuseRes.json();
  assert.equal(fuseData.result.name, 'Nekomata');
  assert.ok(assets.seenUrls.every(u => u.startsWith('https://assets.local/')), 'Must use internal assets.local fetcher, never public Worker URL');
});

test('POST /mcp runs completely stateless across separate Worker isolates', async () => {
  const sharedStore = createMemoryVaultStore();
  const assets = createMockAssetsBinding();
  const isolateA = createWorkerHandler({ storeOverride: sharedStore });
  const isolateB = createWorkerHandler({ storeOverride: sharedStore });

  // Call 1 hits Isolate A
  const r1 = await isolateA(new Request('https://example.workers.dev/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: { name: 'update_progress', arguments: { game: 'p5r', currentDay: '4/12', createIfMissing: true } }
    })
  }), { ASSETS: assets });
  const d1 = await r1.json();
  const syncKey = d1.result.structuredContent.syncKey;
  assert.ok(syncKey.startsWith('pc_'));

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

test('Public Worker does not host bot webhooks (404), while private Discord/Telegram handlers share a Vault', async () => {
  const sharedStore = createMemoryVaultStore();
  const assets = createMockAssetsBinding();
  const handler = createWorkerHandler({ storeOverride: sharedStore });
  const dataLoader = createFetchDataLoader({ fetcher: req => assets.fetch(req), baseUrl: 'https://assets.local' });
  const toolkit = createPersonaToolkit({ dataLoader, vaultService: createVaultService(sharedStore) });

  // Public Worker must NOT expose bot webhooks
  const publicBot = await handler(new Request('https://example.workers.dev/webhooks/discord', { method: 'POST', body: '{}' }), { ASSETS: assets });
  assert.equal(publicBot.status, 404);

  // 1. Mint key via private Discord handler /sync
  const discordSync = await handleDiscordWebhook(new Request('https://private.local/discord', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 2, user: { id: 'disc_1' }, data: { name: 'sync', options: [] } })
  }), {}, toolkit);
  const syncBody = await discordSync.json();
  assert.equal(syncBody.data.flags, 64, 'Sync key response must be ephemeral');
  const keyMatch = /`(pc_[a-f0-9]+)`/.exec(syncBody.data.embeds[0].description);
  assert.ok(keyMatch, 'Should return pc_... sync key in embed card');
  const syncKey = keyMatch[1];

  // 2. Update Ryuji rank
  await handleDiscordWebhook(new Request('https://private.local/discord', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      type: 2, user: { id: 'disc_1' },
      data: { name: 'rank', options: [{ name: 'arcana', value: 'Chariot' }, { name: 'rank', value: 7 }] }
    })
  }), {}, toolkit);

  // 3. Link Telegram user to the SAME syncKey and mark 4/12 done
  const tgSync = await handleTelegramWebhook(new Request('https://private.local/telegram', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: { chat: { id: 99 }, from: { id: 99 }, text: `/sync ${syncKey}` } })
  }), {}, toolkit);
  assert.equal(tgSync.status, 200);

  const tgDone = await handleTelegramWebhook(new Request('https://private.local/telegram', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: { chat: { id: 99 }, from: { id: 99 }, text: '/done p5r 4/12' } })
  }), {}, toolkit);
  const tgDoneBody = await tgDone.json();
  assert.match(tgDoneBody.replyText, /4\/13/);

  // 4. Verify REST Vault progress shows BOTH Discord's Chariot Rank 7 and Telegram's 4/13 date!
  const progRes = await handler(new Request('https://example.workers.dev/api/v1/vault/progress?game=p5r', {
    headers: { 'x-vault-key': syncKey }
  }), { ASSETS: assets });
  const prog = await progRes.json();
  assert.equal(prog.currentDay, '4/13');
  assert.equal(prog.socialLinkRanks.Chariot, 7);

  // 5. Discord /sync rotate revokes old key while keeping progress intact
  const rotRes = await handleDiscordWebhook(new Request('https://private.local/discord', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 2, user: { id: 'disc_1' }, data: { name: 'sync', options: [{ name: 'rotate', value: true }] } })
  }), {}, toolkit);
  const rotBody = await rotRes.json();
  assert.equal(rotBody.data.flags, 64);
  const newKey = /`(pc_[a-f0-9]+)`/.exec(rotBody.data.embeds[0].description)?.[1];
  assert.ok(newKey && newKey !== syncKey);

  // Old key is revoked; new key still reads 4/13
  const oldKeyRes = await handler(new Request('https://example.workers.dev/api/v1/vault/progress?game=p5r', {
    headers: { 'x-vault-key': syncKey }
  }), { ASSETS: assets });
  assert.equal(oldKeyRes.status, 400);
  const newKeyRes = await handler(new Request('https://example.workers.dev/api/v1/vault/progress?game=p5r', {
    headers: { 'x-vault-key': newKey }
  }), { ASSETS: assets });
  assert.equal((await newKeyRes.json()).currentDay, '4/13');
});

test('Worker enforces 256 KB cap, mint rate limit, explicit Vault CORS allowlist, and private Discord rich cards + autocomplete', async () => {
  const assets = createMockAssetsBinding();
  const store = createMemoryVaultStore();
  const handler = createWorkerHandler({ storeOverride: store, mintLimitPerMinute: 2 });
  const dataLoader = createFetchDataLoader({ fetcher: req => assets.fetch(req), baseUrl: 'https://assets.local' });
  const toolkit = createPersonaToolkit({ dataLoader, vaultService: createVaultService(store) });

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

  // 3. 256 KB payload cap returns 413
  const { syncKey } = await m1.json();
  const hugeBody = JSON.stringify({ backup: { pad: 'x'.repeat(270 * 1024) } });
  const tooBig = await handler(new Request('https://example.workers.dev/api/v1/vault/backup', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-vault-key': syncKey },
    body: hugeBody
  }), { ASSETS: assets });
  assert.equal(tooBig.status, 413);

  // 4. Private Discord handler autocomplete (type: 4) + /persona + /skill + /build rich cards
  const autoRes = await handleDiscordWebhook(new Request('https://private.local/discord', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 4, user: { id: 'u1' }, data: { name: 'fuse', options: [{ name: 'persona', value: 'Yoshi', focused: true }] } })
  }), {}, toolkit);
  const autoBody = await autoRes.json();
  assert.equal(autoBody.type, 8);
  assert.ok(autoBody.data.choices.some(c => c.value === 'Yoshitsune'));

  const personaRes = await handleDiscordWebhook(new Request('https://private.local/discord', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 2, user: { id: 'u1' }, data: { name: 'persona', options: [{ name: 'persona', value: 'Yoshitsune' }] } })
  }), {}, toolkit);
  const personaBody = await personaRes.json();
  assert.equal(personaBody.data.embeds[0].color, 0xE53935);
  assert.match(personaBody.data.embeds[0].thumbnail.url, /yoshitsune\.webp$/);
  assert.ok(personaBody.data.components.length > 0);

  const skillRes = await handleDiscordWebhook(new Request('https://private.local/discord', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 2, user: { id: 'u1' }, data: { name: 'skill', options: [{ name: 'skill', value: 'Arms Master' }] } })
  }), {}, toolkit);
  assert.match((await skillRes.json()).data.embeds[0].title, /Arms Master/);

  const buildRes = await handleDiscordWebhook(new Request('https://private.local/discord', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 2, user: { id: 'u1' }, data: { name: 'build', options: [{ name: 'target', value: 'Lilith' }, { name: 'skills', value: 'Agi' }] } })
  }), {}, toolkit);
  assert.match((await buildRes.json()).data.embeds[0].title, /Lilith Skill Build/);
});
