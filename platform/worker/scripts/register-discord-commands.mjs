#!/usr/bin/env node
/**
 * Registers Discord Slash Commands (with Autocomplete) for Persona Companion Bot.
 * Usage: DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... [DISCORD_GUILD_ID=...] node register-discord-commands.mjs
 */
import { VALID_GAMES } from '../../core/src/constants.js';

const APP_ID = process.env.DISCORD_APP_ID;
const TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD_ID = process.env.DISCORD_GUILD_ID;

if (!APP_ID || !TOKEN) {
  console.error('Set DISCORD_APP_ID and DISCORD_BOT_TOKEN environment variables.');
  process.exit(1);
}

const gameOption = {
  name: 'game',
  description: 'Persona game (default: p5r)',
  type: 3,
  required: false,
  choices: VALID_GAMES.map(g => ({ name: g.toUpperCase(), value: g }))
};

const commands = [
  {
    name: 'persona',
    description: 'View a full Persona Compendium card (artwork, stats, affinities, skills, inheritance)',
    options: [
      { name: 'persona', description: 'Persona name (e.g. Yoshitsune, Alice)', type: 3, required: true, autocomplete: true },
      gameOption
    ]
  },
  {
    name: 'today',
    description: 'Get today’s classroom answers, crosswords, guide, and link deadlines',
    options: [gameOption, { name: 'date', description: 'In-game date (e.g. 6/14)', type: 3, required: false }]
  },
  {
    name: 'done',
    description: 'Mark your current in-game day complete and advance to the next day',
    options: [gameOption, { name: 'date', description: 'Optional date to mark done', type: 3, required: false }]
  },
  {
    name: 'rank',
    description: 'Update a Confidant / Social Link rank in your Cloud Vault',
    options: [
      { name: 'arcana', description: 'Arcana name (e.g. Chariot)', type: 3, required: true, autocomplete: true },
      { name: 'rank', description: 'Rank (1-10)', type: 4, required: true, min_value: 1, max_value: 10 },
      gameOption
    ]
  },
  {
    name: 'fuse',
    description: 'Calculate forward fusion (2 personas) or cheapest reverse recipes (1 persona)',
    options: [
      { name: 'persona', description: 'Target Persona (or first ingredient)', type: 3, required: true, autocomplete: true },
      { name: 'second', description: 'Optional second ingredient for forward fusion', type: 3, required: false, autocomplete: true },
      gameOption
    ]
  },
  {
    name: 'skill',
    description: 'Look up who learns a skill and its Skill Card / itemization sources',
    options: [
      { name: 'skill', description: 'Skill name (e.g. Arms Master, Charge)', type: 3, required: true, autocomplete: true },
      gameOption
    ]
  },
  {
    name: 'build',
    description: 'Find optimal multi-step fusion routes to put up to 4 skills onto a Persona',
    options: [
      { name: 'target', description: 'Target Persona name', type: 3, required: true, autocomplete: true },
      { name: 'skills', description: 'Comma-separated skills (up to 4)', type: 3, required: true },
      gameOption,
      { name: 'level', description: 'Optional protagonist level cap (1-99)', type: 4, required: false, min_value: 1, max_value: 99 }
    ]
  },
  {
    name: 'weakness',
    description: 'Look up enemy/shadow weaknesses and affinities (spoiler-safe)',
    options: [{ name: 'enemy', description: 'Enemy or boss name', type: 3, required: true, autocomplete: true }, gameOption]
  },
  {
    name: 'class',
    description: 'Look up classroom, exam, or crossword answers by date or keyword',
    options: [{ name: 'query', description: 'Date (4/12) or keyword', type: 3, required: true }, gameOption]
  },
  {
    name: 'sync',
    description: 'Get, link, or rotate your private Cross-Platform Cloud Progress Vault Sync Key',
    options: [
      { name: 'code', description: 'Existing pc_... Sync Key to link (or "rotate")', type: 3, required: false },
      { name: 'rotate', description: 'Revoke your current key and mint a new one', type: 5, required: false }
    ]
  }
];

const endpoint = GUILD_ID
  ? `https://discord.com/api/v10/applications/${APP_ID}/guilds/${GUILD_ID}/commands`
  : `https://discord.com/api/v10/applications/${APP_ID}/commands`;

const res = await fetch(endpoint, {
  method: 'PUT',
  headers: { Authorization: `Bot ${TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(commands)
});

if (!res.ok) {
  console.error('Failed to register commands:', res.status, await res.text());
  process.exit(1);
}
console.log(`Registered ${commands.length} Discord commands (with autocomplete) successfully.`);
