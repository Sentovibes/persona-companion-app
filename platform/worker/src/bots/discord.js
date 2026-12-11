import { GAME_LABELS, VALID_GAMES } from '../../../core/src/constants.js';
import { resolveQueryAlias } from '../../../core/src/tools.js';

const SITE_BASE = 'https://sentovibes.github.io/persona-companion-app';
const APP_ICON = `${SITE_BASE}/icon.webp`;

const GAME_THEME = {
  p3fes: { color: 0x0288D1, logo: `${SITE_BASE}/assets/p3r_logo.png` },
  p3p: { color: 0x0288D1, logo: `${SITE_BASE}/assets/p3r_logo.png` },
  p3r: { color: 0x2979FF, logo: `${SITE_BASE}/assets/p3r_logo.png` },
  p4: { color: 0xFBC02D, logo: `${SITE_BASE}/assets/p4g_logo.png` },
  p4g: { color: 0xFBC02D, logo: `${SITE_BASE}/assets/p4g_logo.png` },
  p5: { color: 0xE53935, logo: `${SITE_BASE}/assets/p5r_logo.png` },
  p5r: { color: 0xE53935, logo: `${SITE_BASE}/assets/p5r_logo.png` }
};

function parseCustomEmojis(env) {
  if (!env?.DISCORD_EMOJIS) return {};
  if (typeof env.DISCORD_EMOJIS === 'object') return env.DISCORD_EMOJIS;
  try { return JSON.parse(env.DISCORD_EMOJIS); } catch { return {}; }
}

/** Formats an element using uploaded Persona SVG Application Emojis when available, or crisp text. */
function elemTag(elem, customEmojis = {}) {
  const icon = customEmojis[elem] || '';
  return icon ? `${icon} **${elem}**` : `**${elem}**`;
}

function slugifyArtwork(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[èé]/g, 'e')
    .replace(/[ā]/g, 'a')
    .replace(/[ō]/g, 'o')
    .replace(/[ū]/g, 'u')
    .replace(/[î]/g, 'i')
    .replace(/\s+/g, '_')
    .replace(/\//g, '_')
    .replace(/[:?'’&]/g, '');
}

export function personaImageUrl(name) {
  return name ? `${SITE_BASE}/assets/images/personas/${encodeURIComponent(slugifyArtwork(name))}.webp` : APP_ICON;
}

export function enemyImageUrl(name, gameId) {
  if (!name) return APP_ICON;
  let clean = String(name);
  if (/\s[A-Z]$/.test(clean)) clean = clean.slice(0, -2).trim();
  if (clean.includes(' & ')) clean = clean.split(' & ')[0];
  if (gameId === 'p3r') {
    const bossMap = { 'chidori yoshino': 'chidori', 'jin shirato': 'jin', 'takaya sakaki': 'takaya' };
    if (bossMap[clean.toLowerCase()]) clean = bossMap[clean.toLowerCase()];
  }
  return `${SITE_BASE}/assets/images/enemies/${encodeURIComponent(slugifyArtwork(clean))}.webp`;
}

function themeOf(gameId) {
  return GAME_THEME[gameId] || { color: 0xC9A45C, logo: APP_ICON };
}

function formatAffinities(affinities, customEmojis = {}) {
  const entries = Object.entries(affinities || {});
  if (!entries.length) return '`All Neutral`';
  return entries.map(([elem, code]) => `${elemTag(elem, customEmojis)} \`${code}\``).join('  ·  ');
}

function statBar(val) {
  const n = Math.max(0, Math.min(99, Number(val) || 0));
  const filled = Math.round((n / 99) * 10);
  return `${String(n).padStart(2, ' ')} ${'█'.repeat(filled)}${'░'.repeat(10 - filled)}`;
}

function formatStatsBlock(stats) {
  if (!stats) return null;
  const arr = Array.isArray(stats)
    ? stats
    : [stats.strength ?? stats.st, stats.magic ?? stats.ma, stats.endurance ?? stats.en, stats.agility ?? stats.ag, stats.luck ?? stats.lu];
  if (arr.every(v => v === undefined || v === null)) return null;
  const labels = ['ST', 'MA', 'EN', 'AG', 'LU'];
  return '```\n' + labels.map((l, i) => `${l} ${statBar(arr[i])}`).join('\n') + '\n```';
}

function rankStars(rank) {
  const r = Math.max(0, Math.min(10, Number(rank) || 0));
  return `${'★'.repeat(r)}${'☆'.repeat(10 - r)}  \`${r === 10 ? 'MAX' : `Rank ${r}/10`}\``;
}

function hexToBytes(hex) {
  const clean = String(hex || '').trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function verifyDiscordSignature(publicKeyHex, signatureHex, timestamp, rawBody) {
  if (!publicKeyHex || !signatureHex || !timestamp) return false;
  try {
    const key = await crypto.subtle.importKey('raw', hexToBytes(publicKeyHex), { name: 'Ed25519' }, false, ['verify']);
    const msg = new TextEncoder().encode(timestamp + rawBody);
    return await crypto.subtle.verify('Ed25519', key, hexToBytes(signatureHex), msg);
  } catch {
    return false;
  }
}

function opt(interaction, name) {
  return interaction?.data?.options?.find(o => o.name === name)?.value;
}

function focusedOption(interaction) {
  return interaction?.data?.options?.find(o => o.focused);
}

function cardReply({ embeds, content = undefined, ephemeral = false, components = undefined }) {
  return new Response(JSON.stringify({
    type: 4,
    data: {
      ...(content ? { content: String(content).slice(0, 1950) } : {}),
      ...(embeds ? { embeds } : {}),
      ...(ephemeral ? { flags: 64 } : {}),
      ...(components ? { components } : {})
    }
  }), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

function errorCard(title, description, ephemeral = true) {
  return cardReply({
    ephemeral,
    embeds: [{
      color: 0xEF5350,
      title,
      description: String(description).slice(0, 1900),
      footer: { text: 'Persona Companion', icon_url: APP_ICON }
    }]
  });
}

function autocompleteReply(choices) {
  return new Response(JSON.stringify({
    type: 8,
    data: { choices: choices.slice(0, 25).map(v => ({ name: String(v).slice(0, 100), value: String(v).slice(0, 100) })) }
  }), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

function buildPersonaCard(res, customEmojis = {}) {
  const theme = themeOf(res.game);
  const fields = [];
  const statsBlock = formatStatsBlock(res.stats);
  if (statsBlock) fields.push({ name: 'Base Stats', value: statsBlock, inline: false });
  fields.push({ name: 'Elemental Affinities', value: formatAffinities(res.affinities, customEmojis), inline: false });
  if (res.inheritance?.label) {
    fields.push({ name: 'Inheritance', value: `**${res.inheritance.label}** — ${res.inheritance.rule || 'Standard'}`, inline: true });
  }
  fields.push({ name: 'Summon Cost', value: `\`¥${Number(res.summonCostYen || 0).toLocaleString()}\``, inline: true });
  if (res.heartItem) fields.push({ name: 'Heart Item', value: res.heartItem, inline: true });
  if (res.itemization) {
    const parts = [
      res.itemization.normal ? `Normal: **${res.itemization.normal}**` : null,
      res.itemization.alarm ? `Alarm: **${res.itemization.alarm}**` : null
    ].filter(Boolean);
    if (parts.length) fields.push({ name: 'Electric Chair', value: parts.join('\n'), inline: true });
  }
  const skillEntries = Object.entries(res.skills || {});
  if (skillEntries.length) {
    const skillText = skillEntries
      .slice(0, 10)
      .map(([sk, lv]) => `• **${sk}** \`${Number(lv) < 1 ? 'Innate' : `Lv.${Math.floor(lv)}`}\``)
      .join('\n');
    fields.push({ name: 'Skills', value: skillText, inline: false });
  }

  return {
    embeds: [{
      color: theme.color,
      author: { name: `${GAME_LABELS[res.game] || res.game} · Compendium`, icon_url: APP_ICON },
      title: `${res.name}${res.owned ? ' [Owned]' : ''}`,
      description: `**${res.arcana}** Arcana · **Lv. ${res.level}**${res.owned ? ' · Registered in Vault' : ''}`,
      thumbnail: { url: personaImageUrl(res.name) },
      fields,
      footer: { text: 'Persona Companion', icon_url: APP_ICON }
    }],
    components: [{
      type: 1,
      components: [
        { type: 2, style: 1, label: 'Cheapest Recipes', custom_id: `recipes:${res.game}:${res.name.slice(0, 60)}` },
        { type: 2, style: 3, label: res.owned ? 'Registered' : 'Mark Owned', custom_id: `own:${res.game}:${res.name.slice(0, 60)}`, disabled: Boolean(res.owned) }
      ]
    }]
  };
}

function buildTodayCard(res) {
  const theme = themeOf(res.game);
  const fields = [];
  if (res.guide?.title) {
    fields.push({
      name: `Day Guide — ${res.guide.title}`,
      value: (res.guide.summary || res.guide.details || 'Scheduled event day.').slice(0, 1000),
      inline: false
    });
  }
  if (res.classroomAnswers?.length) {
    fields.push({
      name: 'Classroom Answers',
      value: res.classroomAnswers.map(q => `• **${q.Answer}**${q.Question ? `\n  _${q.Question.slice(0, 110)}_` : ''}`).join('\n').slice(0, 1000),
      inline: false
    });
  }
  if (res.crosswords?.length) {
    fields.push({
      name: 'Crossword',
      value: res.crosswords.map(c => `• ${c.clue} → **${c.answer}**`).join('\n').slice(0, 1000),
      inline: false
    });
  }
  if (res.upcoming?.length) {
    fields.push({
      name: 'Upcoming Exams & Deadlines',
      value: res.upcoming.map(u => `• **${u.title}** — \`${u.date}\` _(in ${u.daysAway}d)_`).join('\n'),
      inline: false
    });
  }
  if (res.deadlineWarnings?.length) {
    fields.push({
      name: 'Link Deadline Warnings',
      value: res.deadlineWarnings.map(w => `• **${w.arcana}** \`R${w.currentRank}/${w.targetRank}\` by **${w.deadline}** (${w.daysLeft}d left)`).join('\n'),
      inline: false
    });
  }
  if (!fields.length) {
    fields.push({ name: 'Free Day', value: 'No fixed story event or classroom question today—great day for Social Links or dungeon prep.', inline: false });
  }

  return {
    embeds: [{
      color: theme.color,
      author: { name: `${GAME_LABELS[res.game] || res.game} · Today Planner`, icon_url: APP_ICON },
      title: `${res.date}${res.weekday ? ` (${res.weekday})` : ''}${res.completed ? ' · Completed' : ''}`,
      thumbnail: { url: theme.logo },
      fields,
      footer: { text: 'Persona Companion · Date-Based Spoiler Guard Active', icon_url: APP_ICON }
    }],
    components: [{
      type: 1,
      components: [{ type: 2, style: 3, label: 'Mark Day Done & Next Day', custom_id: `advance_day:${res.game}` }]
    }]
  };
}

function buildEnemyCard(res, game, rawQuery, customEmojis = {}) {
  const theme = themeOf(game);
  if (res.spoilerHidden) {
    return {
      embeds: [{
        color: 0x7E57C2,
        author: { name: `${GAME_LABELS[game] || game} · No Spoilers Mode`, icon_url: APP_ICON },
        title: 'Boss Concealed Until In-Game Date',
        description: res.message,
        footer: { text: 'Tap below to reveal anyway', icon_url: APP_ICON }
      }],
      components: [{
        type: 1,
        components: [{ type: 2, style: 4, label: 'Reveal Spoiler', custom_id: `reveal_enemy:${game}:${String(rawQuery || '').slice(0, 60)}` }]
      }]
    };
  }

  const e = res.enemy;
  const g = res.bossGuide;
  const titleName = e?.name || g?.name || rawQuery;
  const fields = [];
  if (e) {
    fields.push({ name: 'HP / SP', value: `**${e.hp ?? '?'}** HP · **${e.sp ?? '?'}** SP`, inline: true });
    fields.push({ name: 'Location', value: e.area || g?.location || 'Unknown', inline: true });
    fields.push({ name: 'Elemental Affinities', value: formatAffinities(e.affinities, customEmojis), inline: false });
    if (e.skills?.length) fields.push({ name: 'Skills', value: e.skills.slice(0, 12).join(', '), inline: false });
    if (e.drops) {
      const dropsText = Array.isArray(e.drops) ? e.drops.join(', ') : typeof e.drops === 'object' ? Object.values(e.drops).filter(Boolean).join(', ') : String(e.drops);
      if (dropsText) fields.push({ name: 'Drops', value: dropsText.slice(0, 500), inline: false });
    }
  }
  if (g?.strategy) {
    fields.push({ name: 'Boss Strategy', value: String(g.strategy).slice(0, 950), inline: false });
  }

  return {
    embeds: [{
      color: theme.color,
      author: { name: `${GAME_LABELS[game] || game} · Bestiary`, icon_url: APP_ICON },
      title: `${titleName} (Lv. ${e?.level ?? g?.level ?? '?'})`,
      thumbnail: { url: enemyImageUrl(titleName, game) },
      fields,
      footer: { text: 'Persona Companion · Bestiary', icon_url: APP_ICON }
    }]
  };
}

async function handleAutocomplete(interaction, toolkit, ctx) {
  const focused = focusedOption(interaction);
  if (!focused) return autocompleteReply([]);
  const game = opt(interaction, 'game') || 'p5r';
  const rawVal = String(focused.value || '').trim();
  const aliasKind = focused.name === 'arcana' ? 'link' : 'persona';
  const q = String(resolveQueryAlias(rawVal, aliasKind) || rawVal).toLowerCase();

  if (focused.name === 'persona' || focused.name === 'second' || focused.name === 'target') {
    const personas = await toolkit.dataLoader.getPersonas(game);
    const matches = Object.keys(personas).filter(n => !q || n.toLowerCase().includes(q));
    return autocompleteReply(matches);
  }
  if (focused.name === 'enemy') {
    const res = await toolkit.callTool('search_game_data', { game, query: rawVal || 'a', category: 'enemies', limit: 20 }, ctx);
    const names = (res.results || []).filter(r => r.name !== '[Spoiler Boss]').map(r => r.name);
    return autocompleteReply([...new Set(names)]);
  }
  if (focused.name === 'arcana') {
    const links = await toolkit.dataLoader.getSocialLinks(game);
    const matches = Object.keys(links || {}).filter(a => !q || a.toLowerCase().includes(q));
    return autocompleteReply(matches);
  }
  if (focused.name === 'skill') {
    const skills = await toolkit.dataLoader.getSkills(game);
    const matches = skills.map(s => s.name).filter(n => !q || n.toLowerCase().includes(q));
    return autocompleteReply([...new Set(matches)]);
  }
  return autocompleteReply([]);
}

export async function handleDiscordWebhook(request, env, toolkit) {
  const rawBody = await request.text();
  if (env?.DISCORD_PUBLIC_KEY) {
    const sig = request.headers.get('X-Signature-Ed25519');
    const ts = request.headers.get('X-Signature-Timestamp');
    const ok = await verifyDiscordSignature(env.DISCORD_PUBLIC_KEY, sig, ts, rawBody);
    if (!ok) return new Response('Invalid request signature', { status: 401 });
  }

  const interaction = JSON.parse(rawBody || '{}');
  if (interaction.type === 1) {
    return new Response(JSON.stringify({ type: 1 }), { status: 200, headers: { 'content-type': 'application/json' } });
  }

  const userId = interaction.member?.user?.id || interaction.user?.id || 'unknown';
  const ctx = { platform: 'discord', platformUserId: userId, autoCreateVault: true };
  const customEmojis = parseCustomEmojis(env);

  if (interaction.type === 4) {
    return handleAutocomplete(interaction, toolkit, ctx);
  }

  if (interaction.type === 3) {
    const customId = String(interaction.data?.custom_id || '');
    const [action, btnGame, ...rest] = customId.split(':');
    const targetName = rest.join(':');

    if (action === 'advance_day') {
      const res = await toolkit.callTool('update_progress', { game: btnGame, advanceDay: true }, ctx);
      if (res.error) return errorCard('Could Not Advance Day', res.error);
      const nextPlan = await toolkit.callTool('get_today_plan', { game: btnGame }, ctx);
      return cardReply(buildTodayCard(nextPlan));
    }
    if (action === 'persona') {
      const res = await toolkit.callTool('get_persona', { game: btnGame, name: targetName }, ctx);
      if (res.error) return errorCard('Persona Not Found', res.error);
      return cardReply(buildPersonaCard(res, customEmojis));
    }
    if (action === 'own') {
      const res = await toolkit.callTool('update_progress', { game: btnGame, addOwnedPersonas: [targetName] }, ctx);
      if (res.error) return errorCard('Save Failed', res.error);
      return cardReply({
        ephemeral: true,
        embeds: [{
          color: 0x43A047,
          title: `Registered ${targetName}`,
          description: `Saved to your **${GAME_LABELS[btnGame] || btnGame}** Compendium (${res.progress.counts.ownedPersonas} owned total).`,
          thumbnail: { url: personaImageUrl(targetName) },
          footer: { text: 'Persona Companion · Cloud Vault', icon_url: APP_ICON }
        }]
      });
    }
    if (action === 'recipes') {
      const res = await toolkit.callTool('fuse_personas', { game: btnGame, target: targetName, limit: 6 }, ctx);
      if (res.error) return errorCard('Fusion Lookup Failed', res.error);
      const theme = themeOf(btnGame);
      const lines = res.recipes.map((r, i) => `**${i + 1}.** ${r.ingredients.map(x => `**${x.name}**${x.owned ? ' `Owned`' : ''}`).join(' + ')} — \`¥${r.costYen.toLocaleString()}\``);
      return cardReply({
        embeds: [{
          color: theme.color,
          author: { name: `${GAME_LABELS[btnGame] || btnGame} · Fusion Calculator`, icon_url: APP_ICON },
          title: `Cheapest ${res.target} Recipes (${res.totalRecipes} total)`,
          thumbnail: { url: personaImageUrl(res.target) },
          description: lines.join('\n') || 'No fusion recipes available.',
          footer: { text: 'Sorted by cheapest Yen summoning cost', icon_url: APP_ICON }
        }]
      });
    }
    if (action === 'reveal_enemy') {
      const res = await toolkit.callTool('get_enemy_or_boss', { game: btnGame, name: targetName, revealSpoilers: true }, ctx);
      if (res.error) return errorCard('Not Found', res.error);
      return cardReply({ ...buildEnemyCard(res, btnGame, targetName, customEmojis), ephemeral: true });
    }
  }

  const cmd = interaction.data?.name;
  const game = opt(interaction, 'game') || 'p5r';
  const theme = themeOf(game);

  if (cmd === 'persona') {
    const name = opt(interaction, 'persona');
    const res = await toolkit.callTool('get_persona', { game, name }, ctx);
    if (res.error) return errorCard('Persona Not Found', res.error);
    return cardReply(buildPersonaCard(res, customEmojis));
  }

  if (cmd === 'today') {
    const date = opt(interaction, 'date');
    const res = await toolkit.callTool('get_today_plan', { game, date }, ctx);
    if (res.error) return errorCard('Today Planner', res.error);
    return cardReply(buildTodayCard(res));
  }

  if (cmd === 'done') {
    const date = opt(interaction, 'date');
    const res = await toolkit.callTool('update_progress', { game, ...(date ? { currentDay: date } : {}), advanceDay: true }, ctx);
    if (res.error) return errorCard('Update Failed', res.error);
    return cardReply({
      embeds: [{
        color: 0x43A047,
        author: { name: `${GAME_LABELS[game] || game} · Cloud Vault`, icon_url: APP_ICON },
        title: `Day Completed — Now on ${res.progress.currentDay}`,
        thumbnail: { url: theme.logo },
        fields: [
          { name: 'Days Logged', value: String(res.progress.counts.daysCompleted), inline: true },
          { name: 'Personas Owned', value: String(res.progress.counts.ownedPersonas), inline: true },
          { name: 'Links Started', value: String(res.progress.counts.linksStarted), inline: true }
        ],
        footer: { text: 'Synced across Discord, Gemini, ChatGPT & Web PWA', icon_url: APP_ICON }
      }]
    });
  }

  if (cmd === 'rank') {
    const arcana = opt(interaction, 'arcana');
    const rank = Number(opt(interaction, 'rank'));
    const res = await toolkit.callTool('update_progress', { game, setLinkRanks: { [arcana]: rank } }, ctx);
    if (res.error) return errorCard('Rank Update Failed', res.error);
    const saved = res.progress.socialLinkRanks[arcana] || rank;
    return cardReply({
      embeds: [{
        color: saved === 10 ? 0xFFD54F : theme.color,
        author: { name: `${GAME_LABELS[game] || game} · Social Link / Confidant`, icon_url: APP_ICON },
        title: `${arcana} ${saved === 10 ? 'MAXED' : 'Rank Up'}`,
        description: rankStars(saved),
        thumbnail: { url: theme.logo },
        footer: { text: 'Saved to your Persona Companion Cloud Vault', icon_url: APP_ICON }
      }]
    });
  }

  if (cmd === 'fuse') {
    const first = opt(interaction, 'persona');
    const second = opt(interaction, 'second');
    if (second) {
      const res = await toolkit.callTool('fuse_personas', { game, ingredients: [first, second] }, ctx);
      if (res.error || !res.result) return errorCard('No Fusion Result', res.error || res.note || 'These Personas cannot be fused.');
      const r = res.result;
      return cardReply({
        embeds: [{
          color: theme.color,
          author: { name: `${GAME_LABELS[game] || game} · Forward Fusion`, icon_url: APP_ICON },
          title: `${first} + ${second} → ${r.name}`,
          description: `**${r.arcana}** Arcana · **Lv. ${r.level}**${r.isSpecial ? ' · `Special Fusion`' : ''}`,
          thumbnail: { url: personaImageUrl(r.name) },
          fields: [{ name: 'Elemental Affinities', value: formatAffinities(r.affinities, customEmojis), inline: false }],
          footer: { text: 'Persona Companion · Fusion Calculator', icon_url: APP_ICON }
        }],
        components: [{
          type: 1,
          components: [{ type: 2, style: 1, label: `View ${r.name} Card`, custom_id: `persona:${game}:${r.name.slice(0, 60)}` }]
        }]
      });
    }
    const res = await toolkit.callTool('fuse_personas', { game, target: first, limit: 6 }, ctx);
    if (res.error) return errorCard('Fusion Lookup Failed', res.error);
    const list = res.recipes.map((r, i) => `**${i + 1}.** ${r.ingredients.map(x => `**${x.name}**${x.owned ? ' `Owned`' : ''}`).join(' + ')} — \`¥${r.costYen.toLocaleString()}\``);
    return cardReply({
      embeds: [{
        color: theme.color,
        author: { name: `${GAME_LABELS[game] || game} · Cheapest Recipes`, icon_url: APP_ICON },
        title: `${res.target} (${res.totalRecipes} recipes)`,
        thumbnail: { url: personaImageUrl(res.target) },
        description: list.join('\n') || 'No fusion recipes found.',
        footer: { text: 'Sorted by cheapest Yen summoning cost', icon_url: APP_ICON }
      }],
      components: [{
        type: 1,
        components: [{ type: 2, style: 1, label: `View ${res.target} Card`, custom_id: `persona:${game}:${res.target.slice(0, 60)}` }]
      }]
    });
  }

  if (cmd === 'skill') {
    const skillName = opt(interaction, 'skill');
    const [skills, personas] = await Promise.all([
      toolkit.dataLoader.getSkills(game),
      toolkit.dataLoader.getPersonas(game)
    ]);
    const q = String(skillName || '').trim().toLowerCase();
    const sk = skills.find(s => s.name.toLowerCase() === q) || skills.find(s => s.name.toLowerCase().includes(q));
    if (!sk) return errorCard('Skill Not Found', `Skill "${skillName}" not found in ${GAME_LABELS[game] || game}.`);
    const learners = [];
    const cards = [];
    for (const [pName, p] of Object.entries(personas)) {
      if (p.skills && Object.hasOwn(p.skills, sk.name)) {
        const lv = p.skills[sk.name];
        learners.push(`• **${pName}** \`${lv < 1 ? 'Innate' : `Lv.${Math.floor(lv)}`}\``);
      }
      if (p.item === sk.name) cards.push(`• **${pName}** (Electric Chair)`);
      if (p.itemr === sk.name) cards.push(`• **${pName}** (Fusion Alarm)`);
    }
    const elem = sk.element || sk.type || 'Skill';
    const fields = [
      { name: 'Effect', value: sk.effect || sk.description || 'No description.', inline: false },
      { name: 'Learned By', value: learners.length ? learners.slice(0, 8).join('\n') + (learners.length > 8 ? `\n_+${learners.length - 8} more_` : '') : 'None natively', inline: true }
    ];
    if (cards.length) fields.push({ name: 'Skill Card', value: cards.slice(0, 6).join('\n'), inline: true });
    return cardReply({
      embeds: [{
        color: theme.color,
        author: { name: `${GAME_LABELS[game] || game} · Skill Reference`, icon_url: APP_ICON },
        title: sk.name,
        description: `${elemTag(elem, customEmojis)}${sk.cost ? ` · Cost: \`${sk.cost}\`` : ''}`,
        thumbnail: { url: theme.logo },
        fields,
        footer: { text: 'Use /build to plan a fusion route for this skill', icon_url: APP_ICON }
      }]
    });
  }

  if (cmd === 'build') {
    const target = opt(interaction, 'target');
    const skillsRaw = String(opt(interaction, 'skills') || '');
    const skills = skillsRaw.split(',').map(s => s.trim()).filter(Boolean).slice(0, 4);
    const playerLevel = opt(interaction, 'level') ? Number(opt(interaction, 'level')) : undefined;
    const res = await toolkit.callTool('plan_skill_route', { game, target, skills, playerLevel, limit: 3 }, ctx);
    if (res.error) return errorCard('Build Plan Failed', res.error);
    const fields = [];
    if (res.naturalSkills?.length) {
      fields.push({ name: 'Learned Naturally', value: res.naturalSkills.map(s => `**${s.skill}** \`${s.atLevel}\``).join(', '), inline: false });
    }
    if (res.blocked?.length) {
      fields.push({ name: 'Blocked by Inheritance', value: res.blocked.join(', '), inline: false });
    }
    if (res.routes?.length) {
      fields.push({
        name: `Top Fusion Routes (${res.totalRoutes} total)`,
        value: res.routes.map((r, i) => `**${i + 1}.** ${r.route}\n└ \`¥${r.costYen.toLocaleString()}\` · ${r.missing.length ? `Missing: ${r.missing.join(', ')}` : '`Ready to fuse`'}`).join('\n\n').slice(0, 1020),
        inline: false
      });
    } else if (res.planned?.length) {
      fields.push({ name: 'Routes', value: 'No valid fusion route found for those skills.', inline: false });
    }
    return cardReply({
      embeds: [{
        color: theme.color,
        author: { name: `${GAME_LABELS[game] || game} · Skill Route Planner`, icon_url: APP_ICON },
        title: `${res.target} Skill Build`,
        description: `Wanted: **${skills.join(', ')}**${playerLevel ? ` · Lv. Cap \`${playerLevel}\`` : ''}`,
        thumbnail: { url: personaImageUrl(res.target) },
        fields,
        footer: { text: 'Ranked by your Vault owned Personas & cheapest Yen cost', icon_url: APP_ICON }
      }]
    });
  }

  if (cmd === 'weakness') {
    const name = opt(interaction, 'enemy');
    const res = await toolkit.callTool('get_enemy_or_boss', { game, name }, ctx);
    if (res.error) return errorCard('Enemy Not Found', res.error);
    return cardReply(buildEnemyCard(res, game, name, customEmojis));
  }

  if (cmd === 'class') {
    const query = opt(interaction, 'query');
    const date = /^\d{1,2}\/\d{1,2}$/.test(String(query || '').trim()) ? query.trim() : undefined;
    const res = await toolkit.callTool('get_classroom_answer', { game, date, query: date ? undefined : query, limit: 6 }, ctx);
    const fields = [
      ...(res.classroom || []).map(q => ({ name: `Classroom · ${q.Date}`, value: `**${q.Answer}**${q.Question ? `\n_${q.Question.slice(0, 120)}_` : ''}`, inline: false })),
      ...(res.crosswords || []).map(c => ({ name: `Crossword · ${c.date}`, value: `${c.clue} → **${c.answer}**`, inline: false }))
    ];
    if (!fields.length) return errorCard('No Answers Found', `No classroom or crossword answers matched "${query}".`);
    return cardReply({
      embeds: [{
        color: theme.color,
        author: { name: `${GAME_LABELS[game] || game} · Classroom & Crosswords`, icon_url: APP_ICON },
        title: `Answers for "${query}"`,
        thumbnail: { url: theme.logo },
        fields: fields.slice(0, 8),
        footer: { text: 'Persona Companion · Verified Answers', icon_url: APP_ICON }
      }]
    });
  }

  if (cmd === 'sync') {
    const code = opt(interaction, 'code');
    const rotate = Boolean(opt(interaction, 'rotate')) || String(code || '').trim().toLowerCase() === 'rotate';
    if (rotate) {
      const existing = await toolkit.vaultService.resolveVault({ platform: 'discord', platformUserId: userId });
      if (!existing) return errorCard('No Vault Linked', 'Run `/sync` first to create your Cloud Progress Vault.');
      const rotated = await toolkit.vaultService.rotateKey(existing.vaultId);
      return cardReply({
        ephemeral: true,
        embeds: [{
          color: 0x43A047,
          title: 'Sync Key Rotated',
          description: `Your old key is immediately revoked and your save data is untouched.\n\n**New Private Sync Key:**\n\`${rotated.syncKey}\``,
          footer: { text: 'Only visible to you · Paste in Gemini, ChatGPT, or Web PWA', icon_url: APP_ICON }
        }]
      });
    }
    if (code) {
      await toolkit.vaultService.linkPlatformToSyncKey('discord', userId, code);
      return cardReply({
        ephemeral: true,
        embeds: [{
          color: 0x43A047,
          title: 'Vault Linked',
          description: 'Your Discord account is now synced with your Persona Companion Vault across **Gemini, ChatGPT, Telegram, and the Web PWA**.',
          footer: { text: 'Only visible to you', icon_url: APP_ICON }
        }]
      });
    }
    const existing = await toolkit.vaultService.resolveVault({ platform: 'discord', platformUserId: userId });
    if (existing) {
      return cardReply({
        ephemeral: true,
        embeds: [{
          color: 0x2979FF,
          title: 'Vault Already Connected',
          description: 'Your Discord account is already linked to a Cloud Progress Vault.\n• Use `/sync rotate:true` to revoke & mint a new key if leaked.\n• Use `/sync code:<pc_...>` to switch to another Vault.',
          footer: { text: 'Only visible to you', icon_url: APP_ICON }
        }]
      });
    }
    const created = await toolkit.vaultService.createVault();
    await toolkit.vaultService.linkPlatformToSyncKey('discord', userId, created.syncKey);
    return cardReply({
      ephemeral: true,
      embeds: [{
        color: 0x43A047,
        title: 'Persona Companion Vault Created',
        description: `**Private Sync Key:**\n\`${created.syncKey}\`\n\nPaste this key into **Gemini Web**, **ChatGPT**, **Telegram** (\`/sync ${created.syncKey}\`), or **Web PWA → Settings → Cloud Sync Code** to share your day-by-day playthrough everywhere.`,
        footer: { text: 'Only visible to you · Never share in public chat', icon_url: APP_ICON }
      }]
    });
  }

  return cardReply({
    ephemeral: true,
    embeds: [{
      color: 0xC9A45C,
      title: 'Persona Companion Bot',
      description: `Supported games: \`${VALID_GAMES.join('`, `')}\`\n\nTry \`/persona\`, \`/today\`, \`/done\`, \`/rank\`, \`/fuse\`, \`/skill\`, \`/build\`, \`/weakness\`, \`/class\`, or \`/sync\`.`,
      thumbnail: { url: APP_ICON }
    }]
  });
}
