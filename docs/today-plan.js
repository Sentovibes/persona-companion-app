/* Customize Today: which sections show, who to aim for, and the ending to work towards.
   Mirrored in utils/TodayPlan.kt; tests/today-plan-cases.json keeps them in step. */

const TodayPlan = (() => {
    const SECTIONS = [
        ['guide', 'Guide text'], ['ending', 'Your ending'], ['upcoming', 'Coming up'], ['answers', 'Class, exam and quiz answers'],
        ['crosswords', 'Crosswords'], ['dungeon', 'Dungeon'], ['route', 'Suggested for this day'], ['forecast', 'Running out of time'],
        ['links', 'Who is free'], ['requests', 'Requests']
    ];
    const plain = v => typeof v === 'string' && v.trim() !== '' && v.length <= 160 && !/[<>"`]/.test(v);

    /* Saved settings and backups can hold anything, so only what makes sense is kept. */
    function clean(raw) {
        const list = v => [...new Set((Array.isArray(v) ? v : []).filter(plain))];
        const ids = SECTIONS.map(s => s[0]);
        return {
            hidden: list(raw?.hidden).filter(id => ids.includes(id)),
            goals: list(raw?.goals),
            romance: plain(raw?.romance) ? raw.romance : '',
            deadlinesOff: list(raw?.deadlinesOff),
            ending: plain(raw?.ending) ? raw.ending : ''
        };
    }

    /* How many settings differ from the defaults, for the button. */
    const count = p => [p.hidden.length, p.goals.length, p.romance, p.deadlinesOff.length, p.ending].filter(Boolean).length;
    const shows = (p, section) => !p.hidden.includes(section);
    /* A goal or the romance counts like a pinned link, even at rank 0. */
    const aims = (p, arcana) => p.goals.includes(arcana) || p.romance === arcana;

    const applies = (x, protagonist) => !x.protagonist || x.protagonist === protagonist;
    const targetKey = t => `${t.arcana}|${t.rank}|${t.protagonist || ''}`;

    const endings = (all, protagonist) => (all || []).filter(e => applies(e, protagonist));
    const chosenEnding = (all, p, protagonist) => p.ending ? endings(all, protagonist).find(e => e.id === p.ending) || null : null;
    const endingLinks = (ending, protagonist) => (ending?.links || []).filter(l => applies(l, protagonist));
    const endingName = (ending, noSpoilers) => noSpoilers && ending.safeName || ending.name;

    /* The game's own deadlines plus the ending's. When both name the same rank, the earlier date wins. */
    function rules(base, ending) {
        if (!base || !ending) return base;
        const targets = [...base.targets];
        (ending.links || []).forEach(l => {
            const mine = { ...l, why: 'Needed for your ending' };
            const at = targets.findIndex(t => t.arcana === l.arcana && t.rank === l.rank && (t.protagonist || '') === (l.protagonist || ''));
            if (at < 0) targets.push(mine);
            else if (DayPlanner.ordinal(l.by) < DayPlanner.ordinal(targets[at].by)) targets[at] = { ...targets[at], ...mine };
        });
        return { ...base, targets };
    }

    /* Time warnings without the deadlines that are switched off. The ending's own always stay. */
    function warnings(found, p, base, ending, protagonist) {
        const off = (base?.targets || []).filter(t => applies(t, protagonist) && p.deadlinesOff.includes(targetKey(t))
            && !endingLinks(ending, protagonist).some(l => l.arcana === t.arcana && l.rank === t.rank));
        return found.filter(f => !off.some(t => t.arcana === f.arcana && t.rank === f.goal && t.by === f.by));
    }

    /* An ending's steps from a date on, soonest first. */
    function endingSteps(ending, date) {
        const today = DayPlanner.ordinal(date), at = s => DayPlanner.ordinal(s.date);
        return today === null ? [] : (ending?.steps || []).filter(s => at(s) >= today).sort((a, b) => at(a) - at(b));
    }

    /* What an ending still asks of one link on a date: the words for it, and whether it is too late. */
    function endingNeed(link, rank, date) {
        if (rank >= link.rank) return { text: `Rank ${link.rank} reached`, late: false };
        const late = DayPlanner.ordinal(date) > DayPlanner.ordinal(link.by);
        return { text: late ? `Rank ${link.rank} was due by ${link.by}` : `Rank ${link.rank} by ${link.by}. You have rank ${rank}`, late };
    }

    /* With goals set, only those, the romance, the ending's links and pinned ones stay.
       Goals that are not in this game's list are left out, so an old setting can't empty the page. */
    function visible(names, p, isPinned, ending, protagonist) {
        if (!p.goals.some(g => names.includes(g))) return names;
        const needed = endingLinks(ending, protagonist).map(l => l.arcana);
        return names.filter(a => aims(p, a) || needed.includes(a) || isPinned(a));
    }

    /* Links whose data offers a romance: a "Romance" or "Lovers" route, not the word in dialogue. */
    const romanceArcana = links => links.filter(([, d]) => /\bRomance\b|"Rank [\d.]+ Lovers"|Lovers route/.test(JSON.stringify(d))).map(([arcana]) => arcana);
    /* Links you spend time with. The rest follow the story, so aiming for them would change nothing. */
    const plannable = links => links.filter(([, d]) => /daytime|evening/i.test(d.Details?.['Time of Day'] || ''));

    return { SECTIONS, clean, count, shows, aims, targetKey, endings, chosenEnding, endingLinks, endingName, rules, warnings, endingSteps, endingNeed, visible, romanceArcana, plannable };
})();

/* ── Saved settings ────────────────────────────────────────────────────────── */
const TODAY_PREFS_KEY = 'today_prefs';

/* Per game, and per protagonist in P3P. They are settings, so every playthrough of a game shares them. */
function allTodayPrefs() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(TODAY_PREFS_KEY)) || {}; } catch (_) { /* unreadable: use defaults */ }
    const known = PLANNER_GAMES.flatMap(g => g === 'p3p' ? ['p3p_male_today', 'p3p_femc_today'] : [`${g}_today`]);
    return Object.fromEntries(known.filter(k => saved[k] && typeof saved[k] === 'object').map(k => [k, TodayPlan.clean(saved[k])]));
}

function todayPrefs() { return allTodayPrefs()[getSlPrefKey(S.game, 'today')] || TodayPlan.clean(null); }

function saveTodayPrefs(prefs) {
    saveLocal(TODAY_PREFS_KEY, JSON.stringify({ ...allTodayPrefs(), [getSlPrefKey(S.game, 'today')]: TodayPlan.clean(prefs) }));
}

/* A game in the backup replaces that game's settings. */
function restoreTodayPrefs(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 0;
    const before = allTodayPrefs();
    saveLocal(TODAY_PREFS_KEY, JSON.stringify({ ...before, ...raw }));
    const after = allTodayPrefs();
    saveLocal(TODAY_PREFS_KEY, JSON.stringify(after));
    return Object.keys(raw).filter(k => k in after).length;
}

/* ── Today card ────────────────────────────────────────────────────────────── */
const planEnding = data => TodayPlan.chosenEnding(data?.endings, todayPrefs(), S.settings.p3pProtagonist);

/* Pinned, a goal, the romance, or needed for the ending. */
function wantedLinks(data) {
    const prefs = todayPrefs();
    const needed = TodayPlan.endingLinks(planEnding(data), S.settings.p3pProtagonist).map(l => l.arcana);
    return arcana => S.pinnedSl.has(getSlPrefKey(S.game, arcana)) || TodayPlan.aims(prefs, arcana) || needed.includes(arcana);
}

/* "Rank 3, romance", for a link row */
function linkStatus(arcana, rank, prefs) {
    const word = rank ? `Rank ${rank}` : S.pinnedSl.has(getSlPrefKey(S.game, arcana)) ? 'Pinned' : prefs.goals.includes(arcana) ? 'Goal' : 'Not started';
    return prefs.romance === arcana ? `${word}, romance` : word;
}

/* What the ending is, the ranks it needs and its next choices. No Spoilers Mode only says that one is coming. */
function renderEndingSection(data, day) {
    const ending = planEnding(data);
    if (!ending) return '';
    const hide = S.settings.noSpoilersMode;
    const today = DayPlanner.ordinal(day.date);
    const needs = TodayPlan.endingLinks(ending, S.settings.p3pProtagonist).map(l => {
        const need = TodayPlan.endingNeed(l, slRank(l.arcana), day.date);
        const { name, hidden } = routeLinkName(l.arcana);
        return `<li><div><strong>${escHtml(name)}</strong><span class="${need.late ? 'link-line warn' : ''}">${escHtml(need.text)}</span></div>
            ${hidden ? '' : `<button type="button" class="link-btn" data-plan="link" data-v="${escHtml(l.arcana)}" data-k="e-${escHtml(l.arcana)}" aria-label="Open ${escHtml(name)}">Open</button>`}</li>`;
    });
    const steps = TodayPlan.endingSteps(ending, day.date).slice(0, 3).map(s => {
        const left = DayPlanner.ordinal(s.date) - today;
        return `<li><div><strong>${escHtml(s.date)}</strong><span>${hide ? 'A choice for this ending. Save before this day.' : escHtml(s.text)}</span></div>
            <b class="${left <= 3 ? 'soon' : ''}">${daysLabel(left)}</b></li>`;
    });
    return plannerSection(`Your ending: ${escHtml(TodayPlan.endingName(ending, hide))}`, `${hide ? '' : `<p class="hint">${escHtml(ending.summary)}</p>`}
        <ul class="event-list">${needs.join('')}${steps.join('')}</ul>${steps.length ? '' : '<p class="hint">No choices left for this ending.</p>'}`);
}

/* ── Dialog ────────────────────────────────────────────────────────────────── */
let todayDraft = null;

function openTodayPrefs() {
    todayDraft = todayPrefs();
    let dialog = document.getElementById('todayPrefsDialog');
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'todayPrefsDialog';
        dialog.className = 'pt-dialog';
        dialog.setAttribute('aria-labelledby', 'todayPrefsTitle');
        dialog.addEventListener('change', onTodayPrefsChange);
        dialog.addEventListener('click', onTodayPrefsClick);
        dialog.addEventListener('close', () => {
            A11y.closeDialog(dialog);
            // Saving repaints the card, so the button that opened this is a new one
            document.querySelector('[data-plan="prefs"]')?.focus({ preventScroll: true });
        });
        document.body.appendChild(dialog);
    }
    paintTodayPrefs();
    A11y.openDialog(dialog);
    if (!dialog.open) dialog.showModal();
}

function paintTodayPrefs() {
    const p = todayDraft, data = S.plan.data, hide = S.settings.noSpoilersMode, protagonist = S.settings.p3pProtagonist;
    const word = S.series === 'p5' ? 'Confidant' : 'Social Link';
    const links = data.links.filter(([a]) => !routeLinkName(a).hidden);
    const name = arcana => routeLinkName(arcana).name;
    const option = (type, kind, value, on, label, note = '') => `<label class="pt-check"><input type="${type}" ${type === 'radio' ? `name="today-${kind}"` : ''} data-pref="${kind}" value="${escHtml(value)}" ${on ? 'checked' : ''}><span>${escHtml(label)}${note ? `<small>${escHtml(note)}</small>` : ''}</span></label>`;
    const group = (title, note, body) => `<fieldset class="pt-carry"><legend>${title}</legend>${note ? `<small>${note}</small>` : ''}${body}</fieldset>`;
    const romance = TodayPlan.romanceArcana(links);
    const targets = (data.rules?.targets || []).filter(t => (!t.protagonist || t.protagonist === protagonist) && links.some(([a]) => a === t.arcana));
    const endings = TodayPlan.endings(data.endings, protagonist);
    const dialog = document.getElementById('todayPrefsDialog');
    dialog.style.setProperty('--game', SERIES.find(s => s.id === S.series)?.color || '#2196F3');
    dialog.style.setProperty('--game-ink', S.series === 'p4' ? '#0D0D12' : '#FFFFFF');
    dialog.innerHTML = `<div class="pt-body">
        <h2 id="todayPrefsTitle" tabindex="-1">Customize Today</h2>
        ${endings.length ? group('Ending to aim for', 'Its choices show on Today, and its rank deadlines go into your Route.',
            option('radio', 'ending', '', !p.ending, 'None') + endings.map(e => option('radio', 'ending', e.id, p.ending === e.id, TodayPlan.endingName(e, hide), hide ? '' : e.summary)).join('')) : ''}
        ${group(`${word}s to aim for`, 'Tick some to see only those and pinned ones on Today. Route plans them first. Leave all empty to see everyone.',
            TodayPlan.plannable(links).map(([a]) => option('checkbox', 'goals', a, p.goals.includes(a), name(a))).join(''))}
        ${romance.length ? group('Romance', '', option('radio', 'romance', '', !p.romance, 'None') + romance.map(a => option('radio', 'romance', a, p.romance === a, name(a))).join('')) : ''}
        ${targets.length ? group('Deadline warnings', 'Untick any you do not follow.',
            targets.map(t => option('checkbox', 'deadlinesOff', TodayPlan.targetKey(t), !p.deadlinesOff.includes(TodayPlan.targetKey(t)), `${name(t.arcana)}: rank ${t.rank} by ${t.by}`, hide ? '' : t.why)).join('')) : ''}
        ${group('Show on Today', '', TodayPlan.SECTIONS.map(([id, label]) => option('checkbox', 'hidden', id, !p.hidden.includes(id), label)).join(''))}
        <div class="pt-foot pt-foot-stay">
            <button type="button" class="btn-quiet" data-prefs="reset">Reset</button>
            <button type="button" class="btn-quiet" data-prefs="cancel">Cancel</button>
            <button type="button" class="btn-primary" data-prefs="save">Save</button>
        </div>
    </div>`;
}

function onTodayPrefsChange(event) {
    const { value, checked, dataset: { pref } } = event.target;
    if (pref === 'ending' || pref === 'romance') { todayDraft[pref] = value; return; }
    // Goals are ticked to add them. Sections and deadlines are ticked while they are on.
    const add = pref === 'goals' ? checked : !checked;
    todayDraft[pref] = add ? [...todayDraft[pref], value] : todayDraft[pref].filter(v => v !== value);
}

function onTodayPrefsClick(event) {
    const dialog = document.getElementById('todayPrefsDialog');
    const action = event.target === dialog ? 'cancel' : event.target.closest('[data-prefs]')?.dataset.prefs;
    if (action === 'reset') {
        todayDraft = TodayPlan.clean(null);
        paintTodayPrefs();
        dialog.querySelector('[data-prefs="reset"]').focus();
    }
    if (action === 'cancel') dialog.close();
    if (action === 'save') {
        saveTodayPrefs(todayDraft);
        dialog.close();
        repaintPlanner();
    }
}
