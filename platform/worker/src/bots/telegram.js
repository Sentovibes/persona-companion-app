import { GAME_LABELS, normalizeGameId } from '../../../core/src/constants.js';

function parseArgs(text) {
  const parts = String(text || '').trim().split(/\s+/);
  const cmd = (parts[0] || '').toLowerCase().replace(/^\/([^@\s]+)(?:@\S+)?$/, '$1');
  return { cmd, rest: parts.slice(1) };
}

async function sendTelegramMessage(env, chatId, text, replyMarkup = undefined) {
  if (!env?.TELEGRAM_BOT_TOKEN) return;
  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: String(text).slice(0, 4000),
      parse_mode: 'Markdown',
      ...(replyMarkup ? { reply_markup: replyMarkup } : {})
    })
  });
}

export async function handleTelegramWebhook(request, env, toolkit) {
  if (env?.TELEGRAM_WEBHOOK_SECRET) {
    const token = request.headers.get('X-Telegram-Bot-Api-Secret-Token');
    if (token !== env.TELEGRAM_WEBHOOK_SECRET) return new Response('Unauthorized', { status: 401 });
  }

  const update = await request.json().catch(() => ({}));
  const callback = update.callback_query;
  const message = update.message || callback?.message;
  const chatId = message?.chat?.id;
  const userId = callback?.from?.id || message?.from?.id || chatId;
  if (!chatId || !userId) {
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
  }

  const ctx = { platform: 'telegram', platformUserId: String(userId), autoCreateVault: true };
  let replyText = '';
  let replyMarkup;

  if (callback?.data?.startsWith('done:')) {
    const game = callback.data.split(':')[1] || 'p5r';
    const res = await toolkit.callTool('update_progress', { game, advanceDay: true }, ctx);
    replyText = res.error || `Marked day done! Now on *${res.progress.currentDay}* in ${GAME_LABELS[game] || game}.`;
  } else {
    const { cmd, rest } = parseArgs(message?.text || '');
    const maybeGame = normalizeGameId(rest[0]);
    const game = maybeGame || 'p5r';
    const args = maybeGame ? rest.slice(1) : rest;

    if (cmd === 'start' || cmd === 'help') {
      replyText = [
        '*Persona Companion Bot* — Day-by-Day Progress & Fusion',
        '`/today [game] [date]` — Daily briefing (class, links, deadlines)',
        '`/done [game] [date]` — Mark day done & advance date',
        '`/rank [game] <arcana> <rank>` — Save Confidant/Social Link rank',
        '`/fuse [game] <persona> [+ second]` — Forward or cheapest reverse recipes',
        '`/weakness [game] <enemy>` — Enemy affinities (spoiler-safe)',
        '`/class [game] <date_or_keyword>` — Classroom & crossword answers',
        '`/sync [pc_key]` — Get or link your Cross-Platform Vault Sync Key'
      ].join('\n');
    } else if (cmd === 'today') {
      const res = await toolkit.callTool('get_today_plan', { game, date: args[0] }, ctx);
      if (res.error) {
        replyText = res.error;
      } else {
        const lines = [`*${GAME_LABELS[game]} — ${res.date}${res.weekday ? ` (${res.weekday})` : ''}*`];
        if (res.guide?.title) lines.push(`• Guide: ${res.guide.title}`);
        if (res.classroomAnswers?.length) lines.push(`• Class: ${res.classroomAnswers.map(q => q.Answer).join(' / ')}`);
        if (res.crosswords?.length) lines.push(`• Crossword: ${res.crosswords.map(c => `${c.clue} -> ${c.answer}`).join('; ')}`);
        if (res.upcoming?.length) lines.push(`• Upcoming: ${res.upcoming.map(u => `${u.title} (${u.date})`).join(', ')}`);
        replyText = lines.join('\n');
        replyMarkup = { inline_keyboard: [[{ text: 'Mark Day Done & Next Day', callback_data: `done:${game}` }]] };
      }
    } else if (cmd === 'done') {
      const res = await toolkit.callTool('update_progress', { game, ...(args[0] ? { currentDay: args[0] } : {}), advanceDay: true }, ctx);
      replyText = res.error || `Saved! Advanced to *${res.progress.currentDay}* in ${GAME_LABELS[game]}.`;
    } else if (cmd === 'rank') {
      const rank = Number(args[args.length - 1]);
      const arcana = args.slice(0, -1).join(' ');
      const res = await toolkit.callTool('update_progress', { game, setLinkRanks: { [arcana]: rank } }, ctx);
      replyText = res.error || `Saved *${arcana}* Rank *${res.progress.socialLinkRanks[arcana] || rank}* in ${GAME_LABELS[game]}.`;
    } else if (cmd === 'fuse') {
      const joined = args.join(' ');
      if (joined.includes('+')) {
        const pair = joined.split('+').map(s => s.trim()).filter(Boolean);
        const res = await toolkit.callTool('fuse_personas', { game, ingredients: pair }, ctx);
        replyText = res.result ? `*${pair.join(' + ')} = ${res.result.name}* (${res.result.arcana} Lv.${res.result.level})` : (res.error || res.note || 'No fusion result.');
      } else {
        const res = await toolkit.callTool('fuse_personas', { game, target: joined, limit: 5 }, ctx);
        replyText = res.error || `*Cheapest ${res.target} recipes:*\n` + res.recipes.map(r => `• ${r.ingredients.map(i => i.name).join(' + ')} (¥${r.costYen})`).join('\n');
      }
    } else if (cmd === 'weakness') {
      const res = await toolkit.callTool('get_enemy_or_boss', { game, name: args.join(' ') }, ctx);
      if (res.error) replyText = res.error;
      else if (res.spoilerHidden) replyText = `Spoiler hidden: ${res.message}`;
      else {
        const e = res.enemy;
        const aff = e ? Object.entries(e.affinities).map(([k, v]) => `${k}: ${v}`).join(', ') : (res.bossGuide?.weaknesses || 'None');
        replyText = `*${e?.name || res.bossGuide?.name}* (Lv.${e?.level || res.bossGuide?.level})\n${aff}`;
      }
    } else if (cmd === 'class') {
      const q = args.join(' ');
      const isDate = /^\d{1,2}\/\d{1,2}$/.test(q);
      const res = await toolkit.callTool('get_classroom_answer', { game, date: isDate ? q : undefined, query: isDate ? undefined : q, limit: 5 }, ctx);
      const rows = [
        ...(res.classroom || []).map(x => `• ${x.Date}: *${x.Answer}*`),
        ...(res.crosswords || []).map(c => `• Crossword ${c.date}: *${c.answer}*`)
      ];
      replyText = rows.length ? rows.join('\n') : 'No matching answers found.';
    } else if (cmd === 'sync') {
      const code = rest[0];
      if (String(code || '').toLowerCase() === 'rotate') {
        const existing = await toolkit.vaultService.resolveVault({ platform: 'telegram', platformUserId: String(userId) });
        if (!existing) {
          replyText = 'No Vault linked yet. Send `/sync` first to create one.';
        } else {
          const rotated = await toolkit.vaultService.rotateKey(existing.vaultId);
          replyText = `Rotated your Sync Key! Your old key is immediately revoked.\nNew Sync Key:\n\`${rotated.syncKey}\``;
        }
      } else if (code) {
        await toolkit.vaultService.linkPlatformToSyncKey('telegram', String(userId), code);
        replyText = 'Linked your Telegram account to that Persona Companion Vault!';
      } else {
        const created = await toolkit.vaultService.createVault();
        await toolkit.vaultService.linkPlatformToSyncKey('telegram', String(userId), created.syncKey);
        replyText = `Your Persona Companion Sync Key:\n\`${created.syncKey}\`\nUse this key in Gemini, ChatGPT, Discord (/sync), or the Web PWA. Send \`/sync rotate\` anytime if leaked.`;
      }
    } else {
      replyText = 'Unknown command. Send /help to see Persona Companion commands.';
    }
  }

  await sendTelegramMessage(env, chatId, replyText, replyMarkup);
  return new Response(JSON.stringify({ ok: true, replyText }), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  });
}
