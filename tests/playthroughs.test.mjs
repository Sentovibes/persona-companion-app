// Runs docs/playthroughs.js. Run with: node --test tests/*.test.mjs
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
const app = text('docs/app.js'), planner = text('docs/planner.js'), source = text('docs/playthroughs.js');
const plain = v => JSON.parse(JSON.stringify(v));
const between = (s, from, to) => {
    const a = s.indexOf(from), b = s.indexOf(to, a);
    assert.ok(a >= 0 && b > a, `missing "${from}" before "${to}"`);
    return s.slice(a, b);
};

const POOL = [{ id: '1', name: 'First Request' }, { id: '5', name: 'Bring me a Jack' }, { id: '5', name: 'Aigis task', aigis: true }];

/* A browser stand-in: localStorage that can fail after a number of writes, and the code the file relies on. */
function boot(store = {}) {
    const disk = new Map(Object.entries(store).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
    const box = { writesLeft: Infinity };
    const ctx = vm.createContext({
        crypto: webcrypto, console,
        window: { addEventListener() {} },
        localStorage: {
            getItem: k => disk.has(k) ? disk.get(k) : null,
            setItem: (k, v) => { if (box.writesLeft-- <= 0) throw new Error('quota'); disk.set(k, String(v)); }
        }
    });
    vm.runInContext(`
        const S = { plan: {} };
        const PERSONA_PATHS = {};
        ${between(app, 'const UNSAFE_TEXT', 'function isKnownGame')}
        ${between(app, 'function plainTextSet', 'function cleanRecents')}
        ${between(app, 'function requestKey', 'function markAigis')}
        ${between(planner, 'const DayPlanner', '/* ── Link availability')}
        ${between(planner, 'const readJson', 'function loadPlannerState')}
        const getGameRequestsPool = async () => ${JSON.stringify(POOL)};
        ${source}
        globalThis.out = { Playthroughs, PlaythroughStore, S };`, ctx);
    return { ...ctx.out, box, get: k => JSON.parse(disk.get(k) ?? 'null'), dump: () => Object.fromEntries(disk) };
}

const START = {
    favs: ['p5r_Arsene'],
    owned_personas: ['p5r_Arsene', 'p5_p5r_Pixie', 'p5_Arsene', 'p4_p4g_Izanagi', 'p3r_Orpheus'],
    completed_requests: ['p5r_req_1', 'p5r_quest_1', 'p3r_req_5', 'p3r_req_aigis_5', 'p5_req_1'],
    maxed_sl: ['p5r_Sun', 'p3p_male_Moon', 'p3p_femc_Sun'],
    pinned_sl: ['p5r_Moon', 'p3p_male_Star'],
    sl_ranks: { p5r_Sun: 10, p5r_Moon: 3, p3p_femc_Star: 4, p5_Moon: 2 },
    social_stats: { p5r_Charm: 3, p5r_Guts: 5, p5_Charm: 2, p3p_Courage: 6 },
    completed_days: ['p5r|4/12', 'p5r_April_4/13_Old title', 'p5|4/12'],
    dungeon_steps: ['p5r|madarame-s-palace|garden', 'p5|madarame-s-palace|garden', 'p3r|thebel|2f'],
    current_days: { p5r: '5/3', p5: '4/12' }
};
const LIVE = ['owned_personas', 'completed_requests', 'maxed_sl', 'pinned_sl', 'sl_ranks', 'social_stats', 'completed_days', 'dungeon_steps', 'current_days'];
const others = (b, game) => LIVE.map(k => {
    const v = b.get(k);
    const keep = key => !new RegExp(`^(?:p\\d_)?${game}([_|]|$)`).test(key);
    return Array.isArray(v) ? v.filter(keep) : Object.fromEntries(Object.entries(v).filter(([x]) => keep(x)));
});
const sorted = p => plain({ ...p, ...Object.fromEntries(Object.entries(p).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, [...v].sort()])) });

test('an existing user has one active slot and nothing is written', () => {
    const b = boot(START);
    assert.deepEqual(plain(b.PlaythroughStore.record('p5r')), { active: 'main', slots: [{ id: 'main', name: 'Playthrough 1' }] });
    assert.equal(b.get('playthroughs'), null);
    assert.deepEqual(b.get('owned_personas'), START.owned_personas);
});

test('switching there and back restores one game and leaves the others alone', () => {
    const b = boot(START);
    const before = sorted(b.PlaythroughStore.current('p5r')), rest = others(b, 'p5r');
    b.PlaythroughStore.add('p5r', 'Second run');
    const second = b.PlaythroughStore.record('p5r').slots[1].id;
    b.PlaythroughStore.switchTo('p5r', second);
    assert.ok(b.Playthroughs.isEmpty(b.PlaythroughStore.current('p5r')));
    assert.deepEqual(others(b, 'p5r'), rest);
    assert.equal(b.S.ownedPersonas.has('p5r_Arsene'), false);
    assert.equal(b.S.ownedPersonas.has('p5_Arsene'), true);
    assert.deepEqual(b.get('favs'), START.favs);
    assert.equal(b.PlaythroughStore.record('p5r').active, second);
    b.PlaythroughStore.switchTo('p5r', 'main');
    assert.deepEqual(sorted(b.PlaythroughStore.current('p5r')), before);
    assert.deepEqual(others(b, 'p5r'), rest);
    assert.equal(b.S.currentDays.p5r, '5/3');
    assert.deepEqual(plain(b.S.socialStats), START.social_stats);
});

test('P3P keeps both protagonists and P3R keeps Episode Aigis ticks', () => {
    const b = boot(START);
    const p3p = plain(b.PlaythroughStore.current('p3p'));
    assert.deepEqual(p3p.maxedSocialLinks, ['p3p_male_Moon', 'p3p_femc_Sun']);
    assert.deepEqual(p3p.socialLinkRanks, { p3p_femc_Star: 4 });
    assert.deepEqual(plain(b.PlaythroughStore.current('p3r').requestKeys), ['p3r_req_5', 'p3r_req_aigis_5']);
});

test('New Game+ carries over only what is asked, and can be undone', () => {
    for (const stats of [true, false]) for (const personas of [true, false]) {
        const b = boot(START);
        const before = sorted(b.PlaythroughStore.current('p5r')), rest = others(b, 'p5r');
        b.PlaythroughStore.reset('p5r', { stats, personas });
        const after = sorted(b.PlaythroughStore.current('p5r'));
        assert.deepEqual(after.ownedPersonas, personas ? before.ownedPersonas : []);
        assert.deepEqual(after.socialStats, stats ? before.socialStats : {});
        assert.ok(b.Playthroughs.isEmpty({ ...after, ownedPersonas: [], socialStats: {} }));
        assert.deepEqual(others(b, 'p5r'), rest);
        b.PlaythroughStore.undo('p5r');
        assert.deepEqual(sorted(b.PlaythroughStore.current('p5r')), before);
        assert.equal(b.PlaythroughStore.record('p5r').slots[0].undo, undefined);
    }
});

test('New Game+ can carry over from another playthrough, which stays as it is', () => {
    const b = boot(START), store = b.PlaythroughStore;
    const first = sorted(store.current('p5r'));
    assert.ok(first.ownedPersonas.length && Object.keys(first.socialStats).length);
    const only = { ownedPersonas: first.ownedPersonas, socialStats: first.socialStats };

    // A new playthrough that starts as the New Game+ of the first one
    store.add('p5r', 'NG+', { from: 'main', stats: true, personas: true });
    assert.deepEqual(sorted(store.record('p5r').slots[1].progress), sorted({ ...b.Playthroughs.emptyProgress(), ...only }));
    assert.deepEqual(sorted(store.current('p5r')), first);

    // An empty one that is restarted with the first one's stats
    store.add('p5r', 'Empty');
    const empty = store.record('p5r').slots[2].id;
    assert.ok(b.Playthroughs.isEmpty(store.record('p5r').slots[2].progress));
    store.switchTo('p5r', empty);
    store.reset('p5r', { from: 'main', stats: true, personas: false });
    assert.deepEqual(sorted(store.current('p5r')), sorted({ ...b.Playthroughs.emptyProgress(), socialStats: first.socialStats }));
    store.switchTo('p5r', 'main');
    assert.deepEqual(sorted(store.current('p5r')), first);
});

test('a switch cut short at any write loses nothing and finishes on the next start', () => {
    const prepared = boot(START);
    const before = sorted(prepared.PlaythroughStore.current('p5r'));
    prepared.PlaythroughStore.add('p5r', 'Second');
    const second = prepared.PlaythroughStore.record('p5r').slots[1].id;
    prepared.PlaythroughStore.switchTo('p5r', second);
    const disk = { ...prepared.dump(), owned_personas: JSON.stringify(['p5r_Alice', 'p5_Arsene']) };
    for (let writes = 0; writes < 10; writes++) {
        const b = boot(disk);
        b.box.writesLeft = writes;
        try { b.PlaythroughStore.switchTo('p5r', 'main'); } catch (_) { /* cut short */ }
        const again = boot(b.dump());
        const record = again.PlaythroughStore.record('p5r');
        assert.equal(record.pending, undefined);
        if (record.active === second) assert.equal(writes, 0);
        else assert.deepEqual(sorted(again.PlaythroughStore.current('p5r')), before);
        again.PlaythroughStore.switchTo('p5r', record.active === second ? 'main' : second);
        again.PlaythroughStore.switchTo('p5r', second);
        assert.deepEqual(plain(again.PlaythroughStore.current('p5r').ownedPersonas), ['p5r_Alice'], `after ${writes} writes`);
    }
});

test('slots are limited, the active one cannot be deleted and names are checked', () => {
    const b = boot(START);
    for (let i = 0; i < 7; i++) b.PlaythroughStore.add('p4g', '');
    const r = b.PlaythroughStore.record('p4g');
    assert.deepEqual(plain(r.slots.map(s => s.name)), ['Playthrough 1', 'Playthrough 2', 'Playthrough 3', 'Playthrough 4', 'Playthrough 5']);
    b.PlaythroughStore.remove('p4g', 'main');
    assert.equal(b.PlaythroughStore.record('p4g').slots.length, 5);
    b.PlaythroughStore.remove('p4g', r.slots[4].id);
    assert.equal(b.PlaythroughStore.record('p4g').slots.length, 4);
    b.PlaythroughStore.rename('p4g', 'main', '<img src=x onerror=alert(1)>');
    assert.equal(b.PlaythroughStore.record('p4g').slots[0].name, 'Playthrough 1');
    b.PlaythroughStore.rename('p4g', 'main', '  Kanji   first ');
    assert.equal(b.PlaythroughStore.record('p4g').slots[0].name, 'Kanji first');
});

test('a backup moves every slot to an empty device', async () => {
    const a = boot(START);
    a.PlaythroughStore.add('p5r', 'Second run');
    const second = a.PlaythroughStore.record('p5r').slots[1].id;
    const before = plain(await a.PlaythroughStore.backup());
    a.PlaythroughStore.switchTo('p5r', second);
    a.PlaythroughStore.reset('p3r', { stats: true, personas: false });
    const file = plain(await a.PlaythroughStore.backup());
    assert.deepEqual(file.p3r.slots[0].undo, before.p3r.slots[0].progress);
    assert.deepEqual(file.p5r.slots[0].progress, {
        ...before.p5r.slots[0].progress
    });
    assert.deepEqual(file.p5r.slots[0].progress.completedRequests, [{ gameId: 'p5r', name: 'First Request', isCompleted: true, episodeAigis: false }]);
    assert.deepEqual(file.p5r.slots[0].progress.completedQuests, ['p5r_quest_1']);
    assert.deepEqual(file.p5r.slots[0].progress.ownedPersonas, ['p5_p5r_Arsene', 'p5_p5r_Pixie']);
    assert.deepEqual(file.p3r.slots[0].undo.completedRequests.map(r => [r.name, r.episodeAigis]), [['Bring me a Jack', false], ['Aigis task', true]]);

    const b = boot({});
    const plan = await b.PlaythroughStore.prepareRestore({ playthroughs: file });
    assert.deepEqual(plain(plan.finish()), []);
    assert.deepEqual(plain(await b.PlaythroughStore.backup()), file);
});

test('restoring never removes a slot or puts one playthrough into another', async () => {
    const a = boot(START);
    a.PlaythroughStore.add('p5r', 'Second run');
    const second = a.PlaythroughStore.record('p5r').slots[1].id;
    a.PlaythroughStore.switchTo('p5r', second);
    const file = { currentDays: { p5r: '6/1', p5: '4/12' }, ownedPersonas: ['p5_p5r_Alice', 'p5_p5_Alice'], playthroughs: plain(await a.PlaythroughStore.backup()) };
    const b = boot({ ...START, owned_personas: ['p5r_Mine'], current_days: { p5r: '7/7' } });
    const plan = await b.PlaythroughStore.prepareRestore(file);
    assert.deepEqual(plain(plan.data.ownedPersonas), ['p5_p5_Alice']);
    assert.deepEqual(plain(plan.data.currentDays), { p5: '4/12' });
    plan.finish();
    const r = b.PlaythroughStore.record('p5r');
    assert.deepEqual(plain(r.slots.map(s => [s.id, s.name])), [['main', 'Playthrough 1'], [second, 'Second run']]);
    assert.equal(r.active, 'main');
    const now = b.PlaythroughStore.current('p5r');
    assert.deepEqual([...now.ownedPersonas].sort(), ['p5r_Arsene', 'p5r_Mine', 'p5r_Pixie']);
    assert.equal(now.currentDay, '7/7', 'a restore does not move the date back');

    const full = boot(START);
    for (let i = 0; i < 4; i++) full.PlaythroughStore.add('p5r', `Mine ${i}`);
    const names = plain(full.PlaythroughStore.record('p5r').slots.map(s => s.name));
    assert.deepEqual(plain((await full.PlaythroughStore.prepareRestore(file)).finish()), ['Second run']);
    assert.deepEqual(plain(full.PlaythroughStore.record('p5r').slots.map(s => s.name)), names);
});

test('old backups and broken slot data are safe', async () => {
    const b = boot(START);
    const old = { ownedPersonas: ['p5_p5r_Arsene'] };
    const plan = await b.PlaythroughStore.prepareRestore(old);
    assert.equal(plan.data, old);
    assert.deepEqual(plain(plan.finish()), []);

    const bad = '<img src=x onerror=alert(1)>';
    const record = plain(b.Playthroughs.recordFromBackup({
        active: bad,
        slots: [
            null, 'x', { id: bad, name: 'a' },
            {
                id: 'ok1', name: bad, progress: {
                    ownedPersonas: [`p5_p5r_${bad}`, 'p5_p5r_Arsene', 'p4_p4g_Izanagi', 7],
                    completedRequests: [{ gameId: 'p5r', name: bad }, null, { name: 'First Request' }],
                    completedQuests: ['p4g_quest_1', 'p5r_quest_2'],
                    socialLinkRanks: { p5r_Sun: 11, p5r_Moon: 4, p4g_Sun: 3, p5r_Star: '<b>' },
                    socialStats: { p5r_Charm: 3, p5r_Guts: 6, p5r_Kindness: 1, p5r_Courage: 3, p5_Guts: 3, p5r_Knowledge: '4', p5r_Proficiency: 2.5 },
                    completedDayTasks: ['p5r|4/12', 'p5|4/12'], currentDay: '99/99',
                    dungeonSteps: ['p5r|madarame-s-palace|garden', 'p5|madarame-s-palace|garden', bad, 7]
                }
            }
        ]
    }, 'p5r', POOL));
    assert.deepEqual(record, {
        active: 'ok1',
        slots: [{
            id: 'ok1', name: 'Playthrough 1', progress: {
                ownedPersonas: ['p5r_Arsene'], requestKeys: ['p5r_quest_2', 'p5r_req_1'], pinnedSocialLinks: [], maxedSocialLinks: [],
                socialLinkRanks: { p5r_Moon: 4 }, socialStats: { p5r_Charm: 3 }, completedDayTasks: ['p5r|4/12'], dungeonSteps: ['p5r|madarame-s-palace|garden'], currentDay: null
            }
        }]
    });
    assert.equal(b.Playthroughs.recordFromBackup({ slots: 'x' }, 'p5r', POOL), null);
    assert.equal(b.Playthroughs.recordFromBackup(null, 'p5r', POOL), null);

    const broken = boot({ ...START, playthroughs: '{not json' });
    assert.equal(broken.PlaythroughStore.record('p5r').slots.length, 1);
    assert.equal(broken.dump().playthroughs_unreadable, '{not json');
});

/* One sync the way the clients do it: push this device's backup, then pull the vault and restore it.
   Only the restore of the slots runs here, so nothing at the top level may be needed for a slot to be right. */
async function sync(device, vault, id) {
    const top = device.PlaythroughStore, games = device.Playthroughs.GAMES;
    const backup = { playthroughs: plain(await top.backup()), ownedPersonas: [], socialLinkRanks: {}, socialStats: {}, currentDays: {}, completedRequests: [] };
    for (const g of games) {
        const rec = backup.playthroughs[g];
        if (!rec) continue;
        const now = rec.slots.find(s => s.id === rec.active).progress;
        backup.ownedPersonas.push(...now.ownedPersonas);
        backup.completedRequests.push(...now.completedRequests);
        Object.assign(backup.socialLinkRanks, now.socialLinkRanks);
        Object.assign(backup.socialStats, now.socialStats);
        if (now.currentDay) backup.currentDays[g] = now.currentDay;
    }
    const { payload } = await vault.importBackup(id, backup);
    return (await top.prepareRestore(plain(payload))).finish();
}

test('cloud sync keeps a new playthrough and a New Game+ separate from the run before', async () => {
    const vault = createVaultService(createMemoryVaultStore());
    const { vaultId } = await vault.createVault();
    const phone = boot(START), web = boot({});
    await sync(phone, vault, vaultId);
    await sync(web, vault, vaultId);
    await sync(phone, vault, vaultId);
    const old = plain(phone.PlaythroughStore.current('p5r'));
    assert.deepEqual(plain(web.PlaythroughStore.current('p5r').ownedPersonas), old.ownedPersonas);
    assert.deepEqual(plain(web.PlaythroughStore.current('p5r').requestKeys).sort(), [...old.requestKeys].sort());
    assert.equal(web.PlaythroughStore.current('p3p').socialLinkRanks.p3p_femc_Star, 4, 'P3P links sync');
    assert.deepEqual(plain(web.PlaythroughStore.current('p3r').dungeonSteps), ['p3r|thebel|2f'], 'dungeon ticks sync');
    assert.deepEqual(plain(web.S.socialStats), START.social_stats, 'social stats sync');

    // A second slot starts empty and stays empty
    phone.PlaythroughStore.add('p5r', 'Second run');
    const second = phone.PlaythroughStore.record('p5r').slots[1].id;
    phone.PlaythroughStore.switchTo('p5r', second);
    await sync(phone, vault, vaultId);
    assert.deepEqual(plain(phone.PlaythroughStore.current('p5r').ownedPersonas), []);
    assert.equal(phone.PlaythroughStore.current('p5r').currentDay, null);
    assert.deepEqual(plain(phone.PlaythroughStore.current('p5r').socialStats), {});
    phone.PlaythroughStore.switchTo('p5r', 'main');
    assert.equal(phone.PlaythroughStore.current('p5r').currentDay, old.currentDay);

    // New Game+ in the same slot is not undone by the vault or by the other device
    phone.PlaythroughStore.reset('p5r', { stats: true, personas: true });
    await sync(phone, vault, vaultId);
    await sync(web, vault, vaultId);
    await sync(phone, vault, vaultId);
    for (const [name, d] of [['phone', phone], ['web', web]]) {
        const now = d.PlaythroughStore.current('p5r');
        assert.equal(now.currentDay, null, name);
        assert.deepEqual(plain(now.socialLinkRanks), {}, name);
        assert.deepEqual(plain(now.dungeonSteps), [], name);
        assert.deepEqual(plain(now.socialStats), old.socialStats, name);
        assert.deepEqual(plain(now.ownedPersonas), old.ownedPersonas, name);
        assert.equal(d.Playthroughs.slotOf(d.PlaythroughStore.record('p5r'), 'main').undo.currentDay, old.currentDay, name);
    }

    // Undo travels too
    web.PlaythroughStore.undo('p5r');
    await sync(web, vault, vaultId);
    await sync(phone, vault, vaultId);
    assert.equal(phone.PlaythroughStore.current('p5r').currentDay, old.currentDay);
    assert.deepEqual(plain(phone.PlaythroughStore.current('p5r').socialLinkRanks), old.socialLinkRanks);
    assert.deepEqual(plain(phone.PlaythroughStore.current('p5r').dungeonSteps), old.dungeonSteps);
});

test('progress logged on another device before it heard about New Game+ goes into the undo copy', () => {
    const { Playthroughs: P } = boot({});
    const at = (day, owned = []) => ({ ...plain(P.emptyProgress()), currentDay: day, ownedPersonas: owned });
    const device = { active: 'main', slots: [{ id: 'main', name: 'Playthrough 1', run: 1, undo: at('12/1', ['p5r_Arsene']) }] };
    const file = { active: 'main', slots: [{ id: 'main', name: 'Playthrough 1', progress: at('12/5', ['p5r_Pixie']) }] };
    const m = plain(P.mergeBackup(device, file, at('4/12')));
    assert.equal(m.sameActive, false);
    assert.equal(m.record.pending.progress.currentDay, '4/12');
    assert.equal(m.record.slots[0].undo.currentDay, '12/5');
    assert.deepEqual(m.record.slots[0].undo.ownedPersonas, ['p5r_Arsene', 'p5r_Pixie']);
});

test('playthroughs.js shares no top-level names with the other scripts', () => {
    const names = s => [...s.matchAll(/^(?:const|let|class|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
    const files = [...text('docs/index.html').matchAll(/<script src="([\w-]+\.js)\?/g)].map(m => m[1]);
    const taken = new Set(files.filter(f => f !== 'playthroughs.js').flatMap(f => names(text(`docs/${f}`))));
    assert.deepEqual(names(source).filter(n => taken.has(n)), []);
});
