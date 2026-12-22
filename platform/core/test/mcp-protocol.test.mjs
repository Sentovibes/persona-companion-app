import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMemoryVaultStore, createPersonaToolkit, createVaultService, handleMcpMessage } from '../src/index.js';
import { createFsDataLoader } from '../src/node.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const toolkit = createPersonaToolkit({
  dataLoader: createFsDataLoader(path.join(ROOT, 'docs/data')),
  vaultService: createVaultService(createMemoryVaultStore())
});
const rpc = (method, params, id = 1) => handleMcpMessage(toolkit, { jsonrpc: '2.0', id, method, params });

test('initialize negotiates a supported protocol version and sends instructions', async () => {
  const known = await rpc('initialize', { protocolVersion: '2025-03-26' });
  assert.equal(known.result.protocolVersion, '2025-03-26');
  const unknown = await rpc('initialize', { protocolVersion: '1999-01-01' });
  assert.equal(unknown.result.protocolVersion, '2025-06-18');
  assert.ok(unknown.result.instructions.includes('p5r'));
  assert.ok(unknown.result.capabilities.completions);
});

test('unknown tools are protocol errors and tool failures are isError results', async () => {
  const missing = await rpc('tools/call', { name: 'nope', arguments: {} });
  assert.equal(missing.error.code, -32602);
  const bad = await rpc('tools/call', { name: 'get_persona', arguments: { game: 'p9', name: 'Arsene' } });
  assert.equal(bad.result.isError, true);
});

test('every tool states openWorldHint, and write tools state destructiveHint', async () => {
  const { result } = await rpc('tools/list', {});
  for (const t of result.tools) {
    assert.equal(t.annotations.openWorldHint, false, t.name);
    if (!t.annotations.readOnlyHint) assert.equal(typeof t.annotations.destructiveHint, 'boolean', t.name);
  }
  assert.equal(result.tools.find(t => t.name === 'rotate_sync_key').annotations.destructiveHint, true);
});

test('resource templates list and resolve', async () => {
  const list = await rpc('resources/templates/list', {});
  assert.ok(list.result.resourceTemplates.length >= 2);
  const persona = await rpc('resources/read', { uri: 'persona://p5r/personas/Arsene' });
  const body = JSON.parse(persona.result.contents[0].text);
  assert.match(JSON.stringify(body), /Arsene/);
  const missing = await rpc('resources/read', { uri: 'persona://nowhere' });
  assert.equal(missing.error.code, -32002);
});

test('completion suggests game IDs', async () => {
  const r = await rpc('completion/complete', { ref: { type: 'ref/prompt', name: 'fuse-build' }, argument: { name: 'game', value: 'p5' } });
  assert.deepEqual(r.result.completion.values, ['p5', 'p5r']);
});

test('malformed messages are rejected and notifications get no reply', async () => {
  const bad = await handleMcpMessage(toolkit, { id: 3, method: 'ping' });
  assert.equal(bad.error.code, -32600);
  assert.equal(await handleMcpMessage(toolkit, { jsonrpc: '2.0', method: 'notifications/initialized' }), null);
});

test('P5R TV quiz answers appear in classroom lookups and the daily plan', async () => {
  const lookup = await toolkit.callTool('get_classroom_answer', { game: 'p5r', date: '12/8' });
  assert.equal(lookup.tvQuizzes[0].answer, 'Attempted murder.');
  const plan = await toolkit.callTool('get_today_plan', { game: 'p5', date: '5/26' });
  assert.equal(plan.tvQuiz.answer, 'Queen of evidence.');
  const p4 = await toolkit.callTool('get_classroom_answer', { game: 'p4g', date: '5/26' });
  assert.equal(p4.tvQuizzes, undefined);
});

test('JSON file vault store deletes a vault and its platform links', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const { createJsonFileVaultStore } = await import('../src/node.js');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pc-vault-')), 'v.json');
  const store = createJsonFileVaultStore(file);
  const svc = createVaultService(store);
  const { syncKey, vaultId } = await svc.createVault();
  await store.linkPlatformUser('discord', '42', vaultId);
  assert.deepEqual(await svc.deleteVault(syncKey), { deleted: true, vaultId });
  assert.equal(await store.getById(vaultId), null);
  assert.equal(await store.getPlatformVaultId('discord', '42'), null);
  await assert.rejects(svc.deleteVault(syncKey), /Invalid vault sync key/);
});

test('prepare_for_boss reads guide weaknesses, suggests a party and fusions, and stays spoiler-safe', async () => {
  const plan = await toolkit.callTool('prepare_for_boss', { game: 'p4g', boss: "Yosuke's Shadow", playerLevel: 5, revealSpoilers: true });
  assert.deepEqual(plan.boss.weaknesses, ['Elec']);
  assert.ok(plan.team.suggestedParty);
  assert.ok(plan.fuseNext.length > 0 && plan.fuseNext.every(p => p.level <= 5));
  assert.ok(plan.fuseNext.some(p => p.exploitsWeakness));
  assert.ok(plan.checklist.some(c => c.includes('Elec')));
  assert.match((await toolkit.callTool('prepare_for_boss', { game: 'p5r', boss: 'Nobody Real' })).error, /not found/);
});

test('artwork links point at GitHub Pages, only for files that exist, and never leak a hidden boss', async () => {
  const site = 'https://sentovibes.github.io/persona-companion-app/assets/images/';
  const boss = await toolkit.callTool('get_enemy_or_boss', { game: 'p4g', name: "Yosuke's Shadow", revealSpoilers: true });
  assert.equal(boss.image.url, `${site}enemies/shadow_yosuke.webp`);
  assert.match(boss.image.howToShow, /markdown image/);
  assert.equal((await toolkit.callTool('get_persona', { game: 'p5r', name: 'Arsene' })).image.url, `${site}personas/arsene.webp`);

  const { createImageResolver } = await import('../src/images.js');
  assert.equal(createImageResolver({ enemies: [], personas: [] }).persona('Arsene'), null);

  // A fresh vault has No Spoilers Mode on and no date, so late bosses stay concealed with no image
  const svc = createVaultService(createMemoryVaultStore());
  const guarded = createPersonaToolkit({ dataLoader: createFsDataLoader(path.join(ROOT, 'docs/data')), vaultService: svc });
  const { syncKey } = await svc.createVault();
  const hidden = await guarded.callTool('get_enemy_or_boss', { game: 'p5r', name: 'Yaldabaoth' }, { syncKey });
  assert.equal(hidden.spoilerHidden, true);
  assert.equal(hidden.image, undefined);
});

test('vanilla P5 Twins requests differ from Royal at ranks 2-5', async () => {
  const p5 = JSON.stringify(await toolkit.callTool('get_social_link', { game: 'p5', arcanaOrName: 'Strength' }));
  const p5r = JSON.stringify(await toolkit.callTool('get_social_link', { game: 'p5r', arcanaOrName: 'Strength' }));
  assert.match(p5, /Shiisaa with Frei/);
  assert.match(p5, /Ame-no-Uzume with Dodge Psy/);
  assert.doesNotMatch(p5, /Phoenix with Counter/);
  assert.match(p5r, /Ame-no-Uzume with Frei/);
  assert.match(p5r, /Phoenix with Counter/);
  assert.doesNotMatch(p5r, /P5 Task|P5 Guide|Shiisaa/);
});

test('bosses with several parts list each part with its own HP and affinities', async () => {
  const boss = (await toolkit.callTool('get_enemy_or_boss', { game: 'p3p', name: 'Emperor & Empress (Vision Quest)' })).enemy;
  assert.equal(boss.hp, 13000);
  assert.deepEqual(boss.parts.map(p => p.name), ['Empress', 'Emperor']);
  assert.equal(boss.parts[0].affinities.Slash, 'Wk');
  assert.ok(!('resists' in boss.parts[0]));
  const story = (await toolkit.callTool('get_enemy_or_boss', { game: 'p3p', name: 'Priestess' })).enemy;
  assert.equal(story.level, 10, 'the plain name is still the story boss');
  const rematch = await toolkit.callTool('get_enemy_or_boss', { game: 'p3p', name: 'Priestess (Vision Quest)' });
  assert.match(rematch.image.url, /enemies\/priestess\.webp$/);
});
