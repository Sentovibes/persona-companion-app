import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STDIO_SCRIPT = path.resolve(HERE, '../src/stdio.js');
const PACKED_DATA = path.resolve(HERE, '../data');

function createRpcClient(child) {
  let buf = '';
  const pending = new Map();
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', chunk => {
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      const resolve = pending.get(msg.id);
      if (resolve) {
        pending.delete(msg.id);
        resolve(msg);
      }
    }
  });
  let nextId = 1;
  return {
    request(method, params = {}) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${method}`)), 5000);
        pending.set(id, msg => { clearTimeout(timer); resolve(msg); });
        child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
      });
    }
  };
}

test('local stdio MCP server boots with gzipped data, lists 12 tools, and persists day-by-day progress', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'persona-mcp-test-'));
  const vaultPath = path.join(tmpDir, 'vault.json');

  const child = spawn(process.execPath, [STDIO_SCRIPT], {
    env: {
      ...process.env,
      PERSONA_VAULT_PATH: vaultPath,
      ...(fs.existsSync(PACKED_DATA) ? { PERSONA_DATA_DIR: PACKED_DATA } : {})
    },
    stdio: ['pipe', 'pipe', 'pipe']
  });

  try {
    const rpc = createRpcClient(child);

    const init = await rpc.request('initialize', { protocolVersion: '2025-03-26', clientInfo: { name: 'test', version: '1.0' } });
    assert.equal(init.result.serverInfo.name, 'persona-companion-mcp');
    assert.ok(init.result.capabilities.resources, 'Must advertise resources capability');
    assert.ok(init.result.capabilities.prompts, 'Must advertise prompts capability');

    const listed = await rpc.request('tools/list');
    assert.equal(listed.result.tools.length, 20);
    for (const tool of listed.result.tools) {
      assert.ok(tool.annotations?.title, `Tool ${tool.name} must define annotations.title`);
      assert.equal(typeof tool.annotations?.readOnlyHint, 'boolean', `Tool ${tool.name} must define annotations.readOnlyHint`);
    }

    const fused = await rpc.request('tools/call', {
      name: 'fuse_personas',
      arguments: { game: 'p5r', ingredients: ['Regent', 'Jack Frost'] }
    });
    assert.equal(fused.result.structuredContent.result.name, 'Nekomata');

    const pathRes = await rpc.request('tools/call', {
      name: 'find_fusion_path',
      arguments: { game: 'p5r', from: 'Pixie', to: 'Alice', includeDlc: false }
    });
    assert.ok(pathRes.result.structuredContent.paths.length > 0);
    assert.equal(pathRes.result.structuredContent.includeDlc, false);

    const saved = await rpc.request('tools/call', {
      name: 'update_progress',
      arguments: { game: 'p5r', currentDay: '4/12', setLinkRanks: { Chariot: 4 }, addOwnedPersonas: ['Arsene'], includeDlc: false }
    });
    assert.equal(saved.result.structuredContent.ok, true);
    assert.equal(saved.result.structuredContent.progress.currentDay, '4/12');
    assert.equal(saved.result.structuredContent.progress.includeDlc, false);

    // Verify MCP Resources return active vault context with zero extra tool calls
    const resList = await rpc.request('resources/list');
    assert.ok(resList.result.resources.some(r => r.uri === 'persona://vault/active'));
    const vaultRes = await rpc.request('resources/read', { uri: 'persona://vault/active' });
    const vaultData = JSON.parse(vaultRes.result.contents[0].text);
    assert.equal(vaultData.games.p5r.currentDay, '4/12');

    // Verify MCP Prompts (5 built-in workflows)
    const promptList = await rpc.request('prompts/list');
    assert.equal(promptList.result.prompts.length, 5);
    assert.ok(promptList.result.prompts.some(p => p.name === 'boss-prep'));
    assert.ok(promptList.result.prompts.some(p => p.name === 'what-to-fuse'));
    const briefingPrompt = await rpc.request('prompts/get', { name: 'daily-briefing', arguments: { game: 'p5r' } });
    assert.match(briefingPrompt.result.messages[0].content.text, /get_today_plan/);

    const today = await rpc.request('tools/call', {
      name: 'get_today_plan',
      arguments: { game: 'p5r' }
    });
    assert.equal(today.result.structuredContent.date, '4/12');
    assert.ok(today.result.structuredContent.classroomAnswers.length > 0);
    assert.ok(fs.existsSync(vaultPath), 'Local vault JSON file should be persisted to disk');
  } finally {
    child.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
