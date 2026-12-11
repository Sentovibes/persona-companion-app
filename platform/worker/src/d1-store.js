/**
 * Cloudflare D1 VaultStore with optimistic concurrency locking (`version` column).
 */
export function createD1VaultStore(db) {
  function parseRow(row) {
    if (!row) return null;
    return {
      vaultId: row.vault_id,
      tokenHash: row.token_hash,
      payload: JSON.parse(row.payload_json),
      version: Number(row.version) || 1,
      updatedAt: Number(row.updated_at) || 0
    };
  }

  return {
    async getById(vaultId) {
      const row = await db.prepare('SELECT vault_id, token_hash, payload_json, version, updated_at FROM vaults WHERE vault_id = ?')
        .bind(vaultId).first();
      return parseRow(row);
    },

    async getByTokenHash(tokenHash) {
      const row = await db.prepare('SELECT vault_id, token_hash, payload_json, version, updated_at FROM vaults WHERE token_hash = ?')
        .bind(tokenHash).first();
      return parseRow(row);
    },

    async create({ vaultId, tokenHash, payload, updatedAt }) {
      await db.prepare('INSERT INTO vaults (vault_id, token_hash, payload_json, version, updated_at) VALUES (?, ?, ?, 1, ?)')
        .bind(vaultId, tokenHash, JSON.stringify(payload), updatedAt).run();
      return { vaultId, tokenHash, payload, version: 1, updatedAt };
    },

    async compareAndSwap({ vaultId, expectedVersion, payload, updatedAt }) {
      const res = await db.prepare(
        'UPDATE vaults SET payload_json = ?, version = version + 1, updated_at = ? WHERE vault_id = ? AND version = ?'
      ).bind(JSON.stringify(payload), updatedAt, vaultId, expectedVersion).run();
      return Number(res?.meta?.changes || 0) === 1;
    },

    async rotateTokenHash({ vaultId, expectedVersion, newTokenHash, updatedAt }) {
      const res = await db.prepare(
        'UPDATE vaults SET token_hash = ?, version = version + 1, updated_at = ? WHERE vault_id = ? AND version = ?'
      ).bind(newTokenHash, updatedAt, vaultId, expectedVersion).run();
      return Number(res?.meta?.changes || 0) === 1;
    },

    async deleteVault(vaultId) {
      // Explicit deletes: D1 does not enforce ON DELETE CASCADE unless foreign keys are switched on
      const [, res] = await db.batch([
        db.prepare('DELETE FROM platform_links WHERE vault_id = ?').bind(vaultId),
        db.prepare('DELETE FROM vaults WHERE vault_id = ?').bind(vaultId)
      ]);
      return Number(res?.meta?.changes || 0) === 1;
    },

    async getPlatformVaultId(platform, platformUserId) {
      const row = await db.prepare('SELECT vault_id FROM platform_links WHERE platform = ? AND platform_user_id = ?')
        .bind(platform, String(platformUserId)).first();
      return row ? row.vault_id : null;
    },

    async linkPlatformUser(platform, platformUserId, vaultId) {
      await db.prepare(
        'INSERT INTO platform_links (platform, platform_user_id, vault_id, created_at) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT(platform, platform_user_id) DO UPDATE SET vault_id = excluded.vault_id'
      ).bind(platform, String(platformUserId), vaultId, Date.now()).run();
    }
  };
}
