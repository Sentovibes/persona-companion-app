import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createGameDataFacade, stripBom } from './loader.js';

/**
 * Node.js filesystem DataLoader.
 * Automatically reads either plain `.json` or gzip-compressed `.json.gz` datasets
 * (used by the minified npm `persona-companion-mcp` package to keep cold starts fast).
 */
export function createFsDataLoader(dataDir) {
  const cache = new Map();

  async function readJson(relPath) {
    if (cache.has(relPath)) return cache.get(relPath);
    const fullPath = path.join(dataDir, relPath);
    let text;
    if (fs.existsSync(fullPath)) {
      text = stripBom(fs.readFileSync(fullPath, 'utf8'));
    } else if (fs.existsSync(`${fullPath}.gz`)) {
      text = stripBom(zlib.gunzipSync(fs.readFileSync(`${fullPath}.gz`)).toString('utf8'));
    } else {
      throw new Error(`Dataset not found: ${relPath} (looked in ${dataDir})`);
    }
    const parsed = JSON.parse(text);
    cache.set(relPath, parsed);
    return parsed;
  }

  return createGameDataFacade(readJson);
}

/**
 * Local JSON file VaultStore for zero-limit local stdio MCP usage.
 * Supports optimistic version locking matching the D1 VaultStore contract.
 */
export function createJsonFileVaultStore(filePath) {
  function readAll() {
    if (!fs.existsSync(filePath)) return { vaults: {}, platformLinks: {} };
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return {
        vaults: raw.vaults && typeof raw.vaults === 'object' ? raw.vaults : {},
        platformLinks: raw.platformLinks && typeof raw.platformLinks === 'object' ? raw.platformLinks : {}
      };
    } catch {
      return { vaults: {}, platformLinks: {} };
    }
  }

  function writeAll(db) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  }

  return {
    async getById(vaultId) {
      const db = readAll();
      const row = db.vaults[vaultId];
      return row ? { vaultId, tokenHash: row.tokenHash, payload: structuredClone(row.payload), version: row.version, updatedAt: row.updatedAt } : null;
    },
    async getByTokenHash(tokenHash) {
      const db = readAll();
      for (const [vaultId, row] of Object.entries(db.vaults)) {
        if (row.tokenHash === tokenHash) {
          return { vaultId, tokenHash: row.tokenHash, payload: structuredClone(row.payload), version: row.version, updatedAt: row.updatedAt };
        }
      }
      return null;
    },
    async create({ vaultId, tokenHash, payload, updatedAt }) {
      const db = readAll();
      db.vaults[vaultId] = { tokenHash, payload: structuredClone(payload), version: 1, updatedAt };
      writeAll(db);
      return { vaultId, tokenHash, payload: structuredClone(payload), version: 1, updatedAt };
    },
    async compareAndSwap({ vaultId, expectedVersion, payload, updatedAt }) {
      const db = readAll();
      const row = db.vaults[vaultId];
      if (!row || row.version !== expectedVersion) return false;
      row.payload = structuredClone(payload);
      row.version = expectedVersion + 1;
      row.updatedAt = updatedAt;
      writeAll(db);
      return true;
    },
    async rotateTokenHash({ vaultId, expectedVersion, newTokenHash, updatedAt }) {
      const db = readAll();
      const row = db.vaults[vaultId];
      if (!row || row.version !== expectedVersion) return false;
      row.tokenHash = newTokenHash;
      row.version = expectedVersion + 1;
      row.updatedAt = updatedAt;
      writeAll(db);
      return true;
    },
    async getPlatformVaultId(platform, platformUserId) {
      const db = readAll();
      return db.platformLinks[`${platform}:${platformUserId}`] || null;
    },
    async deleteVault(vaultId) {
      const db = readAll();
      const existed = Boolean(db.vaults[vaultId]);
      delete db.vaults[vaultId];
      for (const [k, v] of Object.entries(db.platformLinks)) if (v === vaultId) delete db.platformLinks[k];
      writeAll(db);
      return existed;
    },
    async linkPlatformUser(platform, platformUserId, vaultId) {
      const db = readAll();
      db.platformLinks[`${platform}:${platformUserId}`] = vaultId;
      writeAll(db);
    }
  };
}
