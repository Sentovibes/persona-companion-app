/* ── Persona Build Planner ─────────────────────────────────────────────────────
   Plans all eight skill slots of one Persona: where each skill comes from (learned,
   inherited by fusion, or a skill card) and a suggested set for a role.
   Mirrors BuildPlanner.kt; tests/build-planner-fixtures.json checks both. */
const PersonaBuild = (() => {
    const SLOTS = 8;
    const MAX_ROUTED = 4; // the Skill Planner routes up to four inherited skills at once
    const ATTACK = new Set(['Slash', 'Strike', 'Pierce', 'Phys', 'Gun', 'Fire', 'Ice', 'Elec', 'Wind',
        'Light', 'Dark', 'Bless', 'Curse', 'Psy', 'Nuclear', 'Nuke']);
    const ROLES = ['damage', 'healer', 'support', 'balanced'];
    const ROLE_LABELS = { damage: 'Damage', healer: 'Healer', support: 'Support', balanced: 'Balanced' };
    /* How many skills of each kind a role wants, in fill order. */
    const QUOTAS = {
        damage:   [['main', 2], ['boost', 2], ['charge', 1], ['other', 1], ['passive', 2]],
        healer:   [['heal', 3], ['buff', 2], ['main', 1], ['passive', 2]],
        support:  [['buff', 3], ['debuff', 2], ['heal', 1], ['main', 1], ['passive', 1]],
        balanced: [['main', 2], ['heal', 2], ['buff', 1], ['debuff', 1], ['boost', 1], ['passive', 1]]
    };
    const BUFF = /kaja$|^Heat Riser$|^Thermopylae$|^Rebellion$|^Revolution$|^Concentrate$|^Charge$|^Tetrakarn$|^Makarakarn$/i;
    const DEBUFF = /nda$|^Debilitate$/i;
    const CHARGE = /^(Concentrate|Charge|Mind Charge|Power Charge)$/i;
    const BASIC = /^(Attack|Guard)$/i;
    const INSTAKILL = /insta-?kill|instant(ly)? kill/i;

    const elementOf = (skills, name) => skills[name]?.element || '';
    const rankOf = (skills, name) => Number(skills[name]?.rank) || 0;
    /* Case-insensitive, then exact: BuildPlanner.kt sorts the same way. */
    const byName = (a, b) => {
        const x = a.toLowerCase(), y = b.toLowerCase();
        return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0;
    };
    const sameElement = (a, b) => a.replace('Nuclear', 'Nuke') === b.replace('Nuclear', 'Nuke');

    /* Where one skill would come from for this Persona.
       natural: it learns it (at = level, later when above your level), inherit, card or blocked. */
    function sourceOf(gameId, persona, skill, skills, cards, level) {
        const at = persona.skills?.[skill];
        const card = cards[skill] || null;
        const element = elementOf(skills, skill);
        if (at !== undefined) {
            const learnAt = at < 1 ? Number(persona.level ?? persona.lvl ?? 1) : Number(at);
            const later = learnAt >= SPECIAL_SKILL_LEVEL || (level > 0 && learnAt > level);
            return { skill, source: later ? 'later' : 'natural', learnAt, card, element };
        }
        if (skills[skill] && canInheritSkill(gameId, persona.inherits, skills[skill])) {
            return { skill, source: 'inherit', learnAt: null, card, element };
        }
        if (card) return { skill, source: 'card', learnAt: null, card, element };
        return { skill, source: 'blocked', learnAt: null, card: null, element };
    }

    /* Each chosen skill's source, plus what else to know about the build. */
    function report(gameId, persona, chosen, skills, cards, level) {
        const slots = chosen.slice(0, SLOTS).map(s => sourceOf(gameId, persona, s, skills, cards, level));
        const inherited = slots.filter(s => s.source === 'inherit').map(s => s.skill);
        const picked = new Set(chosen);
        const extraNatural = Object.keys(persona.skills || {}).filter(s => !picked.has(s));
        const warnings = [];
        if (chosen.length > SLOTS) warnings.push(`Only ${SLOTS} skills fit. The last ${chosen.length - SLOTS} are left out.`);
        const blocked = slots.filter(s => s.source === 'blocked').map(s => s.skill);
        if (blocked.length) warnings.push(`It can't learn ${blocked.join(', ')}: not natural, not inheritable and no skill card.`);
        if (inherited.length > MAX_ROUTED) warnings.push(`${inherited.length} inherited skills: plan them in two fusions or use skill cards for some.`);
        if (extraNatural.length && slots.length + extraNatural.length > SLOTS) {
            warnings.push(`It also learns ${extraNatural.length} skill${extraNatural.length === 1 ? '' : 's'} you didn't pick. Forget them as they come.`);
        }
        return { slots, inherited, extraNatural, warnings };
    }

    /* The attack element it is built around: its strongest natural attack, else its best inheritable one. */
    function mainElement(gameId, persona, skills) {
        let best = null;
        for (const s of Object.keys(persona.skills || {})) {
            const e = elementOf(skills, s);
            if (ATTACK.has(e) && (!best || rankOf(skills, s) > rankOf(skills, best))) best = s;
        }
        if (best) return elementOf(skills, best);
        const order = ['Fire', 'Ice', 'Elec', 'Wind', 'Psy', 'Nuclear', 'Bless', 'Curse', 'Light', 'Dark', 'Phys', 'Slash', 'Strike', 'Pierce', 'Gun'];
        return order.find(e => canInheritSkill(gameId, persona.inherits, { element: e, rank: 1 })) || null;
    }

    function kindOf(name, element, main, effect = '') {
        if (BASIC.test(name)) return null;
        // Instant-kill skills miss bosses, so builds leave them out
        if (INSTAKILL.test(effect || '')) return null;
        if (element === 'Recovery' || element === 'Healing') return 'heal';
        if (element === 'Support') {
            if (CHARGE.test(name)) return 'charge';
            if (DEBUFF.test(name)) return 'debuff';
            if (BUFF.test(name)) return 'buff';
            return 'support';
        }
        if (element === 'Passive') {
            if (main && new RegExp(`^${main.replace('Nuclear', 'Nu(?:ke|clear)')} (Boost|Amp)$`).test(name)) return 'boost';
            return 'passive';
        }
        if (ATTACK.has(element)) return main && sameElement(element, main) ? 'main' : 'other';
        return null;
    }

    /* A suggested build for [role]: natural skills that fit first, then the strongest skills it can get.
       availableAt: lowest level a skill can be had at (by any Persona learning it), for the level limit. */
    function suggest(gameId, persona, role, skills, cards, level, availableAt = {}) {
        const main = mainElement(gameId, persona, skills);
        const quotas = QUOTAS[role] || QUOTAS.balanced;
        const usable = name => {
            const src = sourceOf(gameId, persona, name, skills, cards, level);
            if (src.source === 'blocked' || src.source === 'later' && src.learnAt >= SPECIAL_SKILL_LEVEL) return false;
            if (src.source === 'later') return false;
            // Inherited or card skills: only those some Persona at your level already learns
            if (src.source !== 'natural' && level > 0 && !((availableAt[name] ?? Infinity) <= level)) return false;
            return true;
        };
        const natural = new Set(Object.keys(persona.skills || {}));
        const byKind = {};
        for (const name of Object.keys(skills)) {
            const kind = kindOf(name, elementOf(skills, name), main, skills[name]?.effect);
            if (!kind || !usable(name)) continue;
            (byKind[kind] ||= []).push(name);
        }
        // Strongest first; a natural skill wins a tie, then the name keeps the order stable
        for (const list of Object.values(byKind)) {
            list.sort((a, b) => rankOf(skills, b) - rankOf(skills, a) || natural.has(b) - natural.has(a) || byName(a, b));
        }
        const picked = [];
        const otherElements = new Set();
        for (const [kind, count] of quotas) {
            let n = 0;
            for (const name of byKind[kind] || []) {
                if (n >= count || picked.length >= SLOTS) break;
                if (picked.includes(name)) continue;
                // Coverage: one skill per extra element
                if (kind === 'other') {
                    const e = elementOf(skills, name);
                    if (otherElements.has(e)) continue;
                    otherElements.add(e);
                }
                picked.push(name); n++;
            }
        }
        // Fill any slots the quotas left empty with the next best skills
        for (const kind of ['main', 'boost', 'passive', 'buff', 'heal', 'other', 'debuff', 'charge']) {
            for (const name of byKind[kind] || []) {
                if (picked.length >= SLOTS) break;
                if (!picked.includes(name)) picked.push(name);
            }
        }
        return { main, skills: picked };
    }

    /* Lowest Persona level that learns each skill, from the compendium. */
    function availability(personas) {
        const out = {};
        for (const p of Object.values(personas)) {
            const lvl = Number(p.level ?? p.lvl ?? 1);
            for (const [s, at] of Object.entries(p.skills || {})) {
                const when = at < 1 ? lvl : Math.max(lvl, Number(at));
                if (when < SPECIAL_SKILL_LEVEL && (out[s] === undefined || when < out[s])) out[s] = when;
            }
        }
        return out;
    }

    /* Skill card locations by skill name, from an items file. */
    function cardsFrom(items) {
        const out = {};
        (Array.isArray(items) ? items : items?.items || []).forEach(it => {
            if (it && it.category === 'Skill Card' && it.name && !(it.name in out)) out[it.name] = String(it.location || 'Skill card').split('\n')[0];
        });
        return out;
    }

    return { SLOTS, MAX_ROUTED, ROLES, ROLE_LABELS, sourceOf, report, suggest, mainElement, availability, cardsFrom };
})();

/* ── Build Planner on the Persona page ──────────────────────────────────────── */
const BUILD_STORE = 'persona_builds';
const buildPlannerOpen = new Set();

function savedPersonaBuilds() {
    try {
        const v = JSON.parse(localStorage.getItem(BUILD_STORE) || '{}');
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (_) { return {}; }
}
function savedPersonaBuild(gameId, name) { return savedPersonaBuilds()[`${gameId}/${name}`] || null; }
function savePersonaBuild(gameId, name, build) {
    const all = savedPersonaBuilds();
    if (build) all[`${gameId}/${name}`] = build; else delete all[`${gameId}/${name}`];
    try { localStorage.setItem(BUILD_STORE, JSON.stringify(all)); } catch (_) {}
}

/* Saved builds in backups and Cloud Sync. */
function cleanPersonaBuilds(raw) {
    const out = {};
    Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).forEach(([key, b]) => {
        if (!isPlainText(key) || !isKnownGame(key.split('/')[0]) || !b || !PersonaBuild.ROLES.includes(b.role)) return;
        const skills = Array.isArray(b.skills) ? b.skills.filter(s => isPlainText(s)).slice(0, PersonaBuild.SLOTS) : null;
        out[key] = { role: b.role, skills };
    });
    return out;
}
function restorePersonaBuilds(raw) {
    const incoming = cleanPersonaBuilds(raw);
    const n = Object.keys(incoming).length;
    if (n) localStorage.setItem(BUILD_STORE, JSON.stringify({ ...savedPersonaBuilds(), ...incoming }));
    return n;
}

/* The section the Persona page shows: closed until asked, unless a build is saved. */
function buildPlannerSectionHtml(name, color) {
    const key = `${S.game}/${name}`;
    if (savedPersonaBuild(S.game, name)) buildPlannerOpen.add(key);
    const open = buildPlannerOpen.has(key);
    setTimeout(() => { if (open) renderBuildPlanner(name); }, 0);
    return `<div class="section-card">
        <div class="section-title">Build Planner</div>
        <div class="build-plan-intro">Pick its 8 skills and see where each one comes from.</div>
        <button type="button" class="boss-plan-btn" id="buildPlanBtn" aria-expanded="${open}" aria-controls="buildPlan"
            style="border-color:${color};color:${color}" onclick="toggleBuildPlanner('${esc(name)}')">${open ? 'Hide build' : 'Plan a build'}</button>
        <div class="boss-plan build-plan" id="buildPlan" data-persona="${escHtml(name)}" ${open ? '' : 'hidden'}></div>
    </div>`;
}

function toggleBuildPlanner(name) {
    const key = `${S.game}/${name}`;
    if (buildPlannerOpen.has(key)) buildPlannerOpen.delete(key); else buildPlannerOpen.add(key);
    const open = buildPlannerOpen.has(key);
    const btn = document.getElementById('buildPlanBtn');
    if (btn) { btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'Hide build' : 'Plan a build'; }
    const box = document.getElementById('buildPlan');
    if (!box) return;
    box.hidden = !open;
    if (open) renderBuildPlanner(name); else box.innerHTML = '';
}

const buildDataCache = {};
/* The kept Persona lists follow Show DLC and Episode Aigis, so they are read again after either changes. */
function clearBuildData(gameId) { (gameId ? [gameId] : Object.keys(buildDataCache)).forEach(id => delete buildDataCache[id]); }
async function buildPlannerData(gameId) {
    if (buildDataCache[gameId]) return buildDataCache[gameId];
    const ready = await ensureFusionData(null, null);
    await ensureSkillsLoaded();
    if (!ready || S.game !== gameId) return null;
    const skills = {};
    (S.rawData[`skills_${gameId}`] || []).forEach(s => {
        if (s?.name && !skills[s.name]) skills[s.name] = { element: s.element, rank: s.rank, effect: s.effect || '' };
    });
    let cards = {};
    try {
        const r = await fetch(ITEM_PATHS[gameId]);
        if (r.ok) cards = PersonaBuild.cardsFrom(await r.json());
    } catch (_) {}
    const personas = S.fusion.personaMap || {};
    return (buildDataCache[gameId] = { skills, cards, personas, availableAt: PersonaBuild.availability(personas) });
}

function buildSourceText(slot) {
    switch (slot.source) {
        case 'natural': return `Learns it at Lv ${slot.learnAt}`;
        case 'later': return slot.learnAt >= SPECIAL_SKILL_LEVEL ? 'Learned by a special event' : `Learns it at Lv ${slot.learnAt}, above your level`;
        case 'inherit': return 'Inherit by fusion' + (slot.card ? ` or skill card (${slot.card})` : '');
        case 'card': return `Skill card: ${slot.card}`;
        default: return "Can't learn this";
    }
}

async function renderBuildPlanner(name) {
    const box = document.getElementById('buildPlan');
    if (!box || box.dataset.persona !== name) return;
    const gameId = S.game;
    if (!box.innerHTML) box.innerHTML = `<div class="loading-wrap"><div class="spinner"></div><div>Loading skills…</div></div>`;
    const data = await buildPlannerData(gameId);
    const live = document.getElementById('buildPlan');
    if (!live || live.dataset.persona !== name || S.game !== gameId || live.hidden) return;
    const p = data?.personas[name];
    if (!p) { live.innerHTML = `<div class="boss-plan-empty">No skill data for this Persona.</div>`; return; }

    const color = SERIES.find(s => s.id === S.series)?.color || '#2196F3';
    const level = skillPlannerLevel(gameId) || Number(p.level ?? p.lvl) || 1;
    const saved = savedPersonaBuild(gameId, name) || {};
    const role = PersonaBuild.ROLES.includes(saved.role) ? saved.role : 'balanced';
    const suggestion = PersonaBuild.suggest(gameId, p, role, data.skills, data.cards, level, data.availableAt);
    const chosen = Array.isArray(saved.skills) ? saved.skills : suggestion.skills;
    const report = PersonaBuild.report(gameId, p, chosen, data.skills, data.cards, level);
    const tone = { natural: '#81C784', later: '#FFB74D', blocked: '#E57373' };
    const n = esc(name);

    const options = Object.keys(data.skills)
        .filter(s => !chosen.includes(s) && s !== 'Attack' && s !== 'Guard')
        .filter(s => PersonaBuild.sourceOf(gameId, p, s, data.skills, data.cards, level).source !== 'blocked')
        .sort((a, b) => a.localeCompare(b));

    live.innerHTML = `
        <div class="sort-chips build-plan-roles" role="group" aria-label="Build role">
            ${PersonaBuild.ROLES.map(r => `<button type="button" class="sort-chip${r === role ? ' active' : ''}" aria-pressed="${r === role}"
                style="${r === role ? `background:${color};border-color:${color};color:#fff` : ''}"
                onclick="setBuildRole('${n}', '${r}')">${PersonaBuild.ROLE_LABELS[r]}</button>`).join('')}
        </div>
        <div class="boss-plan-level">
            <label for="buildPlanLevel">Your level</label>
            <button type="button" class="boss-plan-step" aria-label="Lower level" onclick="stepBuildLevel('${n}', -1)">−</button>
            <input id="buildPlanLevel" name="buildPlanLevel" aria-label="Your level" type="number" inputmode="numeric" min="1" max="99" value="${level}" onchange="setBuildLevel('${n}', this.value)">
            <button type="button" class="boss-plan-step" aria-label="Raise level" onclick="stepBuildLevel('${n}', 1)">+</button>
        </div>
        <div class="boss-plan-note">Suggestions only use skills you can get by then${suggestion.main ? ` · built around ${escHtml(suggestion.main)}` : ''}.</div>
        <ol class="build-plan-slots">
            ${report.slots.map((s, i) => `<li class="build-plan-slot">
                <span class="build-plan-skill"><strong>${escHtml(s.skill)}</strong>${s.element ? ` <span class="boss-plan-lvl">${escHtml(s.element)}</span>` : ''}
                    <span class="boss-plan-detail" style="color:${tone[s.source] || color}">${escHtml(buildSourceText(s))}</span></span>
                <button type="button" class="build-plan-remove" aria-label="Remove ${escHtml(s.skill)}" onclick="removeBuildSkill('${n}', ${i})">×</button>
            </li>`).join('')}
        </ol>
        ${report.slots.length < PersonaBuild.SLOTS ? `<div class="build-plan-add">
            <input id="buildPlanAdd" list="buildPlanOptions" aria-label="Add a skill" placeholder="Add a skill (${report.slots.length}/${PersonaBuild.SLOTS})"
                onkeydown="if(event.key==='Enter')addBuildSkill('${n}', this.value)">
            <datalist id="buildPlanOptions">${options.map(s => `<option value="${escHtml(s)}">`).join('')}</datalist>
            <button type="button" class="boss-plan-step build-plan-add-btn" onclick="addBuildSkill('${n}', document.getElementById('buildPlanAdd').value)">Add</button>
        </div>` : ''}
        ${report.warnings.map(w => `<div class="boss-plan-note" style="color:#FFB74D">${escHtml(w)}</div>`).join('')}
        <div class="build-plan-actions">
            ${report.inherited.length ? `<button type="button" class="boss-plan-btn" style="border-color:${color};color:${color}" onclick="planBuildInherited('${n}')">Plan inherited skills</button>` : ''}
            ${Array.isArray(saved.skills) ? `<button type="button" class="boss-plan-btn" style="border-color:var(--hairline-strong)" onclick="resetBuild('${n}')">Reset to suggestion</button>` : ''}
        </div>`;
}

function currentBuild(name) {
    const box = document.getElementById('buildPlan');
    const data = buildDataCache[S.game];
    const p = data?.personas[name];
    if (!box || !p) return null;
    const saved = savedPersonaBuild(S.game, name) || {};
    const role = PersonaBuild.ROLES.includes(saved.role) ? saved.role : 'balanced';
    const level = skillPlannerLevel(S.game) || Number(p.level ?? p.lvl) || 1;
    const skills = Array.isArray(saved.skills) ? saved.skills
        : PersonaBuild.suggest(S.game, p, role, data.skills, data.cards, level, data.availableAt).skills;
    return { role, skills, p, data, level };
}

function setBuildRole(name, role) { savePersonaBuild(S.game, name, { role, skills: null }); renderBuildPlanner(name); }
function resetBuild(name) {
    const b = currentBuild(name);
    savePersonaBuild(S.game, name, { role: b?.role || 'balanced', skills: null });
    renderBuildPlanner(name);
}
function removeBuildSkill(name, index) {
    const b = currentBuild(name);
    if (!b) return;
    savePersonaBuild(S.game, name, { role: b.role, skills: b.skills.filter((_, i) => i !== index) });
    renderBuildPlanner(name);
}
function addBuildSkill(name, value) {
    const b = currentBuild(name);
    const skill = String(value || '').trim();
    if (!b || !b.data.skills[skill] || b.skills.includes(skill) || b.skills.length >= PersonaBuild.SLOTS) return;
    savePersonaBuild(S.game, name, { role: b.role, skills: [...b.skills, skill] });
    renderBuildPlanner(name);
}
function setBuildLevel(name, value) {
    // Shares the Skill Planner's level, like the Boss Team Planner
    const n = Math.max(1, Math.min(99, Math.round(Number(value)) || 1));
    try {
        const all = skillPlannerLevels();
        all[skillLevelKey(S.game)] = n;
        localStorage.setItem('skill_planner_level', JSON.stringify(all));
    } catch (_) {}
    renderBuildPlanner(name);
}
function stepBuildLevel(name, delta) {
    const b = currentBuild(name);
    if (b) setBuildLevel(name, b.level + delta);
}
function planBuildInherited(name) {
    const b = currentBuild(name);
    if (!b) return;
    const report = PersonaBuild.report(S.game, b.p, b.skills, b.data.skills, b.data.cards, b.level);
    const skills = report.inherited.slice(0, PersonaBuild.MAX_ROUTED);
    S.fusion.skillRouteTarget = name;
    S.fusion.skillRouteSkills = skills;
    S.fusion.skillRouteSkill = skills[0] || null;
    S.fusion.mode = 'skillRoute';
    navigate('fusion');
}
