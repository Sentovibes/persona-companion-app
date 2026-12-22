/* ══════════════════════════════════════════════════════════════════════════════
   DAILY FUSION PUZZLE. One puzzle a day per game, the same for everyone (tools/build-puzzles.mjs).
   Kept in step with DailyPuzzle.kt: tests/puzzle-fixtures.json checks both.
══════════════════════════════════════════════════════════════════════════════ */
const DailyPuzzle = (() => {
    const START = Date.UTC(2026, 0, 1);

    /** Days since January 1, 2026, by the player's own calendar. */
    const dayIndex = date => Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - START) / 864e5);
    const pick = (list, day) => list[((day % list.length) + list.length) % list.length];

    /** What is left of the hand after the fusions made so far. */
    const handAfter = (hand, moves) => moves.reduce((cards, [a, b, made]) => cards.filter(c => c !== a && c !== b).concat(made), hand);

    const stars = (tries, best) => tries <= best ? 3 : tries <= best + 2 ? 2 : 1;

    /** Solving any game's puzzle keeps the streak going. */
    function streakAfter(saved, day) {
        const { last = null, streak = 0, best = 0 } = saved || {};
        if (last === day) return { last, streak, best };
        const next = last === day - 1 ? streak + 1 : 1;
        return { last: day, streak: next, best: Math.max(best, next) };
    }

    /** The streak to show: one that was not kept up yesterday is over. */
    const liveStreak = (saved, day) => saved && saved.last >= day - 1 ? saved.streak : 0;

    const shareText = (day, title, tries, best) =>
        `Daily fusion puzzle ${day + 1}, ${title}\n${'★'.repeat(stars(tries, best))}${'☆'.repeat(3 - stars(tries, best))} Solved in ${tries} fusions (best possible: ${best})`;

    return { dayIndex, pick, handAfter, stars, streakAfter, liveStreak, shareText };
})();

const puzzleView = { game: null, day: 0, puzzle: null, index: null, picked: null, note: '', loading: 0, cache: {} };

const puzzleStore = {
    read() {
        const v = readJson('fusion_puzzle', {});
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    },
    /** Today's attempt at one game, or a fresh one. */
    game(game, day) {
        const g = this.read().games?.[game];
        return g && g.day === day && Array.isArray(g.moves) ? g : { day, tries: 0, moves: [], done: '' };
    },
    save(game, attempt, streak) {
        const all = this.read();
        saveLocal('fusion_puzzle', JSON.stringify({ ...all, ...(streak ? { streak } : {}), games: { ...all.games, [game]: attempt } }));
    }
};

/* The fusion engine works on the open game, so the puzzle's own data stands in for it during a call. */
function puzzleFuse(a, b, game = puzzleView.game, index = puzzleView.index) {
    const open = [S.game, S.fusion];
    [S.game, S.fusion] = [game, index];
    try { return fusePairWeb(a, b); } finally { [S.game, S.fusion] = open; }
}

async function loadPuzzleData(game) {
    if (puzzleView.cache[game]) return puzzleView.cache[game];
    const get = async url => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    };
    const path = game === 'p3r' ? P3R_PERSONAS.main : PERSONA_PATHS[game];
    const [puzzles, all, special, chart, gems] = await Promise.all([
        get(`./data/puzzles/${game}.json`), get(path), get(SPECIAL_PATHS[game]), get(FUSION_CHART_PATHS[game]),
        GEM_CHART_PATHS[game] ? get(GEM_CHART_PATHS[game]) : null
    ]);
    // Everyone gets the same puzzle, so your DLC and Episode Aigis settings don't change it
    const pool = {};
    Object.entries(all).forEach(([name, p]) => { if (!isDlcPersona(game, name, p) && !p.episodeAigis) pool[name] = { ...p, name }; });
    return puzzleView.cache[game] = { puzzles, index: indexFusionData(pool, special, chart, gems) };
}

function openPuzzle(game) {
    puzzleView.game = game || puzzleView.game || puzzleStore.read().lastGame || S.game || 'p5r';
    navigate('puzzle');
}

async function buildPuzzleScreen() {
    const v = puzzleView, box = document.getElementById('puzzleContent');
    if (!(v.game in PERSONA_PATHS)) v.game = 'p5r';
    const game = v.game, ticket = ++v.loading;
    Object.assign(v, { day: DailyPuzzle.dayIndex(new Date()), puzzle: null, picked: null, note: '' });
    saveLocal('fusion_puzzle', JSON.stringify({ ...puzzleStore.read(), lastGame: game }));
    renderPuzzle();
    try {
        const data = await loadPuzzleData(game);
        if (ticket !== v.loading) return;
        v.index = data.index;
        v.puzzle = DailyPuzzle.pick(data.puzzles, v.day);
        renderPuzzle();
    } catch (e) {
        if (ticket !== v.loading) return;
        box.innerHTML = `${puzzleGameBar()}<div class="empty-state">The puzzle could not load (${escHtml(e.message)}). Check your connection, then try again.
            <div style="margin-top:12px"><button type="button" class="btn-quiet" onclick="buildPuzzleScreen()">Try again</button></div></div>`;
    }
}

function puzzleGameBar() {
    const day = puzzleView.day;
    return `<div class="planner-months" role="group" aria-label="Game">${Object.keys(PERSONA_PATHS).map(id => {
        const done = puzzleStore.game(id, day).done === 'solved';
        return `<button type="button" class="month-btn" aria-pressed="${id === puzzleView.game}" onclick="openPuzzle('${id}')">${getGameMeta(id).short}${done ? ' <span aria-label="solved">✓</span>' : ''}</button>`;
    }).join('')}</div>`;
}

function puzzlePersona(name, tag = 'div', attrs = '') {
    const p = puzzleView.index.personaMap[name];
    return `<${tag} class="puzzle-card" ${attrs}>
        <img src="${getPersonaImageFilename(name)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <span class="puzzle-card-text"><strong>${escHtml(name)}</strong><span>${escHtml(fusionArcana(p))}, Lv ${fusionLevel(p)}</span></span>
    </${tag}>`;
}

function renderPuzzle() {
    const v = puzzleView, box = document.getElementById('puzzleContent'), meta = getGameMeta(v.game);
    box.style.setProperty('--game', meta.color);
    box.style.setProperty('--game-ink', meta.seriesId === 'p4' ? '#0D0D12' : '#FFFFFF');
    if (!v.puzzle) {
        box.innerHTML = `${puzzleGameBar()}<div class="planner-skeleton" role="status" aria-label="Loading puzzle"><i></i><i></i></div>`;
        return;
    }
    const { target, hand, steps } = v.puzzle, best = steps.length;
    const at = puzzleStore.game(v.game, v.day), cards = DailyPuzzle.handAfter(hand, at.moves);
    const streak = DailyPuzzle.liveStreak(puzzleStore.read().streak, v.day);
    const made = at.moves.length ? `<ol class="puzzle-moves">${at.moves.map(([a, b, r]) => `<li>${escHtml(a)} + ${escHtml(b)} = <strong>${escHtml(r)}</strong></li>`).join('')}</ol>` : '';
    let play;
    if (at.done === 'solved') {
        const n = DailyPuzzle.stars(at.tries, best);
        play = `<section class="today-card is-today"><div class="today-guide">
                <div class="puzzle-stars" role="img" aria-label="${n} of 3 stars">${'★'.repeat(n)}<span>${'★'.repeat(3 - n)}</span></div>
                <h3>Solved in ${at.tries} fusions</h3>
                <p>${at.tries === best ? 'That is the fewest possible.' : `It can be done in ${best}.`} A new puzzle comes at midnight.${streak > 1 ? ` You are on a ${streak} day streak.` : ''}</p></div>
            ${made}
            <div class="today-actions"><button type="button" class="btn-primary" onclick="sharePuzzle()">Share result</button>
            <button type="button" class="btn-quiet" onclick="switchGame('${v.game}');openFusionForPersona('${esc(target)}')">All recipes for ${escHtml(target)}</button></div></section>`;
    } else if (at.done === 'shown') {
        let cardsNow = hand;
        const answer = steps.map(([a, b]) => { const r = puzzleFuse(a, b); cardsNow = DailyPuzzle.handAfter(cardsNow, [[a, b, r]]); return `<li>${escHtml(a)} + ${escHtml(b)} = <strong>${escHtml(r)}</strong></li>`; }).join('');
        play = `<section class="today-card"><div class="today-guide"><h3>One way to do it in ${best}</h3></div><ol class="puzzle-moves">${answer}</ol>
            <p class="hint" style="margin-top:12px">A new puzzle comes at midnight. The other games have their own today.</p></section>`;
    } else {
        const stuck = cards.length < 2;
        play = `<section class="today-card"><div class="today-guide"><h3>Your Personas</h3>
                <p>Tap two to fuse them. Both are used up, and the result joins your hand.</p></div>
            <div class="puzzle-hand">${cards.map(c => puzzlePersona(c, 'button', `type="button" aria-pressed="${v.picked === c}" onclick="pickPuzzleCard('${esc(c)}')"`)).join('')}</div>
            <p class="hint puzzle-note" role="status">${escHtml(v.note || (stuck ? `${cards[0]} is all you have left. Undo and try another way.` : `Fusions used: ${at.tries}. Best possible: ${best}.`))}</p>
            ${made}
            <div class="today-actions"><button type="button" class="btn-quiet" ${at.moves.length ? '' : 'disabled'} onclick="undoPuzzle()">Undo</button>
            <button type="button" class="btn-quiet" ${at.moves.length ? '' : 'disabled'} onclick="undoPuzzle(true)">Start over</button>
            <button type="button" class="btn-quiet" onclick="showPuzzleAnswer()">Show the answer</button></div>
            <p class="hint" style="margin-top:8px">Undone fusions still count.</p></section>`;
    }
    box.innerHTML = `<div class="planner puzzle">${puzzleGameBar()}
        <section class="today-card puzzle-goal"><div class="today-guide"><h3>Fuse this Persona</h3></div>${puzzlePersona(target)}
        <p class="hint">Puzzle ${v.day + 1}. It takes at least ${best} fusions.${streak && at.done !== 'solved' ? ` Streak: ${streak} ${streak === 1 ? 'day' : 'days'}.` : ''}</p></section>
        ${play}</div>`;
}

function pickPuzzleCard(name) {
    const v = puzzleView;
    v.note = '';
    if (v.picked === null || v.picked === name) {
        v.picked = v.picked === name ? null : name;
        renderPuzzle();
        focusPuzzleCard(name);
        return;
    }
    const at = puzzleStore.game(v.game, v.day), cards = DailyPuzzle.handAfter(v.puzzle.hand, at.moves);
    const [a, b] = [v.picked, name], made = puzzleFuse(a, b);
    v.picked = null;
    if (!made || cards.includes(made)) {
        v.note = made ? `${a} and ${b} make ${made}, which you already have.` : `${a} and ${b} can't be fused.`;
        renderPuzzle();
        focusPuzzleCard(name);
        return;
    }
    const next = { ...at, tries: at.tries + 1, moves: [...at.moves, [a, b, made]] };
    if (made === v.puzzle.target) next.done = 'solved';
    else v.note = `${a} and ${b} made ${made}. Fusions used: ${next.tries}. Best possible: ${v.puzzle.steps.length}.`;
    puzzleStore.save(v.game, next, next.done && DailyPuzzle.streakAfter(puzzleStore.read().streak, v.day));
    renderPuzzle();
    if (next.done) document.querySelector('#puzzleContent .btn-primary')?.focus();
    else focusPuzzleCard(made);
}

function focusPuzzleCard(name) {
    [...document.querySelectorAll('#puzzleContent .puzzle-hand .puzzle-card')].find(b => b.querySelector('strong').textContent === name)?.focus({ preventScroll: true });
}

function undoPuzzle(all = false) {
    const v = puzzleView, at = puzzleStore.game(v.game, v.day);
    v.picked = null; v.note = '';
    puzzleStore.save(v.game, { ...at, moves: all ? [] : at.moves.slice(0, -1) });
    renderPuzzle();
}

function showPuzzleAnswer() {
    const v = puzzleView;
    if (!confirm('Show the answer? This ends today\'s puzzle for this game.')) return;
    puzzleStore.save(v.game, { ...puzzleStore.game(v.game, v.day), done: 'shown' });
    renderPuzzle();
}

function sharePuzzle() {
    const v = puzzleView, at = puzzleStore.game(v.game, v.day);
    const text = DailyPuzzle.shareText(v.day, getGameMeta(v.game).title, at.tries, v.puzzle.steps.length);
    const url = location.origin + location.pathname + '#puzzle';
    if (navigator.share) navigator.share({ text, url }).catch(() => {});
    else navigator.clipboard?.writeText(`${text}\n${url}`).then(() => alert('Result copied'));
}

/** The home screen's one line about today's puzzle. */
function puzzleHomeLine() {
    const day = DailyPuzzle.dayIndex(new Date()), saved = puzzleStore.read();
    const solved = Object.values(saved.games || {}).filter(g => g.day === day && g.done === 'solved').length;
    const streak = DailyPuzzle.liveStreak(saved.streak, day);
    return (solved ? `Solved today${solved > 1 ? ` in ${solved} games` : ''}` : 'Can you fuse it in the fewest steps?') + (streak > 1 ? `, ${streak} day streak` : '');
}
