/* Social stats: what you have and which links ask for more. Mirrors SocialStats.kt on Android; the data is data/guides/social_stats.json. */
const SocialStats = (() => {
    const guide = (data, game, femc) => data?.games?.[game === 'p3p' && femc ? 'p3p_femc' : game] || null;
    const levelOf = (saved, game, stat) => saved[`${game}_${stat}`] || 1;
    const tracked = (saved, game) => Playthroughs.STATS[game.slice(0, 2)].some(stat => levelOf(saved, game, stat) > 1);
    const needsOf = (g, link) => (g?.needs || []).filter(n => n.link === link);

    /* The first rank above this one that asks for a stat you don't have yet. A rank can ask for two. */
    function nextUnmet(g, link, rank, have) {
        const open = needsOf(g, link).filter(n => n.rank > rank && have(n.stat) < n.level);
        const first = Math.min(...open.map(n => n.rank));
        return open.filter(n => n.rank === first);
    }

    /* "Needs Charm 6, you have 3" or "Needs Guts 5 for rank 8, you have 4". Without saved stats only the need is shown. */
    function describe(needs, have, showHave) {
        if (!needs.length) return '';
        const at = needs[0].rank > 1 ? ` for rank ${needs[0].rank}` : '';
        const mine = showHave ? `, you have ${needs.map(n => have(n.stat)).join(' and ')}` : '';
        return `Needs ${needs.map(n => `${n.stat} ${n.level}`).join(' and ')}${at}${mine}`;
    }

    return { guide, levelOf, tracked, needsOf, nextUnmet, describe };
})();

async function loadSocialStats() {
    if (!S.statsData) {
        try {
            const r = await fetch('./data/guides/social_stats.json');
            if (r.ok) S.statsData = await r.json();
        } catch { /* offline and not saved yet: the page works without it */ }
    }
    return S.statsData;
}

const statGuide = () => SocialStats.guide(S.statsData, S.game, getSlPrefKey('p3p', '').startsWith('p3p_femc'));
const statLevel = stat => SocialStats.levelOf(S.socialStats, S.game, stat);
const statsTracked = () => SocialStats.tracked(S.socialStats, S.game);

/* On a link's row in the list: the nearest stat that will stop you. */
function statNeedLine(arcana, rank) {
    const text = SocialStats.describe(SocialStats.nextUnmet(statGuide(), arcana, rank, statLevel), statLevel, statsTracked());
    return text ? `<div class="row-sub social-stat-need">${escHtml(text)}</div>` : '';
}

/* On Today: only a stat that stops the very next rank. An unstarted link already shows its own conditions there. */
function blockedByStats(arcana, rank) {
    const needs = SocialStats.nextUnmet(statGuide(), arcana, rank, statLevel).filter(n => n.rank === rank + 1);
    const mine = statsTracked();
    if (!needs.length || (!mine && rank === 0)) return '';
    return `<span class="link-line${mine ? ' warn' : ''}">${escHtml(SocialStats.describe(needs, statLevel, mine))}</span>`;
}

/* At the top of the Links list. Opens to set each stat. */
function statSummaryRow() {
    const g = statGuide();
    if (!g || S.slQuery) return '';
    const open = !!S.statsOpen;
    const summary = statsTracked() ? g.stats.map(s => `${s.name} ${statLevel(s.name)}`).join(', ') : 'Set them to see which ranks you can reach';
    const row = s => {
        const level = statLevel(s.name), top = s.levels.length;
        const button = (by, label, icon) => `<button type="button" class="step-btn" data-stat-step="${escHtml(s.name)} ${by}" aria-label="${label} ${escHtml(s.name)}" ${by < 0 ? level === 1 ? 'disabled' : '' : level === top ? 'disabled' : ''} onclick="stepSocialStat('${esc(s.name)}', ${by})">${icon}</button>`;
        return `<div class="social-stat-row" role="group" aria-label="${escHtml(s.name)}">
            <span class="social-stat-name"><strong>${escHtml(s.name)} ${level}</strong><span>${escHtml(s.levels[level - 1])}${level === top ? ' (max)' : ''}</span></span>
            ${button(-1, 'Lower', ICONS.minus)}${button(1, 'Raise', ICONS.plus)}
        </div>`;
    };
    return `<section class="social-stat-panel">
        <button type="button" class="social-stat-head" aria-expanded="${open}" onclick="toggleStatPanel()">
            <span class="social-stat-name"><strong>Your stats</strong><span>${escHtml(summary)}</span></span><span class="social-stat-toggle">${open ? 'Close' : statsTracked() ? 'Change' : 'Set'}</span>
        </button>
        ${open ? g.stats.map(row).join('') : ''}
    </section>`;
}

/* On a link's page: every stat it asks for, and whether you have it. */
function statNeedsCard(arcana) {
    const needs = SocialStats.needsOf(statGuide(), arcana);
    if (!needs.length) return '';
    const mine = statsTracked(), names = Object.fromEntries(statGuide().stats.map(s => [s.name, s.levels]));
    return `<div class="section-card">
        <div class="section-title">Stats needed</div>
        ${needs.map(n => {
            const have = statLevel(n.stat), met = have >= n.level;
            return `<div class="info-row"><div class="info-label">${n.rank > 1 ? `Rank ${n.rank}` : 'To start'}</div><div class="info-val social-stat-val">${escHtml(`${n.stat} ${n.level} (${names[n.stat][n.level - 1]})`)}${mine ? `<span class="${met ? 'social-stat-met' : 'social-stat-need'}">${met ? 'You have it' : `You have ${have}`}</span>` : ''}</div></div>`;
        }).join('')}
        ${mine ? '' : `<p class="hint">Set your stats at the top of the ${S.series === 'p5' ? 'Confidants' : 'Social Links'} list to compare.</p>`}
    </div>`;
}

function refreshStatViews() {
    if (S.screen !== 'sociallinks' && S.screen !== 'sldetail') return;
    if (S.slData) renderSlList(SERIES.find(s => s.id === S.series)?.color || '#2196F3');
    buildSlDetailScreen();
}

function toggleStatPanel() {
    S.statsOpen = !S.statsOpen;
    refreshStatViews();
    document.querySelector('.social-stat-head')?.focus({ preventScroll: true });
}

function stepSocialStat(stat, by) {
    const top = Playthroughs.topLevel(S.game);
    setSocialStat(`${S.game}_${stat}`, Math.min(top, Math.max(1, statLevel(stat) + by)));
    refreshStatViews();
    const find = step => document.querySelector(`[data-stat-step="${stat} ${step}"]:not(:disabled)`);
    (find(by) || find(-by))?.focus({ preventScroll: true });
}
