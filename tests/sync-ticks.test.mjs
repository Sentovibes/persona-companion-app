// Cloud Sync carries un-ticks between devices. Runs docs/playthroughs.js, the sync code in docs/app.js and the real vault.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createMemoryVaultStore, createVaultService } from '../platform/core/src/vault.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const app = text('docs/app.js'), planner = text('docs/planner.js'), today = text('docs/today-plan.js'), source = text('docs/playthroughs.js');
const plain = v => JSON.parse(JSON.stringify(v));
const between = (s, from, to) => {
    const a = s.indexOf(from), b = s.indexOf(to, a);
    assert.ok(a >= 0 && b > a, `missing "${from}" before "${to}"`);
    return s.slice(a, b);
};
const noNulls = v => JSON.parse(JSON.stringify(v, (k, x) => x === null ? undefined : x));

const POOL = [{ id: '1', name: 'First Request' }, { id: '2', name: 'Second Request' }, { id: '5', name: 'Aigis task', aigis: true }];
const PERSONAS = { Arsene: {}, Pixie: {}, 'Jack Frost': {} };

/* A top-level function or const block, by name. */
const take = (src, ...names) => names.map(n => {
    const m = new RegExp(`^(?:async )?function ${n}\\(|^const ${n} = `, 'm').exec(src);
    assert.ok(m, `missing ${n}`);
    const line = src.slice(m.index, src.indexOf('\n', m.index));
    if (/[;}]$/.test(line)) return line;
    const end = /^(?:\}\)?(?:\(\))?;?|\};)$/m.exec(src.slice(m.index));
    return src.slice(m.index, m.index + end.index + end[0].length);
}).join('\n');

/* One browser. net.online = false: its data files can't be loaded. */
function device() {
    const disk = new Map();
    const ctx = vm.createContext({
        crypto: webcrypto, console, alert() {}, setTimeout,
        window: { addEventListener() {} }, document: { getElementById: () => null },
        localStorage: { getItem: k => disk.has(k) ? disk.get(k) : null, setItem: (k, v) => disk.set(k, String(v)), removeItem: k => disk.delete(k) }
    });
    vm.runInContext(`
        const S = { plan: {}, favorites: new Set(), recents: { personas: [], enemies: [] }, rawData: {}, settings: {}, globalSearch: {} };
        const APP_VERSION = 'test', PERSONA_PATHS = { p5r: 'x', p5: 'x', p3r: 'x' }, DEFAULT_SETTINGS = {};
        const net = { online: true };
        const inferSeriesForGame = g => g.slice(0, 2), cleanSettings = v => v;
        let storageWarned = false;
        ${between(app, 'const UNSAFE_TEXT', 'function isKnownGame')}
        const isKnownGame = g => /^p[345]/.test(g);
        ${between(app, 'function plainTextSet', 'function cleanRecents')}
        ${take(app, 'saveLocal', 'requestKey', 'legacyRequestName', 'ENEMY_FAV', 'splitWebFavoriteKey', 'favKeyFor', 'isPersonaName', 'parseBackupFavoriteToWebKey',
            'readBackupFavoriteKey', 'buildWebBackupData', 'applyWebBackupData', 'SYNCED_SETTINGS', 'withoutUnchangedSettings', 'rememberSyncedSettings',
            'lastSyncedSettings', 'agreedTicks', 'rememberAgreedTicks', 'cloudBackup', 'fetchVault', 'agreeAfterPush', 'mergeVault')}
        const cleanRecents = v => Array.isArray(v) ? v : [];
        const typeOldFavorites = async () => {}, restorePersonaBuilds = () => 0, restoreSkillPlannerLevels = () => {}, cleanPersonaBuilds = v => v,
            savedPersonaBuilds = () => ({}), skillPlannerLevels = () => ({}), buildSettingsScreen = () => {};
        ${between(planner, 'const DayPlanner', '/* ── Link availability')}
        ${between(planner, 'const readJson', 'function loadPlannerState')}
        ${take(planner, 'PLANNER_GAMES', 'loadPlannerState', 'slRankByKey', 'setSlRankByKey', 'setSocialStat', 'setCurrentDay', 'plannerBackupFields', 'restorePlannerBackup')}
        ${today.slice(0, today.indexOf('/* ── Today card'))}
        const getGameRequestsPool = async game => net.online ? S.rawData['requests_' + game + '_all'] = ${JSON.stringify(POOL)} : [];
        const ensureGamePersonasLoaded = async game => net.online ? S.rawData['personas_' + game] = ${JSON.stringify(PERSONAS)} : null;
        ${source}
        loadPlannerState();
        S.ownedPersonas = new Set(); S.completedRequests = new Set(); S.pinnedSl = new Set(); S.maxedSl = new Set();
        globalThis.out = { S, SyncTicks, Playthroughs, PlaythroughStore, net, cloudBackup, mergeVault, agreedTicks, agreeAfterPush, withoutUnchangedSettings,
            lastSyncedSettings, setSlRankByKey, setSocialStat, setCurrentDay, saveLocal, setFetch: f => { globalThis.fetch = f; } };`, ctx);
    const d = ctx.out;
    const tick = (set, key) => (name, on = true) => { d.S[set][on ? 'add' : 'delete'](name); d.saveLocal(key, JSON.stringify([...d.S[set]])); };
    return Object.assign(d, {
        own: tick('ownedPersonas', 'owned_personas'), request: tick('completedRequests', 'completed_requests'), day: tick('completedDays', 'completed_days'),
        step: tick('dungeonSteps', 'dungeon_steps'), heart: tick('favorites', 'favs'), pin: tick('pinnedSl', 'pinned_sl'),
        has: () => plain({
            owned: [...d.S.ownedPersonas].sort(), requests: [...d.S.completedRequests].sort(), days: [...d.S.completedDays].sort(),
            steps: [...d.S.dungeonSteps].sort(), hearts: [...d.S.favorites].sort(), maxed: [...d.S.maxedSl].sort(), ranks: d.S.slRanks, stats: d.S.socialStats, now: d.S.currentDays
        })
    });
}

/* A vault, reached the way the website reaches it. `old` is the server before un-ticks. */
function cloud({ old = false } = {}) {
    const vault = createVaultService(createMemoryVaultStore());
    let id;
    const read = async () => plain((await vault.resolveVault({ vaultId: id })).payload);
    const api = {
        read,
        async push(d, key = 'pc_1') {
            const mine = await d.cloudBackup();
            const body = plain(d.withoutUnchangedSettings(d.SyncTicks.outgoing(mine, d.agreedTicks(key)), d.lastSyncedSettings(key)));
            if (old) delete body.removed;
            id ??= (await vault.createVault()).vaultId;
            await vault.importBackup(id, body);
            d.setFetch(async () => ({ ok: true, json: async () => ({ backup: await read() }) }));
            await d.agreeAfterPush('', key, mine);
            return body;
        },
        async pull(d, key = 'pc_1') { await d.mergeVault(key, await read()); },
        async sync(d, key) { await api.push(d, key); await api.pull(d, key); },
        import: body => vault.importBackup(id, body)
    };
    return api;
}

test('the shared sync cases', () => {
    const { SyncTicks } = device();
    for (const c of JSON.parse(text('tests/sync-ticks-cases.json')).cases) {
        assert.deepEqual(noNulls(SyncTicks.outgoing(c.mine, c.agreed)), c.sent, c.name);
        assert.deepEqual(plain(SyncTicks.dropped(c.agreed, c.vault, c.mine)), c.dropped, c.name);
    }
});

test('what was un-ticked on one device is un-ticked on the others', async () => {
    const [phone, laptop, tablet] = [device(), device(), device()], c = cloud();
    phone.own('p5r_Arsene'); phone.own('p5r_Pixie'); phone.request('p5r_req_1'); phone.request('p5r_req_2'); phone.request('p3r_req_aigis_5');
    phone.request('p5r_quest_1'); phone.day('p5r|4/12'); phone.step('p5r|madarame|garden'); phone.heart('p5r_Arsene'); phone.heart('p5r_enemy:Pixie');
    phone.heart('p5r_Pixie'); phone.setSlRankByKey('p5r_Sun', 10); phone.setSlRankByKey('p5r_Moon', 7); phone.setCurrentDay('p5r', '7/13');
    phone.setSocialStat('p5r_Charm', 3); phone.setSocialStat('p5r_Guts', 2); phone.setSocialStat('p4g_Courage', 5);
    for (const d of [phone, laptop, tablet]) await c.sync(d);
    assert.deepEqual(laptop.has(), phone.has());
    assert.deepEqual(tablet.has(), phone.has());

    laptop.own('p5r_Arsene', false); laptop.request('p5r_req_1', false); laptop.request('p3r_req_aigis_5', false); laptop.request('p5r_quest_1', false);
    laptop.day('p5r|4/12', false); laptop.step('p5r|madarame|garden', false); laptop.heart('p5r_Arsene', false); laptop.heart('p5r_enemy:Pixie', false);
    laptop.setSlRankByKey('p5r_Sun', 9); laptop.setSlRankByKey('p5r_Moon', 5); laptop.setCurrentDay('p5r', '7/10');
    laptop.setSocialStat('p5r_Charm', 2); laptop.setSocialStat('p5r_Guts', 1);
    phone.own('p5r_Jack Frost'); // meanwhile, on the phone
    const want = { owned: ['p5r_Pixie'], requests: ['p5r_req_2'], days: [], steps: [], hearts: ['p5r_Pixie'], maxed: [], ranks: { p5r_Sun: 9, p5r_Moon: 5 }, stats: { p5r_Charm: 2, p4g_Courage: 5 }, now: { p5r: '7/10' } };
    assert.deepEqual(laptop.has(), want);
    await c.sync(laptop);
    assert.deepEqual(laptop.has(), want, 'its own un-ticks stay');
    want.owned = ['p5r_Jack Frost', 'p5r_Pixie'];
    await c.sync(phone);
    assert.deepEqual(phone.has(), want);
    await c.sync(tablet); await c.sync(laptop);
    assert.deepEqual(tablet.has(), want);
    assert.deepEqual(laptop.has(), want);

    // And ticked again
    tablet.own('p5r_Arsene'); tablet.setSlRankByKey('p5r_Sun', 10);
    await c.sync(tablet); await c.sync(phone);
    assert.deepEqual(phone.has(), tablet.has());
    assert.ok(phone.has().owned.includes('p5r_Arsene') && phone.has().maxed.includes('p5r_Sun'));
});

test('the last tick of a game can be taken back', async () => {
    const [a, b] = [device(), device()], c = cloud();
    a.own('p5r_Arsene');
    await c.push(a); await c.pull(b);
    a.own('p5r_Arsene', false);
    await c.push(a); await c.pull(b);
    assert.deepEqual(b.has().owned, []);
    await c.sync(b); await c.sync(a);
    assert.deepEqual([a.has().owned, b.has().owned], [[], []]);
});

test('a change on both sides keeps the newer progress', async () => {
    const [a, b] = [device(), device()], c = cloud();
    a.setSlRankByKey('p5r_Sun', 5); a.setCurrentDay('p5r', '6/1');
    await c.sync(a); await c.sync(b);
    a.setSlRankByKey('p5r_Sun', 3); a.setCurrentDay('p5r', '5/1');
    b.setSlRankByKey('p5r_Sun', 6); b.setCurrentDay('p5r', '6/9');
    await c.sync(b); await c.sync(a);
    assert.deepEqual([a.has().ranks, a.has().now], [{ p5r_Sun: 6 }, { p5r: '6/9' }]);
});

test('pulling before pushing does not bring an un-tick back', async () => {
    const [a, b] = [device(), device()], c = cloud();
    a.own('p5r_Arsene'); a.own('p5r_Pixie');
    await c.sync(a); await c.sync(b);
    a.own('p5r_Arsene', false);
    await c.pull(a);
    assert.deepEqual(a.has().owned, ['p5r_Pixie']);
    await c.push(a); await c.pull(b);
    assert.deepEqual(b.has().owned, ['p5r_Pixie']);
});

test('a playthrough that is not active, and New Game+', async () => {
    const [a, b] = [device(), device()], c = cloud();
    a.own('p5r_Arsene'); a.own('p5r_Pixie');
    a.PlaythroughStore.add('p5r', 'Second run');
    const second = a.PlaythroughStore.record('p5r').slots[1].id;
    await c.sync(a); await c.sync(b);
    b.PlaythroughStore.switchTo('p5r', second);
    a.own('p5r_Arsene', false);
    await c.sync(a); await c.sync(b);
    assert.deepEqual(b.has().owned, []);
    b.PlaythroughStore.switchTo('p5r', 'main');
    assert.deepEqual(b.has().owned, ['p5r_Pixie']);
    // The new run starts empty everywhere, and the run before it can still be put back whole
    a.PlaythroughStore.reset('p5r', { stats: true, personas: false });
    await c.sync(a); await c.sync(b);
    assert.deepEqual(b.has().owned, []);
    b.PlaythroughStore.undo('p5r');
    assert.deepEqual(b.has().owned, ['p5r_Pixie']);
    await c.sync(b); await c.sync(a);
    assert.deepEqual(a.has().owned, ['p5r_Pixie']);
});

test('lost data is not taken for un-ticks', async () => {
    const [a, b] = [device(), device()], c = cloud(), many = Array.from({ length: 12 }, (_, i) => `p5r_P${10 + i}`);
    many.forEach(n => a.own(n));
    await c.sync(a); await c.sync(b);
    many.forEach(n => a.own(n, false));
    await c.sync(a);
    assert.deepEqual(a.has().owned, many);
    // The lists that names come from can't be loaded: no sync, instead of a wrong one
    b.request('p5r_req_1');
    b.net.online = false;
    await assert.rejects(b.cloudBackup(), /could not be loaded/);
});

test('an old server or an old app loses nothing, and the un-tick arrives later', async () => {
    const [a, b] = [device(), device()], old = cloud({ old: true });
    a.own('p5r_Arsene'); a.own('p5r_Pixie');
    await old.sync(a); await old.sync(b);
    a.own('p5r_Arsene', false);
    await old.sync(a); await old.sync(b);
    assert.deepEqual([a.has().owned, b.has().owned], [['p5r_Pixie'], ['p5r_Arsene', 'p5r_Pixie']]);
    assert.ok((await old.push(a)).ownedPersonas.length === 0);
    assert.deepEqual(plain(a.SyncTicks.outgoing(await a.cloudBackup(), a.agreedTicks('pc_1'))).removed, { 'p5r/main/0/ownedPersonas': { p5r_Arsene: '1' } });
    // An app without this sends everything it has, which only adds
    const c = cloud();
    await c.sync(a, 'pc_2'); await c.sync(b, 'pc_2');
    await c.import({ ownedPersonas: ['p5_p5r_Jack Frost'] });
    await c.sync(a, 'pc_2');
    assert.deepEqual(a.has().owned, ['p5r_Arsene', 'p5r_Jack Frost', 'p5r_Pixie']);
});

test('a different Sync Key starts over by adding both sides', async () => {
    const [a, b] = [device(), device()], one = cloud(), two = cloud();
    a.own('p5r_Arsene'); a.own('p5r_Pixie'); b.own('p5r_Jack Frost');
    await one.sync(a, 'pc_1'); await two.sync(b, 'pc_2');
    a.own('p5r_Arsene', false);
    await two.sync(a, 'pc_2');
    assert.deepEqual(a.has().owned, ['p5r_Jack Frost', 'p5r_Pixie']);
});

test('the vault ignores a broken or hostile list of un-ticks', async () => {
    const a = device(), c = cloud();
    a.own('p5r_Arsene'); a.setSlRankByKey('p5r_Sun', 4); a.setSocialStat('p5r_Charm', 3);
    await c.sync(a);
    for (const removed of [null, [], 'x', 5, { 'p5r/main/0/ownedPersonas': null }, { 'p5r/main/0/ownedPersonas': 'p5r_Arsene' }, { __proto__: { x: 1 } },
        { 'p5r/main/1/ownedPersonas': { p5r_Arsene: '1' } }, { 'p5r/other/0/ownedPersonas': { p5r_Arsene: '1' } }, { 'p5r/main/0/socialLinkRanks': { p5r_Sun: '3' } }, { 'p5r/main/0/socialStats': { p5r_Charm: '4' } }]) {
        await c.import({ removed });
    }
    const vault = await c.read();
    assert.deepEqual([vault.ownedPersonas, vault.socialLinkRanks, vault.socialStats], [['p5r_Arsene'], { p5r_Sun: 4 }, { p5r_Charm: 3 }]);
    assert.equal('removed' in vault, false);
});
