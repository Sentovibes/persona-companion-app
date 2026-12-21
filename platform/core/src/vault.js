import { VALID_GAMES } from './constants.js';
import { DayPlanner } from './planner.js';
import { emptyBackupPayload, extractGameProgress, linkKey, mergeBackups } from './playthroughs.js';

function randomHex(bytes = 18) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function createMemoryVaultStore() {
  const vaults = new Map();
  const platformLinks = new Map();
  return {
    async getById(vaultId) {
      const row = vaults.get(vaultId);
      return row ? { ...row, payload: structuredClone(row.payload) } : null;
    },
    async getByTokenHash(tokenHash) {
      for (const row of vaults.values()) {
        if (row.tokenHash === tokenHash) return { ...row, payload: structuredClone(row.payload) };
      }
      return null;
    },
    async create({ vaultId, tokenHash, payload, updatedAt }) {
      const row = { vaultId, tokenHash, payload: structuredClone(payload), version: 1, updatedAt };
      vaults.set(vaultId, row);
      return { ...row, payload: structuredClone(row.payload) };
    },
    async compareAndSwap({ vaultId, expectedVersion, payload, updatedAt }) {
      const row = vaults.get(vaultId);
      if (!row || row.version !== expectedVersion) return false;
      row.payload = structuredClone(payload);
      row.version = expectedVersion + 1;
      row.updatedAt = updatedAt;
      return true;
    },
    async rotateTokenHash({ vaultId, expectedVersion, newTokenHash, updatedAt }) {
      const row = vaults.get(vaultId);
      if (!row || row.version !== expectedVersion) return false;
      row.tokenHash = newTokenHash;
      row.version = expectedVersion + 1;
      row.updatedAt = updatedAt;
      return true;
    },
    async getPlatformVaultId(platform, platformUserId) {
      return platformLinks.get(`${platform}:${platformUserId}`) || null;
    },
    async linkPlatformUser(platform, platformUserId, vaultId) {
      platformLinks.set(`${platform}:${platformUserId}`, vaultId);
    },
    async deleteVault(vaultId) {
      const existed = vaults.delete(vaultId);
      for (const [k, v] of platformLinks) if (v === vaultId) platformLinks.delete(k);
      return existed;
    }
  };
}

/**
 * High-level Cloud/Local Progress Vault service.
 * Uses optimistic concurrency (`version` column + retry-on-conflict merge) so parallel AI
 * tool calls (e.g., ranking up a Confidant and registering a Persona in the same turn)
 * never overwrite each other.
 */
export function createVaultService(store) {
  async function createVault(initialBackup = null) {
    const vaultId = `v_${randomHex(10)}`;
    const syncKey = `pc_${randomHex(18)}`;
    const tokenHash = await sha256Hex(syncKey);
    const payload = initialBackup ? mergeBackups(emptyBackupPayload(), initialBackup) : emptyBackupPayload();
    const row = await store.create({ vaultId, tokenHash, payload, updatedAt: Date.now() });
    return { vaultId: row.vaultId, syncKey, version: row.version, payload: row.payload };
  }

  /**
   * Swaps token_hash in place while keeping vault_id and all save data intact.
   * Immediately revokes any leaked pc_... Sync Key.
   */
  async function rotateKey(vaultId, maxRetries = 3) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const current = await store.getById(vaultId);
      if (!current) throw new Error('Vault not found.');
      const newSyncKey = `pc_${randomHex(18)}`;
      const newTokenHash = await sha256Hex(newSyncKey);
      const ok = await store.rotateTokenHash({
        vaultId,
        expectedVersion: current.version,
        newTokenHash,
        updatedAt: Date.now()
      });
      if (ok) return { vaultId, syncKey: newSyncKey, version: current.version + 1 };
    }
    throw new Error('Concurrent vault update conflict during key rotation; please retry.');
  }

  async function resolveVault({ syncKey, vaultId, platform, platformUserId, autoCreate = false } = {}) {
    if (syncKey) {
      const hash = await sha256Hex(syncKey.trim());
      const row = await store.getByTokenHash(hash);
      if (!row) throw new Error('Invalid vault sync key.');
      return row;
    }
    if (vaultId) {
      const row = await store.getById(vaultId);
      if (row) return row;
    }
    if (platform && platformUserId) {
      const linkedId = await store.getPlatformVaultId(platform, String(platformUserId));
      if (linkedId) {
        const row = await store.getById(linkedId);
        if (row) return row;
      }
      if (autoCreate) {
        const created = await createVault();
        await store.linkPlatformUser(platform, String(platformUserId), created.vaultId);
        return { vaultId: created.vaultId, payload: created.payload, version: created.version, newSyncKey: created.syncKey };
      }
    }
    return null;
  }

  /** Permanently erases the vault the key opens, and any bot links to it. */
  async function deleteVault(syncKey) {
    if (!syncKey) throw new Error('A Sync Key is required to delete a vault.');
    const row = await resolveVault({ syncKey });
    await store.deleteVault(row.vaultId);
    return { deleted: true, vaultId: row.vaultId };
  }

  async function linkPlatformToSyncKey(platform, platformUserId, syncKey) {
    const row = await resolveVault({ syncKey });
    await store.linkPlatformUser(platform, String(platformUserId), row.vaultId);
    return row;
  }

  /**
   * Optimistic-locking read-modify-write with retry (up to 3 attempts).
   * Guarantees concurrent updates merge cleanly without clobbering each other.
   */
  async function mutateVault(vaultId, mutator, maxRetries = 3) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const current = await store.getById(vaultId);
      if (!current) throw new Error('Vault not found.');
      const nextPayload = mutator(structuredClone(current.payload));
      nextPayload.exportTimestamp = Date.now();
      const ok = await store.compareAndSwap({
        vaultId,
        expectedVersion: current.version,
        payload: nextPayload,
        updatedAt: Date.now()
      });
      if (ok) return { vaultId, version: current.version + 1, payload: nextPayload };
    }
    throw new Error('Concurrent vault update conflict; please retry.');
  }

  function applySinglePatch(payload, gameId, patch = {}) {
    if (!VALID_GAMES.includes(gameId)) throw new Error(`Unsupported gameId: ${gameId}`);
    // Preferences stay empty unless the patch names one, or the defaults would replace the player's own
    const delta = { ...emptyBackupPayload(), preferences: {} };
    const femc = (patch.p3pProtagonist || payload.preferences?.p3p_protagonist) === 'FEMC';
    const keyOf = name => {
      const arcana = String(name).trim().replace(new RegExp(`^${gameId}_`), '');
      return /^(male|femc)_/.test(arcana) && gameId === 'p3p' ? `p3p_${arcana}` : linkKey(gameId, arcana, femc);
    };

    if (patch.currentDay) {
      const normalized = DayPlanner.normalize(patch.currentDay);
      if (!normalized) throw new Error(`Invalid in-game date "${patch.currentDay}". Use M/D format like "6/14".`);
      if (patch.allowBacktrackDate) {
        payload.currentDays = { ...(payload.currentDays || {}), [gameId]: normalized };
        const record = payload.playthroughs?.[gameId];
        const slot = record?.slots?.find(s => s.id === record.active);
        if (slot?.progress) slot.progress.currentDay = normalized;
      } else {
        delta.currentDays[gameId] = normalized;
      }
    }

    if (patch.completeDay) {
      const dayStr = typeof patch.completeDay === 'string'
        ? DayPlanner.normalize(patch.completeDay)
        : (patch.currentDay ? DayPlanner.normalize(patch.currentDay) : payload.currentDays?.[gameId]);
      if (dayStr) delta.completedDayTasks.push(DayPlanner.dayKey(gameId, dayStr));
    }

    if (patch.advanceDay) {
      const steps = typeof patch.advanceDay === 'number' ? Math.max(1, Math.min(31, Math.floor(patch.advanceDay))) : 1;
      let cursor = patch.currentDay ? DayPlanner.normalize(patch.currentDay) : payload.currentDays?.[gameId];
      for (let i = 0; i < steps && cursor; i++) {
        delta.completedDayTasks.push(DayPlanner.dayKey(gameId, cursor));
        cursor = DayPlanner.nextDate(cursor);
      }
      if (cursor) delta.currentDays[gameId] = cursor;
    }

    if (Array.isArray(patch.addOwnedPersonas)) {
      for (const name of patch.addOwnedPersonas) {
        if (name && typeof name === 'string') delta.ownedPersonas.push(`${gameId}_${name.trim()}`);
      }
    }

    if (patch.setLinkRanks && typeof patch.setLinkRanks === 'object') {
      for (const [arcana, rank] of Object.entries(patch.setLinkRanks)) {
        const n = Number(rank);
        if (Number.isInteger(n) && n >= 1 && n <= 10) {
          const key = keyOf(arcana);
          delta.socialLinkRanks[key] = n;
          if (n === 10) delta.maxedSocialLinks.push(key);
        }
      }
    }

    if (Array.isArray(patch.pinLinks)) {
      for (const arcana of patch.pinLinks) {
        if (arcana) delta.pinnedSocialLinks.push(keyOf(arcana));
      }
    }

    if (Array.isArray(patch.completeRequests)) {
      for (const reqName of patch.completeRequests) {
        if (reqName && typeof reqName === 'string') {
          delta.completedRequests.push({
            gameId,
            name: reqName.trim(),
            isCompleted: true,
            episodeAigis: Boolean(patch.episodeAigis)
          });
        }
      }
    }

    if (typeof patch.noSpoilersMode === 'boolean') {
      delta.preferences.no_spoilers_mode = String(patch.noSpoilersMode);
    }
    if (typeof patch.includeDlc === 'boolean') {
      delta.preferences.show_dlc = String(patch.includeDlc);
    }
    if (patch.p3pProtagonist === 'MALE' || patch.p3pProtagonist === 'FEMC') {
      delta.preferences.p3p_protagonist = patch.p3pProtagonist;
    }

    return mergeBackups(payload, delta);
  }

  async function applyProgressPatch(vaultId, gameId, patch = {}) {
    if (!VALID_GAMES.includes(gameId)) throw new Error(`Unsupported gameId: ${gameId}`);
    return mutateVault(vaultId, payload => {
      let next = applySinglePatch(payload, gameId, patch);
      if (Array.isArray(patch.batch)) {
        for (const item of patch.batch) {
          if (item && typeof item === 'object') {
            next = applySinglePatch(next, item.game || gameId, item);
          }
        }
      }
      return next;
    });
  }

  async function importBackup(vaultId, incomingBackup) {
    return mutateVault(vaultId, payload => mergeBackups(payload, incomingBackup));
  }

  function summarizeGame(payload, gameId) {
    const p = extractGameProgress(payload, gameId);
    const ranks = {};
    const route = linkKey(gameId, '', payload?.preferences?.p3p_protagonist === 'FEMC');
    for (const [k, v] of Object.entries(p.socialLinkRanks)) {
      ranks[k.replace(route, '').replace(`${gameId}_`, '')] = v;
    }
    const allOwned = [...new Set(p.ownedPersonas.map(k => k.replace(/^p[345]_/, '').replace(`${gameId}_`, '')))];
    const ownedPersonas = allOwned.filter(n => !n.startsWith('aigis:'));
    const episodeAigisPersonas = allOwned.filter(n => n.startsWith('aigis:')).map(n => n.slice(6));
    const completedDays = [...new Set(p.completedDayTasks.map(k => k.split('|')[1] || k))];
    return {
      gameId,
      ...(gameId === 'p3p' ? { p3pProtagonist: payload?.preferences?.p3p_protagonist || 'MALE' } : {}),
      currentDay: p.currentDay,
      noSpoilersMode: payload?.preferences?.no_spoilers_mode !== 'false',
      includeDlc: payload?.preferences?.show_dlc !== 'false',
      counts: {
        ownedPersonas: ownedPersonas.length,
        linksStarted: Object.keys(ranks).length,
        linksMaxed: p.maxedSocialLinks.length,
        daysCompleted: completedDays.length,
        requestsCompleted: p.completedRequests.length
      },
      socialLinkRanks: ranks,
      ownedPersonas,
      ...(episodeAigisPersonas.length ? { episodeAigisPersonas } : {}),
      completedDays
    };
  }

  return {
    createVault,
    rotateKey,
    deleteVault,
    resolveVault,
    linkPlatformToSyncKey,
    mutateVault,
    applyProgressPatch,
    importBackup,
    summarizeGame
  };
}
