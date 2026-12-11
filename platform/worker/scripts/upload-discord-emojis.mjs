#!/usr/bin/env node
/**
 * Slices docs/assets/icons/elem_sprites.svg into colored 128x128 PNG icons
 * and uploads them as Discord Application Emojis (free, works in every server & DM).
 *
 * Usage:
 *   Export SVGs/PNGs locally:
 *     node platform/worker/scripts/upload-discord-emojis.mjs --export-only
 *   Upload to Discord App (prints DISCORD_EMOJIS JSON):
 *     DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... node platform/worker/scripts/upload-discord-emojis.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SPRITE_PATH = path.resolve(HERE, '../../../docs/assets/icons/elem_sprites.svg');
const OUT_DIR = path.resolve(HERE, '../.generated-emojis');

const ICON_MAP = [
  { key: 'Slash', name: 'p_slash', symbol: 'sword-icon', color: '#ff9800' },
  { key: 'Phys', name: 'p_phys', symbol: 'phys-icon', color: '#ff9800' },
  { key: 'Gun', name: 'p_gun', symbol: 'gun-icon', color: '#ff9800' },
  { key: 'Fire', name: 'p_fire', symbol: 'fire-icon', color: '#ff5252' },
  { key: 'Ice', name: 'p_ice', symbol: 'ice-icon', color: '#29b6f6' },
  { key: 'Elec', name: 'p_elec', symbol: 'elec-icon', color: '#ffee58' },
  { key: 'Wind', name: 'p_wind', symbol: 'wind-icon', color: '#66bb6a' },
  { key: 'Psy', name: 'p_psy', symbol: 'psy-icon', color: '#ea80fc' },
  { key: 'Nuke', name: 'p_nuke', symbol: 'nuke-icon', color: '#26c6da' },
  { key: 'Bless', name: 'p_bless', symbol: 'light-icon', color: '#fff59d' },
  { key: 'Curse', name: 'p_curse', symbol: 'skull-icon', color: '#ef5350' },
  { key: 'Almighty', name: 'p_almighty', symbol: 'per-almighty-icon', color: '#cfd8dc' },
  { key: 'Ailment', name: 'p_ailment', symbol: 'per-ailment-icon', color: '#b388ff' },
  { key: 'Recovery', name: 'p_recovery', symbol: 'per-recovery-icon', color: '#69f0ae' },
  { key: 'Support', name: 'p_support', symbol: 'per-support-icon', color: '#448aff' },
  { key: 'Passive', name: 'p_passive', symbol: 'per-passive-icon', color: '#ffd740' }
];

const sprite = fs.readFileSync(SPRITE_PATH, 'utf8');
fs.mkdirSync(OUT_DIR, { recursive: true });

function extractSymbolInner(id) {
  const re = new RegExp(`<symbol\\s+id="${id}"[^>]*>([\\s\\S]*?)<\\/symbol>`, 'i');
  const m = re.exec(sprite);
  if (!m) throw new Error(`Symbol #${id} not found in elem_sprites.svg`);
  return m[1].trim();
}

function svgToPng(svgFile, pngFile) {
  for (const [cmd, args] of [
    ['rsvg-convert', ['-w', '128', '-h', '128', svgFile, '-o', pngFile]],
    ['magick', ['-background', 'none', '-density', '256', svgFile, '-resize', '128x128', pngFile]],
    ['inkscape', [svgFile, '--export-type=png', '--export-width=128', `--export-filename=${pngFile}`]]
  ]) {
    try {
      execFileSync(cmd, args, { stdio: 'ignore' });
      if (fs.existsSync(pngFile)) return true;
    } catch { /* try next converter */ }
  }
  return false;
}

const exported = [];
for (const icon of ICON_MAP) {
  const inner = extractSymbolInner(icon.symbol).replace(/currentColor/g, icon.color);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="128" height="128">\n  ${inner}\n</svg>\n`;
  const svgFile = path.join(OUT_DIR, `${icon.name}.svg`);
  const pngFile = path.join(OUT_DIR, `${icon.name}.png`);
  fs.writeFileSync(svgFile, svg, 'utf8');
  const hasPng = svgToPng(svgFile, pngFile);
  exported.push({ ...icon, svgFile, pngFile: hasPng ? pngFile : null });
}

console.log(`Exported ${exported.length} Persona icons to ${OUT_DIR}`);
if (process.argv.includes('--export-only')) {
  process.exit(0);
}

const APP_ID = process.env.DISCORD_APP_ID;
const TOKEN = process.env.DISCORD_BOT_TOKEN;
if (!APP_ID || !TOKEN) {
  console.log('Set DISCORD_APP_ID and DISCORD_BOT_TOKEN to upload Application Emojis automatically.');
  process.exit(0);
}

const emojiMap = {};
for (const item of exported) {
  if (!item.pngFile) {
    console.warn(`Skipping ${item.name}: install rsvg-convert (librsvg2-bin) or ImageMagick to rasterize SVG -> PNG.`);
    continue;
  }
  const b64 = fs.readFileSync(item.pngFile).toString('base64');
  const res = await fetch(`https://discord.com/api/v10/applications/${APP_ID}/emojis`, {
    method: 'POST',
    headers: { Authorization: `Bot ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: item.name, image: `data:image/png;base64,${b64}` })
  });
  const data = await res.json();
  if (!res.ok) {
    console.error(`Failed uploading ${item.name}:`, res.status, data);
    continue;
  }
  emojiMap[item.key] = `<:${data.name}:${data.id}>`;
}

// Map aliases so every Persona game's element names hit the right icon
if (emojiMap.Bless) emojiMap.Light = emojiMap.Bless;
if (emojiMap.Curse) emojiMap.Dark = emojiMap.Curse;
if (emojiMap.Nuke) emojiMap.Nuclear = emojiMap.Nuke;
if (emojiMap.Phys) { emojiMap.Strike = emojiMap.Phys; emojiMap.Pierce = emojiMap.Gun || emojiMap.Phys; }
if (emojiMap.Recovery) emojiMap.Healing = emojiMap.Recovery;

console.log('\nPaste this JSON into your private bot env as DISCORD_EMOJIS:\n');
console.log(JSON.stringify(emojiMap, null, 2));
