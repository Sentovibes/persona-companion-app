#!/usr/bin/env node
/**
 * Zero-limit local stdio MCP server for Persona Companion App.
 * Works offline with Cursor, Antigravity, VS Code, Windsurf, and other MCP-compatible clients.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createPersonaToolkit, createVaultService, handleMcpMessage } from '../../core/src/index.js';
import { createFsDataLoader, createJsonFileVaultStore } from '../../core/src/node.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PACKED_DATA = path.resolve(HERE, '../data');
const REPO_DATA = path.resolve(HERE, '../../../docs/data');
const DATA_DIR = process.env.PERSONA_DATA_DIR || (fs.existsSync(PACKED_DATA) ? PACKED_DATA : REPO_DATA);
const VAULT_FILE = process.env.PERSONA_VAULT_PATH || path.join(os.homedir(), '.persona-companion', 'vault.json');

const dataLoader = createFsDataLoader(DATA_DIR);
const vaultStore = createJsonFileVaultStore(VAULT_FILE);
const vaultService = createVaultService(vaultStore);

// Ensure a default local vault exists so local AI sessions save progress automatically
async function ensureLocalVault() {
  const existing = await vaultStore.getById('local_default');
  if (existing) return existing.vaultId;
  const created = await vaultService.createVault();
  // Also alias as 'local_default' via platform link so restart finds it
  await vaultStore.linkPlatformUser('local', 'default', created.vaultId);
  return created.vaultId;
}

const linkedLocal = await vaultStore.getPlatformVaultId('local', 'default');
const defaultLocalVaultId = linkedLocal || await ensureLocalVault();

const toolkit = createPersonaToolkit({ dataLoader, vaultService, defaultLocalVaultId });

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', async line => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const msg = JSON.parse(trimmed);
    const reply = await handleMcpMessage(toolkit, msg, { vaultId: defaultLocalVaultId });
    if (reply !== null) {
      process.stdout.write(`${JSON.stringify(reply)}\n`);
    }
  } catch (err) {
    process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } })}\n`);
  }
});
