// Cloud Sync settings between two devices, through the website's own code and the server's own merge.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { mergeBackups } from '../platform/core/src/playthroughs.js';

const app = fs.readFileSync(new URL('../docs/app.js', import.meta.url), 'utf8');
const from = app.indexOf("const SYNCED_SETTINGS"), to = app.indexOf('async function cloudSyncAction', from);
assert.ok(from > 0 && to > from, 'app.js no longer has the synced settings code');

/** A browser with its own storage and settings. */
function browser(preferences, plannerLevels = {}) {
    const saved = {};
    const ctx = vm.createContext({
        localStorage: { getItem: k => saved[k] ?? null }, saveLocal: (k, v) => { saved[k] = v; }
    });
    vm.runInContext(app.slice(from, to) + '\nglobalThis.out = { withoutUnchangedSettings, rememberSyncedSettings, lastSyncedSettings };', ctx);
    const backup = { preferences: { p3p_protagonist: 'MALE', ...preferences }, plannerLevels, personaBuilds: {} };
    return {
        backup,
        sent: key => JSON.parse(JSON.stringify(ctx.out.withoutUnchangedSettings(backup, ctx.out.lastSyncedSettings(key)))),
        push(vault, key = 'pc_1') {
            const merged = mergeBackups(vault, this.sent(key));
            ctx.out.rememberSyncedSettings(key, backup);
            return merged;
        }
    };
}

test('a device that was away does not undo settings changed on another one', () => {
    const old = browser({ no_spoilers_mode: 'true', show_dlc: 'true' }, { p5r: 20 });
    const other = browser({ no_spoilers_mode: 'true', show_dlc: 'true' }, { p5r: 20 });
    let vault = other.push(old.push({}));
    other.backup.preferences.no_spoilers_mode = 'false';
    other.backup.plannerLevels = { p5r: 55 };
    vault = other.push(vault);
    old.backup.preferences.show_dlc = 'false';
    vault = old.push(vault);
    assert.equal(vault.preferences.no_spoilers_mode, 'false');
    assert.equal(vault.plannerLevels.p5r, 55);
    assert.equal(vault.preferences.show_dlc, 'false', 'its own change still arrives');
});

test('everything is sent the first time and with another key', () => {
    const b = browser({ show_dlc: 'false' }, { p4g: 30 });
    assert.deepEqual(b.sent('pc_1'), JSON.parse(JSON.stringify(b.backup)));
    b.push({});
    assert.deepEqual(b.sent('pc_1').preferences, { p3p_protagonist: 'MALE' });
    assert.deepEqual(b.sent('pc_2'), JSON.parse(JSON.stringify(b.backup)));
});

test('the P3P protagonist always goes along, so links land on the right route', () => {
    const b = browser({ p3p_protagonist: 'FEMC' });
    b.backup.socialLinkRanks = {};
    let vault = b.push({});
    b.backup.socialLinkRanks = { p3p_femc_Priestess: 4 };
    assert.equal(b.sent('pc_1').preferences.p3p_protagonist, 'FEMC');
    vault = b.push(vault);
    assert.equal(vault.preferences.p3p_protagonist, 'FEMC');
});
