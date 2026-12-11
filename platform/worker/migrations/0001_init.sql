-- Persona Companion Cloud Progress Vault (Cloudflare D1 SQLite)
-- Single-row JSON document per vault = 1 read / 1 write per sync.
-- Optimistic locking via `version` prevents parallel AI tool calls from clobbering state.

CREATE TABLE IF NOT EXISTS vaults (
  vault_id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  payload_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS platform_links (
  platform TEXT NOT NULL,
  platform_user_id TEXT NOT NULL,
  vault_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (platform, platform_user_id),
  FOREIGN KEY (vault_id) REFERENCES vaults(vault_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_platform_links_vault ON platform_links(vault_id);
