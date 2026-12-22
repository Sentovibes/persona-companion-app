/* No Spoilers Mode by in-game date. Mirrors SpoilerUtils.kt on Android.
   Loaded after app.js and before planner.js; uses S, SPOILER_BOSS_REGEX and DayPlanner at run time. */
const SPOILER_LINK_REGEX = /jester|hunger|councillor|faith|judgment|judgement|akechi|maruki|adachi|kasumi|sumire|nyx|pharos|ryoji/i;
let spoilerDates = {};

/* matched: the name patterns call it a spoiler. The date decides only when both dates are known. */
function isSpoilerNow(enabled, matched, spoilerDate, currentDate) {
    if (!enabled) return false;
    const today = DayPlanner.ordinal(currentDate);
    const at = DayPlanner.ordinal(spoilerDate);
    if (today === null || at === null) return matched;
    return at > today;
}

function spoilerWords(text) {
    return String(text).toLowerCase().replace(/['’]s\b/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/* Boss guides use longer titles than the enemy list, so match on words. A name the title spells out in full wins,
   the longest one first: "Goro Akechi (Confidant Duel)" is the Duel, not Goro Akechi. Otherwise the latest date. */
function guideSpoilerDate(title, bosses) {
    const all = new Set(spoilerWords(title));
    const parts = title.split('(')[0].split(/[&,/]/).map(spoilerWords).filter(p => p.length);
    const at = date => DayPlanner.ordinal(date) ?? 0;
    const matches = Object.entries(bosses || {}).map(([name, date]) => {
        const words = spoilerWords(name);
        if (words.every(w => all.has(w))) return { size: words.length, date };
        return parts.some(p => p.every(w => words.includes(w))) ? { size: 0, date } : null;
    }).filter(Boolean);
    matches.sort((a, b) => b.size - a.size || at(b.date) - at(a.date));
    return matches[0]?.date ?? null;
}

function spoilerDateOf(gameId, kind, name) {
    const dates = spoilerDates[gameId]?.[kind];
    return dates && Object.hasOwn(dates, name) ? dates[name] : null;
}

function hidesBoss(gameId, name) {
    return isSpoilerNow(S.settings.noSpoilersMode, SPOILER_BOSS_REGEX.test(name), spoilerDateOf(gameId, 'bosses', name), S.currentDays[gameId]);
}

function hidesBossGuide(gameId, title) {
    return isSpoilerNow(S.settings.noSpoilersMode, SPOILER_BOSS_REGEX.test(title), guideSpoilerDate(title, spoilerDates[gameId]?.bosses), S.currentDays[gameId]);
}

/* Only links the name patterns match are ever hidden. */
function hidesLink(gameId, arcana) {
    const matched = SPOILER_LINK_REGEX.test(arcana) || SPOILER_LINK_REGEX.test(getSlCharacterName(gameId, arcana) || '');
    return matched && isSpoilerNow(S.settings.noSpoilersMode, true, spoilerDateOf(gameId, 'links', arcana), S.currentDays[gameId]);
}

function revealBossGuide(title) {
    markRevealed(S.game, 'guide|' + title);
    buildGuidesScreen();
}

/* Spoilers the player taps to reveal stay revealed (saved on this device) until reset in Settings. */
const REVEALED_SPOILERS_KEY = 'revealed_spoilers';
const revealedSpoilers = new Set((() => {
    try {
        const saved = JSON.parse(localStorage.getItem(REVEALED_SPOILERS_KEY) || '[]');
        return Array.isArray(saved) ? saved : [];
    } catch { return []; }
})());

function isRevealed(gameId, key) {
    return revealedSpoilers.has(gameId + '|' + key);
}

function markRevealed(gameId, key) {
    revealedSpoilers.add(gameId + '|' + key);
    try { localStorage.setItem(REVEALED_SPOILERS_KEY, JSON.stringify([...revealedSpoilers])); } catch { /* storage full or blocked */ }
}

function clearRevealedSpoilers() {
    revealedSpoilers.clear();
    try { localStorage.removeItem(REVEALED_SPOILERS_KEY); } catch { /* ignore */ }
}

/* Shown under the No Spoilers toggle until a date is set for any game. */
function spoilerHint() {
    const dated = Object.values(S.currentDays).some(d => DayPlanner.ordinal(d) !== null);
    return S.settings.noSpoilersMode && !dated ? 'Set your in-game date on Today to reveal things as you reach them.' : '';
}

function refreshSpoilerHint() {
    const el = document.getElementById('spoilerHint');
    if (!el) return;
    el.textContent = spoilerHint();
    el.hidden = !el.textContent;
    A11y.announce(el.textContent);
}

async function loadSpoilerDates() {
    try {
        const response = await fetch('./data/guides/spoiler_dates.json');
        if (!response.ok) return;
        spoilerDates = await response.json();
    } catch (_) { return; }
    if (!S.settings.noSpoilersMode) return;
    if (S.screen === 'list' && S.listMode === 'enemies') buildListScreen();
    else if (S.screen === 'sociallinks') buildSocialLinksScreen();
    else if (S.screen === 'search') renderGlobalSearchResults();
    else if (S.screen === 'saved') buildSavedScreen();
    else if (S.screen === 'guides' && S.guideTab === 'day') repaintPlanner();
    else if (S.screen === 'guides' && (S.guideTab === 'boss' || S.guideTab === 'dungeon')) buildGuidesScreen();
}

document.addEventListener('DOMContentLoaded', loadSpoilerDates);

/* Party members who join later in the story, until your saved day reaches their join date. */
function hidesTeammate(gameId, member) {
    return isSpoilerNow(S.settings.noSpoilersMode, member.spoiler === true, member.joins, S.currentDays[gameId]);
}
