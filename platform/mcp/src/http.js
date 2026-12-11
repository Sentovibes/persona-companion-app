#!/usr/bin/env node
/**
 * Self-hostable Node.js HTTP server (fallback / Docker / VPS option).
 * Exposes the exact same stateless Streamable HTTP MCP (/mcp) and REST API (/api/v1/*)
 * as the Cloudflare Worker.
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPersonaToolkit, createVaultService, handleMcpMessage } from '../../core/src/index.js';
import { createFsDataLoader, createJsonFileVaultStore } from '../../core/src/node.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PACKED_DATA = path.resolve(HERE, '../data');
const REPO_DATA = path.resolve(HERE, '../../../docs/data');
const DATA_DIR = process.env.PERSONA_DATA_DIR || (fs.existsSync(PACKED_DATA) ? PACKED_DATA : REPO_DATA);
const VAULT_FILE = process.env.PERSONA_VAULT_PATH || path.join(os.homedir(), '.persona-companion', 'http-vault.json');
const PORT = Number(process.env.PORT || 8787);

const dataLoader = createFsDataLoader(DATA_DIR);
const vaultService = createVaultService(createJsonFileVaultStore(VAULT_FILE));
const toolkit = createPersonaToolkit({ dataLoader, vaultService });

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, authorization, x-vault-key',
    'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS',
    ...headers
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type, authorization, x-vault-key',
      'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS'
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const syncKey = req.headers['x-vault-key'] || (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || null;

  try {
    if (url.pathname === '/health') {
      return sendJson(res, 200, { ok: true, mode: 'node-http', dataDir: path.basename(DATA_DIR) });
    }
    if (url.pathname === '/mcp' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}');
      const reply = await handleMcpMessage(toolkit, body, { syncKey });
      if (reply === null) { res.writeHead(202); res.end(); return; }
      return sendJson(res, 200, reply);
    }
    if (url.pathname === '/api/v1/vault' && req.method === 'POST') {
      const raw = await readBody(req);
      const body = raw ? JSON.parse(raw) : {};
      const created = await vaultService.createVault(body.backup || null);
      return sendJson(res, 201, { vaultId: created.vaultId, syncKey: created.syncKey, version: created.version });
    }
    return sendJson(res, 404, { error: 'Not found. Use POST /mcp or POST /api/v1/vault.' });
  } catch (err) {
    return sendJson(res, 400, { error: err.message || 'Bad request' });
  }
});

server.listen(PORT, () => {
  console.log(`Persona Companion HTTP MCP listening on http://localhost:${PORT}/mcp`);
});
