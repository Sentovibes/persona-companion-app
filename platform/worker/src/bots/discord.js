import { GAME_LABELS, VALID_GAMES } from '../../../core/src/constants.js';
import { resolveQueryAlias } from '../../../core/src/tools.js';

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

function reply(content, { ephemeral = false, components = undefined } = {}) {
  return new Response(JSON.stringify({
    type: 4,
    data: {
      content: String(content).slice(0, 1950),
      ...(ephemeral ? { flags: 64 } : {}),
      ...(components ? { components } : {})
    }
  }), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

function autocompleteReply(choices) {
  return new Response(JSON.stringify({
    type: 8,
    data: { choices: choices.slice(0, 25).map(v => ({ name: String(v).slice(0, 100), value: String(v).slice(0, 100) })) }
  }), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

function formatToday(res) {
  if (res.error) return res.error;
  const lines = [`**${GAME_LABELS[res.game] || res.game} — ${res.date}${res.weekday ? ` (${res.weekday})` : ''}** ${res.completed ? '✅' : ''}`];
  if (res.guide?.title) lines.push(`• **Guide:** ${res.guide.title}${res.guide.summary ? ` — ${res.guide.summary}` : ''}`);
  if (res.classroomAnswers?.length) {
    lines.push('• **Class:** ' + res.classroomAnswers.map(q => `${q.Answer}`).join(' / '));
  }
  if (res.crosswords?.length) {
    lines.push('• **Crossword:** ' + res.crosswords.map(c => `${c.clue} → **${c.answer}**`).join('; '));
  }
  if (res.upcoming?.length) {
    lines.push('• **Upcoming:** ' + res.upcoming.map(u => `${u.title} (${u.date}, in ${u.daysAway}d)`).join(' | '));
  }
  if (res.deadlineWarnings?.length) {
    lines.push('• **⚠️ Link Warnings:** ' + res.deadlineWarnings.map(w => `${w.arcana} R${w.currentRank}/${w.targetRank} by ${w.deadline}`).join(', '));
  }
  return lines.join('\n');
}

async function handleAutocomplete(interaction, toolkit, ctx) {
  const focused = focusedOption(interaction);
  if (!focused) return autocompleteReply([]);
  const game = opt(interaction, 'game') || 'p5r';
  const rawVal = String(focused.value || '').trim();
  const q = String(resolveQueryAlias(rawVal) || rawVal).toLowerCase();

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

  // Native Discord Autocomplete (type: 4)
  if (interaction.type === 4) {
    return handleAutocomplete(interaction, toolkit, ctx);
  }

  // Button click: advance day
  if (interaction.type === 3 && String(interaction.data?.custom_id || '').startsWith('advance_day:')) {
    const game = interaction.data.custom_id.split(':')[1];
    const res = await toolkit.callTool('update_progress', { game, advanceDay: true }, ctx);
    return reply(res.error || `Marked day done! Now on **${res.progress.currentDay}** in ${GAME_LABELS[game] || game}.`);
  }

  const cmd = interaction.data?.name;
  const game = opt(interaction, 'game') || 'p5r';

  if (cmd === 'today') {
    const date = opt(interaction, 'date');
    const res = await toolkit.callTool('get_today_plan', { game, date }, ctx);
    const components = res.error ? undefined : [{
      type: 1,
      components: [{ type: 2, style: 3, label: 'Mark Day Done & Next Day', custom_id: `advance_day:${game}` }]
    }];
    return reply(formatToday(res), { components });
  }

  if (cmd === 'done') {
    const date = opt(interaction, 'date');
    const res = await toolkit.callTool('update_progress', { game, ...(date ? { currentDay: date } : {}), advanceDay: true }, ctx);
    return reply(res.error || `Saved! Advanced to **${res.progress.currentDay}** (${res.progress.counts.daysCompleted} days completed).`);
  }

  if (cmd === 'rank') {
    const arcana = opt(interaction, 'arcana');
    const rank = Number(opt(interaction, 'rank'));
    const res = await toolkit.callTool('update_progress', { game, setLinkRanks: { [arcana]: rank } }, ctx);
    return reply(res.error || `Updated **${arcana}** to **Rank ${res.progress.socialLinkRanks[arcana] || rank}** in ${GAME_LABELS[game] || game}.`);
  }

  if (cmd === 'fuse') {
    const first = opt(interaction, 'persona');
    const second = opt(interaction, 'second');
    if (second) {
      const res = await toolkit.callTool('fuse_personas', { game, ingredients: [first, second] }, ctx);
      if (res.error || !res.result) return reply(res.error || res.note || 'No fusion result.');
      return reply(`**${first} + ${second} = ${res.result.name}** (${res.result.arcana} Lv.${res.result.level})`);
    }
    const res = await toolkit.callTool('fuse_personas', { game, target: first, limit: 5 }, ctx);
    if (res.error) return reply(res.error);
    const list = res.recipes.map(r => `• ${r.ingredients.map(i => `${i.name}${i.owned ? ' ✓' : ''}`).join(' + ')} (¥${r.costYen.toLocaleString()})`);
    return reply(`**Cheapest ${res.target} recipes (${res.totalRecipes} total):**\n${list.join('\n') || 'None'}`);
  }

  if (cmd === 'skill') {
    const skillName = opt(interaction, 'skill');
    const [skills, personas] = await Promise.all([
      toolkit.dataLoader.getSkills(game),
      toolkit.dataLoader.getPersonas(game)
    ]);
    const q = String(skillName || '').trim().toLowerCase();
    const sk = skills.find(s => s.name.toLowerCase() === q) || skills.find(s => s.name.toLowerCase().includes(q));
    if (!sk) return reply(`Skill "${skillName}" not found in ${GAME_LABELS[game] || game}.`);
    const learners = [];
    const cards = [];
    for (const [pName, p] of Object.entries(personas)) {
      if (p.skills && Object.hasOwn(p.skills, sk.name)) {
        const lv = p.skills[sk.name];
        learners.push(`${pName} (${lv < 1 ? 'Innate' : `Lv.${Math.floor(lv)}`})`);
      }
      if (p.item === sk.name) cards.push(`${pName} (Electric Chair)`);
      if (p.itemr === sk.name) cards.push(`${pName} (Fusion Alarm)`);
    }
    const lines = [
      `**${sk.name}** (${sk.element || sk.type || 'Skill'}${sk.cost ? ` · ${sk.cost}` : ''})`,
      sk.effect || sk.description || '',
      learners.length ? `• **Learned by:** ${learners.slice(0, 8).join(', ')}${learners.length > 8 ? ` (+${learners.length - 8} more)` : ''}` : '• **Learned by:** None natively',
      cards.length ? `• **Skill Card:** ${cards.slice(0, 5).join(', ')}` : null
    ].filter(Boolean);
    return reply(lines.join('\n'));
  }

  if (cmd === 'build') {
    const target = opt(interaction, 'target');
    const skillsRaw = String(opt(interaction, 'skills') || '');
    const skills = skillsRaw.split(',').map(s => s.trim()).filter(Boolean).slice(0, 4);
    const playerLevel = opt(interaction, 'level') ? Number(opt(interaction, 'level')) : undefined;
    const res = await toolkit.callTool('plan_skill_route', { game, target, skills, playerLevel, limit: 3 }, ctx);
    if (res.error) return reply(res.error);
    const lines = [`**${res.target} Skill Build (${GAME_LABELS[game] || game})**`];
    if (res.naturalSkills?.length) lines.push(`• **Innate/Natural:** ${res.naturalSkills.map(s => `${s.skill} (${s.atLevel})`).join(', ')}`);
    if (res.blocked?.length) lines.push(`• **🚫 Blocked by inheritance:** ${res.blocked.join(', ')}`);
    if (res.routes?.length) {
      lines.push(`• **Top Routes (${res.totalRoutes} total):**`);
      for (const r of res.routes) {
        lines.push(`  • ${r.route} (¥${r.costYen.toLocaleString()}${r.missing.length ? `, missing: ${r.missing.join(', ')}` : ', ready ✓'})`);
      }
    } else if (res.planned?.length) {
      lines.push('• No valid fusion route found for those skills.');
    }
    return reply(lines.join('\n'));
  }

  if (cmd === 'weakness') {
    const name = opt(interaction, 'enemy');
    const res = await toolkit.callTool('get_enemy_or_boss', { game, name }, ctx);
    if (res.error) return reply(res.error);
    if (res.spoilerHidden) return reply(`🔒 ${res.message}`);
    const e = res.enemy;
    const aff = e ? Object.entries(e.affinities).map(([k, v]) => `${k}: **${v}**`).join(', ') : (res.bossGuide?.weaknesses || 'None');
    return reply(`**${e?.name || res.bossGuide?.name}** (Lv.${e?.level || res.bossGuide?.level})\nAffinities: ${aff || 'Neutral'}`);
  }

  if (cmd === 'class') {
    const query = opt(interaction, 'query');
    const date = /^\d{1,2}\/\d{1,2}$/.test(String(query || '').trim()) ? query.trim() : undefined;
    const res = await toolkit.callTool('get_classroom_answer', { game, date, query: date ? undefined : query, limit: 5 }, ctx);
    const items = [
      ...(res.classroom || []).map(q => `• **${q.Date}**: ${q.Answer}`),
      ...(res.crosswords || []).map(c => `• **Crossword ${c.date}** (${c.clue}): **${c.answer}**`)
    ];
    return reply(items.length ? items.join('\n') : 'No matching classroom or crossword answers found.');
  }

  if (cmd === 'sync') {
    const code = opt(interaction, 'code');
    const rotate = Boolean(opt(interaction, 'rotate')) || String(code || '').trim().toLowerCase() === 'rotate';
    if (rotate) {
      const existing = await toolkit.vaultService.resolveVault({ platform: 'discord', platformUserId: userId });
      if (!existing) return reply('No Vault linked to your Discord account yet. Run `/sync` first to create one.', { ephemeral: true });
      const rotated = await toolkit.vaultService.rotateKey(existing.vaultId);
      return reply(`Rotated your Sync Key! Your old key is immediately revoked and your progress is untouched.\n**New Private Sync Key:** \`${rotated.syncKey}\``, { ephemeral: true });
    }
    if (code) {
      await toolkit.vaultService.linkPlatformToSyncKey('discord', userId, code);
      return reply('Linked your Discord account to that Persona Companion Vault! Your progress now syncs across Discord, Telegram, AI, and the Web PWA.', { ephemeral: true });
    }
    const existing = await toolkit.vaultService.resolveVault({ platform: 'discord', platformUserId: userId });
    if (existing) {
      return reply('Your Discord account is already linked to a Vault. Use `/sync rotate:true` to revoke & mint a new key if leaked, or `/sync code:<key>` to switch vaults.', { ephemeral: true });
    }
    const created = await toolkit.vaultService.createVault();
    await toolkit.vaultService.linkPlatformToSyncKey('discord', userId, created.syncKey);
    return reply(`Created your Persona Companion Vault!\n**Private Sync Key:** \`${created.syncKey}\`\nPaste this key into Gemini, ChatGPT, Telegram (\`/sync ${created.syncKey}\`), or the Web PWA Cloud Sync dialog.`, { ephemeral: true });
  }

  return reply(`Supported games: ${VALID_GAMES.join(', ')}. Try \`/today\`, \`/done\`, \`/rank\`, \`/fuse\`, \`/skill\`, \`/build\`, \`/weakness\`, \`/class\`, or \`/sync\`.`, { ephemeral: true });
}
