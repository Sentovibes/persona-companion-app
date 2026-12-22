import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_BATCH_REQUESTS, MAX_VAULT_BYTES, createMemoryVaultStore } from '../../core/src/index.js';
import { createWorkerHandler } from '../src/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DATA_DIR = path.join(ROOT, 'docs/data');
const ORIGIN = 'https://example.workers.dev';

const assets = {
  async fetch(req) {
    const full = path.join(DATA_DIR, new URL(req.url).pathname.replace(/^\/+/, ''));
    if (!fs.existsSync(full)) return new Response('Not Found', { status: 404 });
    return new Response(fs.readFileSync(full, 'utf8'), { status: 200 });
  }
};

/** A worker with its own vault store, and a `call` that sends JSON and reads JSON back. */
function worker(options = {}) {
  const store = options.storeOverride || createMemoryVaultStore();
  const handler = createWorkerHandler({ storeOverride: store, ...options });
  const env = { ASSETS: assets };
  async function call(method, route, { key, body, raw, ip = '203.0.113.9' } = {}) {
    const headers = { 'cf-connecting-ip': ip };
    if (key) headers['x-vault-key'] = key;
    const sent = raw !== undefined ? raw : (body !== undefined ? JSON.stringify(body) : undefined);
    if (sent !== undefined) headers['content-type'] = 'application/json';
    const res = await handler(new Request(ORIGIN + route, { method, headers, body: sent }), env);
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* an empty body stays null */ }
    return { status: res.status, headers: res.headers, data, text };
  }
  const tool = async (name, args, opts = {}) => {
    const res = await call('POST', '/mcp', { ...opts, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } } });
    return { isError: res.data.result.isError, ...JSON.parse(res.data.result.content[0].text) };
  };
  return { handler, env, store, call, tool };
}

const newVault = async (w, backup, ip) => (await w.call('POST', '/api/v1/vault', { body: backup ? { backup } : {}, ip })).data.syncKey;

test('every way of starting a vault counts against the same per-caller limit', async () => {
  const w = worker({ mintLimitPerMinute: 2 });
  const ip = '198.51.100.20';

  const viaRest = await w.call('POST', '/api/v1/vault', { body: {}, ip });
  assert.equal(viaRest.status, 201);
  const viaTool = await w.tool('update_progress', { game: 'p5r', createIfMissing: true, currentDay: '4/12' }, { ip });
  assert.match(viaTool.syncKey, /^pc_[a-f0-9]{36}$/);

  // The limit of two is used up, whichever door is tried next
  const viaProgress = await w.call('PATCH', '/api/v1/vault/progress', { body: { game: 'p5r', createIfMissing: true }, ip });
  assert.equal(viaProgress.status, 429);
  assert.equal(viaProgress.headers.get('retry-after'), '60');
  assert.match(viaProgress.data.error, /rate limit/i);
  const toolAgain = await w.tool('update_progress', { game: 'p5r', createIfMissing: true }, { ip });
  assert.equal(toolAgain.isError, true);
  assert.match(toolAgain.error, /rate limit/i);
  assert.equal((await w.call('POST', '/api/v1/vault', { body: {}, ip })).status, 429);

  // Using a vault that exists is not limited, and another caller has a limit of their own
  const again = await w.tool('update_progress', { game: 'p5r', syncKey: viaTool.syncKey, currentDay: '4/13' }, { ip });
  assert.equal(again.ok, true);
  assert.equal((await w.call('POST', '/api/v1/vault', { body: {}, ip: '198.51.100.21' })).status, 201);
});

test('a JSON-RPC batch is capped, and one oversized batch cannot start many vaults', async () => {
  const w = worker({ mintLimitPerMinute: 1000 });
  const ping = id => ({ jsonrpc: '2.0', id, method: 'ping' });
  const create = id => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'update_progress', arguments: { game: 'p5r', createIfMissing: true } } });

  const full = await w.call('POST', '/mcp', { body: Array.from({ length: MAX_BATCH_REQUESTS }, (_, i) => ping(i)) });
  assert.equal(full.status, 200);
  assert.equal(full.data.length, MAX_BATCH_REQUESTS);

  const created = [];
  const realCreate = w.store.create;
  w.store.create = async row => { created.push(row.vaultId); return realCreate(row); };
  const tooMany = await w.call('POST', '/mcp', { body: Array.from({ length: MAX_BATCH_REQUESTS + 1 }, (_, i) => create(i)) });
  assert.equal(tooMany.data.error.code, -32600);
  assert.match(tooMany.data.error.message, /batch too large/i);
  assert.match(tooMany.data.error.message, new RegExp(`at most ${MAX_BATCH_REQUESTS}\\b`));
  assert.equal(created.length, 0, 'nothing in a refused batch runs');

  // A batch inside a batch is refused instead of being unpacked
  const nested = await w.call('POST', '/mcp', { body: [[create(1), create(2)], ping(3)] });
  assert.equal(nested.data[0].error.code, -32600);
  assert.deepEqual(nested.data[1].result, {});
  assert.equal(created.length, 0);
});

test('a push keeps the settings, recents and favourites the apps send and drops everything else quietly', async () => {
  const w = worker();
  const key = await newVault(w);
  const recent = (name, timestamp, gameId = 'p5r') => ({ seriesId: 'p5', gameId, name, timestamp });
  const backup = {
    schemaVersion: 1,
    favoritePersonas: ['p5_p5r_Arsene', 'p5_p5r_Arsene', 7, { name: 'x' }, '<img src=x>', 'p3_p3r_Orpheus'],
    favoriteEnemies: ['p5_p5r_Jack Frost', null],
    recentPersonas: [
      recent('Arsene', 1700000000000),
      recent('Pixie', '1700000000001'),
      recent('No game', 1700000000002, 'p9'),
      recent('<script>', 1700000000003),
      recent('No time', 'yesterday'),
      { gameId: 'p3r', name: 'Orpheus', timestamp: 1700000000004, extra: 'x'.repeat(5000) },
      'not an entry',
      ...Array.from({ length: 80 }, (_, i) => recent(`Persona ${i}`, 1700000001000 + i))
    ],
    recentEnemies: 'not a list',
    preferences: {
      p3p_protagonist: 'FEMC',
      no_spoilers_mode: 'false',
      show_dlc: true,
      show_episode_aigis: 'TRUE',
      default_game_p3: 'p3r',
      default_game_p4: 'none',
      default_game_p5: 'p4g',
      vhAutoSync: 'true',
      note: 'x'.repeat(50000),
      __proto__: { polluted: 'yes' }
    },
    somethingNew: { from: 'a later app version' }
  };
  const pushed = await w.call('POST', '/api/v1/vault/backup', { key, body: backup });
  assert.equal(pushed.status, 200, 'unknown keys never make a push fail');
  assert.equal(pushed.data.ok, true);

  const stored = (await w.call('GET', '/api/v1/vault/backup', { key })).data.backup;
  assert.deepEqual(stored.preferences, {
    p3p_protagonist: 'FEMC',
    no_spoilers_mode: 'false',
    show_dlc: 'true',
    show_episode_aigis: 'true',
    default_game_p3: 'p3r',
    default_game_p4: 'none'
  });
  assert.deepEqual(stored.favoritePersonas, ['p5_p5r_Arsene', 'p3_p3r_Orpheus']);
  assert.deepEqual(stored.favoriteEnemies, ['p5_p5r_Jack Frost']);
  assert.equal(stored.recentPersonas.length, 50, 'the apps keep 50 recents');
  assert.deepEqual(stored.recentPersonas.slice(0, 3), [
    recent('Arsene', 1700000000000),
    recent('Pixie', 1700000000001),
    { seriesId: 'p3', gameId: 'p3r', name: 'Orpheus', timestamp: 1700000000004 }
  ]);
  assert.ok(stored.recentPersonas.every(r => typeof r.timestamp === 'number' && Object.keys(r).length === 4));
  assert.deepEqual(stored.recentEnemies, []);
  assert.equal(stored.somethingNew, undefined);
  assert.equal({}.polluted, undefined);

  // Older backups spelled the settings in camelCase; they are stored in the spelling both apps restore
  const legacyKey = await newVault(w, { preferences: { p3pProtagonist: 'FEMC', noSpoilersMode: false, showDlc: 'false', defaultGame_p5: 'p5r' } }, '203.0.113.10');
  assert.deepEqual((await w.call('GET', '/api/v1/vault/backup', { key: legacyKey })).data.backup.preferences, {
    p3p_protagonist: 'FEMC', no_spoilers_mode: 'false', show_dlc: 'false', default_game_p5: 'p5r'
  });

  // A later push without settings or recents leaves the stored ones alone
  await w.call('POST', '/api/v1/vault/backup', { key, body: { favoritePersonas: ['p4_p4g_Izanagi'] } });
  const later = (await w.call('GET', '/api/v1/vault/backup', { key })).data.backup;
  assert.equal(later.preferences.p3p_protagonist, 'FEMC');
  assert.equal(later.recentPersonas.length, 50);
  assert.deepEqual(later.favoritePersonas, ['p5_p5r_Arsene', 'p3_p3r_Orpheus', 'p4_p4g_Izanagi']);
});

test('favourites take several hundred entries and stop at a generous cap', async () => {
  const w = worker();
  const key = await newVault(w);
  const many = Array.from({ length: 900 }, (_, i) => `p5_p5r_Persona ${i}`);
  await w.call('POST', '/api/v1/vault/backup', { key, body: { favoritePersonas: many } });
  assert.equal((await w.call('GET', '/api/v1/vault/backup', { key })).data.backup.favoritePersonas.length, 900);

  await w.call('POST', '/api/v1/vault/backup', { key, body: { favoriteEnemies: Array.from({ length: 9000 }, (_, i) => `p5_p5r_Enemy ${i}`) } });
  const stored = (await w.call('GET', '/api/v1/vault/backup', { key })).data.backup;
  assert.equal(stored.favoriteEnemies.length, 3000);
  assert.equal(stored.favoritePersonas.length, 900);
});

/**
 * A backup of about `kb` KB in the shape the apps send: one playthrough slot, and the same progress
 * again at the top level because that slot is the active one.
 */
function heavyBackup(slotId, kb, tag) {
  const owned = Array.from({ length: Math.ceil((kb * 1024) / 2 / 126) }, (_, i) => `p5r_${tag} ${String(i).padStart(6, '0')} ${'n'.repeat(110)}`);
  return {
    ownedPersonas: owned,
    playthroughs: { p5r: { active: slotId, slots: [{ id: slotId, name: `Run ${tag}`, progress: { ownedPersonas: owned } }] } }
  };
}

test('a complete backup of about 1 MB is accepted in one push and none of its progress is cut', async () => {
  const w = worker();
  const key = await newVault(w);
  const backup = heavyBackup('main', 1000, 'A');
  const body = JSON.stringify({ backup });
  assert.ok(body.length > 950 * 1024 && body.length < 1024 * 1024, `the push is ${Math.round(body.length / 1024)} KB`);

  const pushed = await w.call('POST', '/api/v1/vault/backup', { key, raw: body });
  assert.equal(pushed.status, 200);
  const stored = (await w.call('GET', '/api/v1/vault/backup', { key })).data.backup;
  assert.deepEqual(stored.playthroughs.p5r.slots[0].progress.ownedPersonas, backup.ownedPersonas);
  assert.deepEqual(stored.ownedPersonas, backup.ownedPersonas);

  const tooBig = await w.call('POST', '/api/v1/vault/backup', { key, raw: JSON.stringify({ backup: heavyBackup('main', 1100, 'B') }) });
  assert.equal(tooBig.status, 413);
  assert.match(tooBig.data.error, /1024 KB/);
});

test('a merge that would grow the vault past its ceiling is refused whole, with a clear error', async () => {
  const w = worker();
  const key = await newVault(w);
  const push = (slotId, tag) => w.call('POST', '/api/v1/vault/backup', { key, raw: JSON.stringify({ backup: heavyBackup(slotId, 800, tag) }) });
  assert.equal((await push('main', 'A')).status, 200);
  assert.equal((await push('second', 'B')).status, 200);
  const before = await w.call('GET', '/api/v1/vault/backup', { key });

  // Each push is under the upload cap; a third full playthrough on top of the two stored passes the ceiling
  const third = await push('third', 'C');
  assert.equal(third.status, 413);
  assert.match(third.data.error, /above the \d+ KB a vault can store/);
  assert.match(third.data.error, /nothing was saved/i);

  const after = await w.call('GET', '/api/v1/vault/backup', { key });
  assert.equal(after.data.version, before.data.version);
  assert.deepEqual(after.data.backup.playthroughs.p5r.slots.map(s => s.id), ['main', 'second']);
  assert.ok(Buffer.byteLength(JSON.stringify(after.data.backup)) < MAX_VAULT_BYTES);
  assert.ok(MAX_VAULT_BYTES > 1024 * 1024, 'a full push fits in the vault');
  assert.ok(MAX_VAULT_BYTES < 2_000_000, 'the ceiling stays under the largest row D1 stores');

  // A small change to the same vault still works
  assert.equal((await w.call('PATCH', '/api/v1/vault/progress', { key, body: { game: 'p5r', currentDay: '4/12' } })).status, 200);
});

test('an upload without a content-length is dropped as soon as it passes the cap', async () => {
  const w = worker();
  const key = await newVault(w);
  for (const route of ['/api/v1/vault/backup', '/mcp']) {
    const chunk = new Uint8Array(64 * 1024).fill(0x20);
    let chunksRead = 0;
    let cancelled = false;
    const endless = new ReadableStream({
      pull(controller) { chunksRead++; controller.enqueue(chunk); },
      cancel() { cancelled = true; }
    }, { highWaterMark: 0 });
    const res = await w.handler(new Request(ORIGIN + route, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-vault-key': key }, body: endless, duplex: 'half'
    }), w.env);
    assert.equal(res.status, 413, route);
    assert.match((await res.json()).error, /exceeds 1024 KB/);
    assert.ok(chunksRead <= 20, `${route}: read ${chunksRead} chunks of 64 KB for a 1 MB cap`);
    assert.equal(cancelled, true, `${route}: the rest of the upload is cancelled`);
  }

  // A body that is split into pieces and stays under the cap is read whole
  const parts = [...JSON.stringify({ backup: { favoritePersonas: ['p5_p5r_Arsène'] } })].map(ch => new TextEncoder().encode(ch));
  const pieces = new ReadableStream({ pull(c) { const next = parts.shift(); if (next) c.enqueue(next); else c.close(); } });
  const ok = await w.handler(new Request(`${ORIGIN}/api/v1/vault/backup`, { method: 'POST', headers: { 'x-vault-key': key }, body: pieces, duplex: 'half' }), w.env);
  assert.equal(ok.status, 200);
  assert.deepEqual((await w.call('GET', '/api/v1/vault/backup', { key })).data.backup.favoritePersonas, ['p5_p5r_Arsène']);
});

test('a vault made empty or by the AI tool stores no settings; defaults appear only when a tool reads them', async () => {
  const w = worker();
  const emptyKey = await newVault(w);
  assert.deepEqual((await w.call('GET', '/api/v1/vault/backup', { key: emptyKey })).data.backup.preferences, {});

  const viaTool = await w.tool('update_progress', { game: 'p3p', createIfMissing: true, currentDay: '4/21' });
  assert.deepEqual((await w.call('GET', '/api/v1/vault/backup', { key: viaTool.syncKey })).data.backup.preferences, {});

  // Readers still see the defaults
  const progress = (await w.call('GET', '/api/v1/vault/progress?game=p3p', { key: viaTool.syncKey })).data;
  assert.equal(progress.noSpoilersMode, true);
  assert.equal(progress.includeDlc, true);
  assert.equal(progress.p3pProtagonist, 'MALE');

  // Only the setting that is changed gets stored
  await w.tool('update_progress', { game: 'p3p', syncKey: viaTool.syncKey, p3pProtagonist: 'FEMC' });
  assert.deepEqual((await w.call('GET', '/api/v1/vault/backup', { key: viaTool.syncKey })).data.backup.preferences, { p3p_protagonist: 'FEMC' });

  // A device's own settings survive a sync with a vault that has none
  const fromDevice = await newVault(w, { preferences: { no_spoilers_mode: 'false', show_dlc: 'false' } }, '203.0.113.11');
  await w.tool('update_progress', { game: 'p5r', syncKey: fromDevice, currentDay: '5/1' });
  assert.deepEqual((await w.call('GET', '/api/v1/vault/backup', { key: fromDevice })).data.backup.preferences, { no_spoilers_mode: 'false', show_dlc: 'false' });
});

test('the push response names playthrough slots that were not stored', async () => {
  const w = worker();
  const key = await newVault(w);
  const slot = (id, name) => ({ id, name, progress: { currentDay: '4/12' } });
  const five = { playthroughs: { p5r: { active: 'main', slots: ['main', 'b', 'c', 'd', 'e'].map(id => slot(id, `Run ${id}`)) } } };
  const first = await w.call('POST', '/api/v1/vault/backup', { key, body: five });
  assert.deepEqual(first.data.skippedPlaythroughs, []);
  assert.equal(first.data.ok, true);
  assert.equal(typeof first.data.version, 'number');
  assert.equal(typeof first.data.message, 'string');

  const sixth = await w.call('POST', '/api/v1/vault/backup', {
    key, body: { playthroughs: { p5r: { active: 'f', slots: [slot('main', 'Run main'), slot('f', 'Sixth run')] }, p4g: { active: 'main', slots: [slot('main', 'Golden')] } } }
  });
  assert.equal(sixth.status, 200);
  assert.deepEqual(sixth.data.skippedPlaythroughs, [{ game: 'p5r', id: 'f', name: 'Sixth run' }]);
  const stored = (await w.call('GET', '/api/v1/vault/backup', { key })).data.backup;
  assert.deepEqual(stored.playthroughs.p5r.slots.map(s => s.id), ['main', 'b', 'c', 'd', 'e']);
  assert.equal(stored.playthroughs.p4g.slots.length, 1);
});

test('a wrong or missing Sync Key is a 401 on every vault route', async () => {
  const w = worker();
  const key = await newVault(w);
  const wrong = `pc_${'0'.repeat(36)}`;
  const routes = [
    ['GET', '/api/v1/vault/progress?game=p5r'],
    ['PATCH', '/api/v1/vault/progress', { game: 'p5r', currentDay: '4/12' }],
    ['POST', '/api/v1/vault/progress', { game: 'p5r', currentDay: '4/12' }],
    ['GET', '/api/v1/vault/backup'],
    ['POST', '/api/v1/vault/backup', { backup: { favoritePersonas: ['p5_p5r_Arsene'] } }],
    ['POST', '/api/v1/vault/rotate-key'],
    ['DELETE', '/api/v1/vault']
  ];
  for (const [method, route, body] of routes) {
    const bad = await w.call(method, route, { key: wrong, body });
    assert.equal(bad.status, 401, `${method} ${route} with a wrong key`);
    assert.match(bad.data.error, /sync key/i, `${method} ${route}: both apps look for "sync key" in the message`);
    assert.equal((await w.call(method, route, { body })).status, 401, `${method} ${route} without a key`);
  }
  // The real key still works, and a bad request with a good key is a 400, not a 401
  assert.equal((await w.call('GET', '/api/v1/vault/backup', { key })).status, 200);
  const badDate = await w.call('PATCH', '/api/v1/vault/progress', { key, body: { game: 'p5r', currentDay: 'someday' } });
  assert.equal(badDate.status, 400);
  assert.match(badDate.data.error, /Invalid in-game date/);
  assert.equal((await w.call('POST', '/api/v1/vault/backup', { key, raw: '{not json' })).status, 400);
  assert.equal((await w.call('GET', '/api/v1/p9/personas/Arsene')).status, 400);
});

test('only errors written for the caller reach the caller; anything else is a plain 500', async () => {
  const broken = createMemoryVaultStore();
  const secret = 'D1_ERROR: no such table: vaults: SQLITE_ERROR at d1-store.js:17';
  for (const method of ['getByTokenHash', 'create', 'getById']) broken[method] = async () => { throw new Error(secret); };
  const w = worker({ storeOverride: broken });
  const key = `pc_${'a'.repeat(36)}`;

  for (const [method, route, body] of [
    ['POST', '/api/v1/vault', {}],
    ['GET', '/api/v1/vault/backup'],
    ['POST', '/api/v1/vault/backup', { backup: {} }],
    ['PATCH', '/api/v1/vault/progress', { game: 'p5r', currentDay: '4/12' }],
    ['DELETE', '/api/v1/vault'],
    ['GET', '/api/v1/p5r/personas/Arsene']
  ]) {
    const realError = console.error;
    const logged = [];
    console.error = (...args) => logged.push(args.map(String).join(' '));
    let res;
    try { res = await w.call(method, route, { key, body }); } finally { console.error = realError; }
    assert.equal(res.status, 500, `${method} ${route}`);
    assert.deepEqual(res.data, { error: 'Internal server error' });
    assert.ok(logged.some(line => line.includes('no such table')), 'the detail goes to the log');
  }
  const realError = console.error;
  console.error = () => {};
  try {
    const viaMcp = await w.tool('get_progress', { syncKey: key });
    assert.equal(viaMcp.isError, true);
    assert.equal(viaMcp.error, 'Tool failed.');
  } finally { console.error = realError; }

  // A Sync Key that is not text is a wrong key, not a crash
  const healthy = worker();
  for (const syncKey of [12345, { $ne: null }, ['pc_x'], true]) {
    const res = await healthy.tool('get_progress', { syncKey });
    assert.equal(res.isError, true);
    assert.equal(res.error, 'Invalid vault sync key.');
    const rest = await healthy.call('PATCH', '/api/v1/vault/progress', { body: { game: 'p5r', syncKey, currentDay: '4/12' } });
    assert.equal(rest.status, 401);
  }
  // Wrong types in a tool call are answered, not thrown
  const odd = await healthy.tool('recommend_personas', { game: 'p5r', nullOrBetter: 'Fire', resists: 5, notWeakTo: { a: 1 } });
  assert.equal(odd.isError, false);
  assert.ok(odd.recommendations.length > 0);
});
