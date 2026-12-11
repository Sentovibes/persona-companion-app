#!/usr/bin/env node
/**
 * Minifies and gzip-compresses docs/data/*.json into platform/mcp/data/*.json.gz
 * so `npx -y persona-companion-mcp` downloads ~1.2–1.5 MB instead of 9.4 MB.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../../../docs/data');
const OUT = path.resolve(HERE, '../data');

let rawBytes = 0;
let gzBytes = 0;
let fileCount = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.name.endsWith('.json')) {
      const rel = path.relative(SRC, full);
      const raw = fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '');
      const minified = JSON.stringify(JSON.parse(raw));
      const compressed = zlib.gzipSync(Buffer.from(minified, 'utf8'), { level: 9 });
      const target = path.join(OUT, `${rel}.gz`);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, compressed);
      rawBytes += Buffer.byteLength(raw, 'utf8');
      gzBytes += compressed.length;
      fileCount++;
    }
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
walk(SRC);
console.log(`Packed ${fileCount} datasets: ${(rawBytes / 1024 / 1024).toFixed(2)} MB -> ${(gzBytes / 1024 / 1024).toFixed(2)} MB (.json.gz)`);
