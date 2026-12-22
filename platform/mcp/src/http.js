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
// Bind to loopback by default: the MCP spec asks local servers not to listen on every interface.
const HOST = process.env.HOST || '127.0.0.1';
// Same cap as the Cloudflare Worker: a complete backup of all seven games fits
const MAX_BODY_BYTES = 1024 * 1024;
const EXTRA_ORIGINS = String(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);

/** Rejects browser requests from other sites (DNS rebinding); requests without Origin are non-browser clients. */
function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin)) return true;
  return EXTRA_ORIGINS.includes('*') || EXTRA_ORIGINS.includes(origin);
}

const dataLoader = createFsDataLoader(DATA_DIR);
const vaultService = createVaultService(createJsonFileVaultStore(VAULT_FILE));
const toolkit = createPersonaToolkit({ dataLoader, vaultService });

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        const err = new Error(`Payload exceeds ${MAX_BODY_BYTES / 1024} KB limit.`);
        err.status = 413;
        // Stop buffering but drain the rest, so the 413 response can still be sent
        req.removeAllListeners('data');
        req.resume();
        reject(err);
        return;
      }
      chunks.push(c);
    });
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

  if (!isAllowedOrigin(req.headers.origin)) {
    return sendJson(res, 403, { error: 'Origin not allowed.' });
  }

  try {
    if (url.pathname === '/health') {
      return sendJson(res, 200, { ok: true, mode: 'node-http', dataDir: path.basename(DATA_DIR) });
    }
    if (url.pathname === '/mcp' && req.method === 'GET') {
      res.writeHead(405, { allow: 'POST, OPTIONS' });
      res.end();
      return;
    }
    if (url.pathname === '/mcp' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse((await readBody(req)) || '');
      } catch (err) {
        if (err.status) throw err;
        return sendJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      }
      const reply = await handleMcpMessage(toolkit, body, { syncKey });
      if (reply === null) { res.writeHead(202); res.end(); return; }
      return sendJson(res, 200, reply);
    }
    if (url.pathname === '/api/v1/vault' && req.method === 'POST') {
      const raw = await readBody(req);
      let body = {};
      try {
        if (raw.trim()) body = JSON.parse(raw);
      } catch {
        return sendJson(res, 400, { error: 'Request body is not valid JSON.' });
      }
      const created = await vaultService.createVault(body?.backup || null);
      return sendJson(res, 201, { vaultId: created.vaultId, syncKey: created.syncKey, version: created.version });
    }
    return sendJson(res, 404, { error: 'Not found. Use POST /mcp or POST /api/v1/vault.' });
  } catch (err) {
    // Only errors raised with a status were written for the caller
    if (!err?.status) {
      console.error('Unhandled error:', err);
      return sendJson(res, 500, { error: 'Internal server error' });
    }
    return sendJson(res, err.status, { error: err.message }, err.status === 413 ? { connection: 'close' } : {});
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Persona Companion HTTP MCP listening on http://${HOST}:${PORT}/mcp`);
});
