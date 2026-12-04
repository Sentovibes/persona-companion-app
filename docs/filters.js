/* Persona and enemy list filters. Same options and rules as the Android app (utils/FilterUtils.kt).
   Loaded after app.js and shares the state object S. */

const LIST_FILTER_DEFAULTS = {
    personas: { minLevel: null, maxLevel: null, element: null, affinity: 'weak', skillElement: null, dlc: 'all', stat: null },
    enemies: { minLevel: null, maxLevel: null, element: null, affinity: 'weak' }
};
const AFFINITY_CHOICES = [['weak', 'Weak'], ['notweak', 'Not weak'], ['resist', 'Resists'], ['null', 'Nulls'], ['repel', 'Repels'], ['drain', 'Drains']];
const STAT_SORTS = [['strength', 'Strength', 0], ['magic', 'Magic', 1], ['endurance', 'Endurance', 2], ['agility', 'Agility', 3], ['luck', 'Luck', 4]];
const SKILL_ELEMENT_ORDER = ['Slash', 'Strike', 'Pierce', 'Phys', 'Gun', 'Fire', 'Ice', 'Elec', 'Wind', 'Psy', 'Nuclear',
    'Light', 'Bless', 'Dark', 'Curse', 'Almighty', 'Ailment', 'Recovery', 'Support', 'Passive'];

function listFilters(mode) {
    if (!S.listFilters) S.listFilters = { personas: { ...LIST_FILTER_DEFAULTS.personas }, enemies: { ...LIST_FILTER_DEFAULTS.enemies } };
    return S.listFilters[mode];
}
function resetListFilters() { S.listFilters = null; }

function activeFilterCount(mode) {
    const f = listFilters(mode);
    return [f.minLevel != null || f.maxLevel != null, f.element, f.skillElement, f.dlc && f.dlc !== 'all'].filter(Boolean).length;
}

/* Persona codes: w weak, s resist, n null, r repel, d drain */
function personaAffinity(code) {
    return { w: 'weak', W: 'weak', s: 'resist', S: 'resist', n: 'null', N: 'null', r: 'repel', R: 'repel', d: 'drain', D: 'drain' }[code] || '';
}
/* Enemy codes: r and s resist, p (or R) repel, a or d drain, _ null */
function enemyAffinity(code) {
    if (code === 'R') return 'repel';
    return { w: 'weak', s: 'resist', r: 'resist', n: 'null', _: 'null', p: 'repel', d: 'drain', a: 'drain' }[String(code || '').toLowerCase()] || '';
}
function affinityMatches(label, wanted) { return wanted === 'notweak' ? label !== 'weak' : label === wanted; }

function filterElements() { return ELEMENTS[S.series] || ELEMENTS.p5; }

function inLevelRange(level, f) {
    const n = Number(level) || 0;
    return (f.minLevel == null || n >= f.minLevel) && (f.maxLevel == null || n <= f.maxLevel);
}

/* Skill name -> element for the current game, once its skill list has loaded */
function skillElementMap() {
    const list = S.rawData[`skills_${S.game}`];
    if (!Array.isArray(list)) return null;
    return Object.fromEntries(list.map(sk => [sk.name, sk.element || sk.type || '']));
}

function personaPassesFilters(name, p, f = listFilters('personas')) {
    if (!inLevelRange(p.level ?? p.lvl, f)) return false;
    if (f.element) {
        const at = filterElements().indexOf(f.element);
        const resists = Array.isArray(p.resists) ? p.resists.join('') : String(p.resists || '');
        if (at >= 0 && !affinityMatches(personaAffinity(resists[at]), f.affinity)) return false;
    }
    if (f.skillElement) {
        const map = skillElementMap();
        if (map && !Object.keys(p.skills || {}).some(sk => map[sk] === f.skillElement)) return false;
    }
    if (f.dlc === 'only' && !isDlcPersona(S.game, name, p)) return false;
    if (f.dlc === 'hide' && isDlcPersona(S.game, name, p)) return false;
    return true;
}

function enemyPassesFilters(e, f = listFilters('enemies')) {
    if (!inLevelRange(e.level, f)) return false;
    if (f.element) {
        const at = filterElements().indexOf(f.element);
        if (at >= 0 && !affinityMatches(enemyAffinity(String(e.resists || '')[at]), f.affinity)) return false;
    }
    return true;
}

/* Highest first, for the stat sorts picked in the filter dialog */
function statSortValue(p, stat) {
    const at = (STAT_SORTS.find(s => s[0] === stat) || [])[2];
    return Array.isArray(p.stats) ? Number(p.stats[at]) || 0 : 0;
}

function filterButtonHtml(mode, color) {
    const n = activeFilterCount(mode);
    const on = n > 0;
    return `<button class="sort-chip ${on ? 'active' : ''}" style="flex:0 0 auto;${on ? `color:${color};background:${color}22` : ''}"
        onclick="openListFilters()" aria-haspopup="dialog">${on ? `Filters (${n})` : 'Filters'}</button>`;
}

/* ── Dialog ────────────────────────────────────────────────────────────────── */
let filterDraft = null;

function openListFilters() {
    const mode = S.listMode === 'enemies' ? 'enemies' : 'personas';
    filterDraft = { mode, ...listFilters(mode) };
    let dialog = document.getElementById('listFilterDialog');
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'listFilterDialog';
        dialog.className = 'pt-dialog';
        dialog.setAttribute('aria-labelledby', 'listFilterTitle');
        dialog.addEventListener('click', onListFilterClick);
        dialog.addEventListener('input', onListFilterInput);
        dialog.addEventListener('close', () => A11y.closeDialog(dialog));
        document.body.appendChild(dialog);
    }
    renderListFilterDialog();
    if (!dialog.open) dialog.showModal();
    A11y.openDialog(dialog);
    if (mode === 'personas' && !S.rawData[`skills_${S.game}`] && SKILL_PATHS[S.game]) {
        fetch(SKILL_PATHS[S.game]).then(r => r.ok ? r.json() : null).then(raw => {
            if (!raw) return;
            S.rawData[`skills_${S.game}`] = normalizeListData(raw, 'skills');
            if (dialog.open && filterDraft?.mode === 'personas') renderListFilterDialog();
        }).catch(() => {});
    }
}

function filterChoiceRow(field, choices, value) {
    return `<div class="pt-actions" role="group">${choices.map(([v, label]) => {
        const on = v === value;
        return `<button type="button" class="sort-chip ${on ? 'active' : ''}" aria-pressed="${on}" data-filter="${field}" data-value="${v === null ? '' : escHtml(String(v))}"
            style="${on ? 'color:var(--brass);background:var(--brass-dim)' : ''}">${escHtml(label)}</button>`;
    }).join('')}</div>`;
}

function draftCount() {
    const { mode, ...f } = filterDraft;
    const data = S.rawData[`${mode}_${S.game}`] || {};
    const entries = Array.isArray(data) ? data.map(e => [e.name, e]) : Object.entries(data);
    if (mode === 'enemies') {
        return entries.filter(([, e]) => {
            if (S.game === 'p3r' && !S.settings.showEpisodeAigis && e.episodeAigis) return false;
            const inTab = S.enemyTab === 'enemies' ? !e.isMiniBoss && !e.isBoss : S.enemyTab === 'mini_bosses' ? e.isMiniBoss : e.isBoss;
            return inTab && enemyPassesFilters(e, f);
        }).length;
    }
    return entries.filter(([name, p]) => {
        if (!S.settings.showDlc && isDlcPersona(S.game, name, p)) return false;
        if (!S.settings.showEpisodeAigis && p.episodeAigis) return false;
        return personaPassesFilters(name, p, f);
    }).length;
}

function renderListFilterDialog() {
    const dialog = document.getElementById('listFilterDialog');
    const f = filterDraft, personas = f.mode === 'personas';
    const elements = filterElements();
    const map = personas ? skillElementMap() : null;
    const skillTypes = map ? SKILL_ELEMENT_ORDER.filter(t => Object.values(map).includes(t)) : [];
    const count = draftCount();
    const noun = personas ? (count === 1 ? 'Persona' : 'Personas') : (count === 1 ? 'enemy' : 'enemies');
    dialog.innerHTML = `<div class="pt-body">
        <h2 id="listFilterTitle" tabindex="-1">Filters</h2>
        ${personas ? `<div><label>Sort by stat</label>${filterChoiceRow('stat', [[null, 'Off'], ...STAT_SORTS.map(s => [s[0], s[1]])], f.stat)}</div>` : ''}
        <div><label>Level</label>
            <div class="pt-actions">
                <input type="text" inputmode="numeric" maxlength="2" aria-label="From level" placeholder="From" data-level="minLevel" value="${f.minLevel ?? ''}" style="width:96px;min-height:44px;padding:8px 12px;border:1px solid var(--hairline-strong);border-radius:6px;background:var(--velvet-0);color:var(--text);font:inherit">
                <input type="text" inputmode="numeric" maxlength="2" aria-label="To level" placeholder="To" data-level="maxLevel" value="${f.maxLevel ?? ''}" style="width:96px;min-height:44px;padding:8px 12px;border:1px solid var(--hairline-strong);border-radius:6px;background:var(--velvet-0);color:var(--text);font:inherit">
            </div>
        </div>
        <div><label>Affinity</label>
            ${filterChoiceRow('element', [[null, 'Any'], ...elements.map(e => [e, e])], f.element)}
            ${f.element ? filterChoiceRow('affinity', AFFINITY_CHOICES, f.affinity) : ''}
        </div>
        ${personas ? `<div><label>Learns a skill of type</label>${skillTypes.length ? filterChoiceRow('skillElement', [[null, 'Any'], ...skillTypes.map(t => [t, t])], f.skillElement) : '<p>Loading skills...</p>'}</div>
        <div><label>DLC</label>${filterChoiceRow('dlc', [['all', 'All'], ['only', 'DLC only'], ['hide', 'Hide DLC']], f.dlc)}</div>` : ''}
        <div class="pt-foot">
            <button type="button" class="btn-quiet" data-filter-action="reset">Reset</button>
            <button type="button" class="btn-quiet" data-filter-action="cancel">Cancel</button>
            <button type="button" class="btn-primary" data-filter-action="apply">Show ${count} ${noun}</button>
        </div>
    </div>`;
}

function onListFilterClick(e) {
    const dialog = document.getElementById('listFilterDialog');
    if (e.target === dialog) { dialog.close(); return; }
    const chip = e.target.closest('[data-filter]');
    if (chip) {
        const v = chip.dataset.value;
        filterDraft[chip.dataset.filter] = v === '' ? null : v;
        const focus = `[data-filter="${chip.dataset.filter}"][data-value="${CSS.escape(v)}"]`;
        renderListFilterDialog();
        dialog.querySelector(focus)?.focus();
        return;
    }
    const action = e.target.closest('[data-filter-action]')?.dataset.filterAction;
    if (action === 'cancel') dialog.close();
    if (action === 'reset') {
        filterDraft = { mode: filterDraft.mode, ...LIST_FILTER_DEFAULTS[filterDraft.mode] };
        renderListFilterDialog();
    }
    if (action === 'apply') {
        const { mode, ...f } = filterDraft;
        listFilters(mode);
        S.listFilters[mode] = f;
        dialog.close();
        buildListScreen();
    }
}

function onListFilterInput(e) {
    const field = e.target.dataset?.level;
    if (!field) return;
    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
    e.target.value = digits;
    filterDraft[field] = digits === '' ? null : Number(digits);
    const btn = document.querySelector('#listFilterDialog [data-filter-action="apply"]');
    if (btn) {
        const count = draftCount(), personas = filterDraft.mode === 'personas';
        btn.textContent = `Show ${count} ${personas ? (count === 1 ? 'Persona' : 'Personas') : (count === 1 ? 'enemy' : 'enemies')}`;
    }
}
