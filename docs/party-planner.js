/* Party planner: which teammates to bring to a boss and the 8 skills each has for that fight.
   Also holds the boss element helpers the boss team plan uses. Mirrored in fusion/PartyPlanner.kt
   and fusion/BossCounterPlanner.kt; tests/party-planner-fixtures.json keeps them in step. */

const BOSS_ELEMENTS = {
    p3: ['Slash','Strike','Pierce','Fire','Ice','Elec','Wind','Light','Dark','Almighty'],
    p4: ['Phys','Fire','Ice','Elec','Wind','Light','Dark','Almighty'],
    p5: ['Phys','Gun','Fire','Ice','Elec','Wind','Psy','Nuke','Bless','Curse']
};
const BOSS_NOT_ATTACK = new Set(['almighty','ailment','recovery','support','passive','special']);
const BOSS_IMMUNE = new Set(['Nu','Rp','Dr']);
const bossPlanOpen = new Set();
const bossPlanKey = b => `${S.game}:${b?.name}`;

function bossElements(gameId) {
    return BOSS_ELEMENTS[(gameId || '').slice(0, 2)] || BOSS_ELEMENTS.p4;
}

/* Skill element as written in skill files ("Nuclear") to the affinity column ("Nuke"). */
function bossNormalizeElement(gameId, raw) {
    let key = String(raw || '').trim().toLowerCase();
    if (!key || BOSS_NOT_ATTACK.has(key)) return null;
    const p5 = gameId.startsWith('p5');
    const alias = { nuclear: 'nuke', electric: 'elec', psychic: 'psy',
        physical: gameId.startsWith('p3') ? null : 'phys',
        light: p5 ? 'bless' : 'light', dark: p5 ? 'curse' : 'dark',
        bless: p5 ? 'bless' : 'light', curse: p5 ? 'curse' : 'dark' };
    if (key in alias) key = alias[key];
    if (!key) return null;
    return bossElements(gameId).find(e => e !== 'Almighty' && e.toLowerCase() === key) || null;
}

/* Enemy files use r = Resist and p = Repel (Persona files use s and r). */
function bossEnemyAffinities(gameId, resists) {
    const cols = bossElements(gameId), out = {};
    const map = { w: 'Wk', s: 'Rs', r: 'Rs', n: 'Nu', _: 'Nu', p: 'Rp', d: 'Dr', a: 'Dr' };
    String(resists || '').split('').forEach((c, i) => {
        const label = map[c.toLowerCase()];
        if (label && i < cols.length && cols[i] !== 'Almighty') out[cols[i]] = label;
    });
    return out;
}

function bossElementsInText(gameId, text) {
    if (!text || /^\s*none/i.test(text)) return [];
    const found = new Set();
    for (const w of String(text).toLowerCase().match(/[a-z]+/g) || []) {
        if (w === 'physical' || w === 'phys') {
            (gameId.startsWith('p3') ? ['Slash','Strike','Pierce'] : ['Phys']).forEach(e => found.add(e));
            continue;
        }
        const e = bossNormalizeElement(gameId, w);
        if (e) found.add(e);
    }
    return [...found];
}

/* The enemy entry a boss guide title refers to, e.g. "Yosuke's Shadow" to "Shadow Yosuke". */
function bossMatchEnemy(title, enemies) {
    const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const base = String(title).split(' (')[0].trim();
    const variants = [title, base, ...base.split(/\s*(?:&|,|\/| and )\s*/).map(v => v.trim()).filter(Boolean)];
    let m = base.match(/^(.+?)['’]s Shadow$/i);
    if (m) variants.push(`Shadow ${m[1]}`);
    m = base.match(/^Shadow (.+)$/i);
    if (m) variants.push(`${m[1]}'s Shadow`);
    for (const v of variants) {
        const key = norm(v);
        const hit = key && enemies.find(e => norm(e.name) === key);
        if (hit) return hit;
    }
    const titleKey = norm(base);
    return enemies.filter(e => norm(e.name).length >= 4 && titleKey.includes(norm(e.name)))
        .sort((a, b) => b.name.length - a.name.length)[0] || null;
}

/* What a boss is weak to, what it casts and what it blocks. Enemy data first, then the guide text. */
function bossFight(gameId, boss, enemy, skillEl) {
    const enemyAff = bossEnemyAffinities(gameId, enemy?.resists);
    let weaknesses = Object.keys(enemyAff).filter(k => enemyAff[k] === 'Wk');
    if (!weaknesses.length) {
        const w = Array.isArray(boss.weaknesses) ? boss.weaknesses.join(', ') : boss.weaknesses;
        weaknesses = bossElementsInText(gameId, w);
    }
    const attacks = new Set();
    (enemy?.skills || []).forEach(sk => { const e = bossNormalizeElement(gameId, skillEl[sk]); if (e) attacks.add(e); });
    if (!attacks.size) {
        // Many bosses have no skill data; their guide names what they cast
        const text = `${boss.strategy || ''} ${boss.buildPrep || ''}`;
        for (const m of text.matchAll(/\b([A-Za-z]+)\s+(?:damage|attacks?|skills?|magic|spells?)\b/gi)) {
            const e = bossNormalizeElement(gameId, m[1]);
            if (e) attacks.add(e);
        }
    }
    const blocked = Object.fromEntries(Object.entries(enemyAff).filter(([, v]) => v !== 'Wk'));
    return { weaknesses, attacks: [...attacks], blocked };
}

const PartyPlanner = (() => {
    const PARTY_SIZE = 3;
    const BLOCK_WORDS = { null: 'Nu', absorb: 'Dr', drain: 'Dr', repel: 'Rp' };
    const LABELS = { Nu: 'nulls', Dr: 'absorbs', Rp: 'repels', Rs: 'resists' };

    /* "4/15" to a day count from April, so January comes after December */
    function dayOf(text) {
        const m = String(text || '').match(/\b(\d{1,2})\/(\d{1,2})\b/);
        if (!m) return null;
        const month = Number(m[1]), day = Number(m[2]);
        if (month < 1 || month > 12 || day < 1 || day > 31) return null;
        return ((month + 8) % 12) * 31 + day;
    }

    /* "Fire (null)", "Wind (absorb)", "Elec": element and how well the member takes it */
    function memberAffinities(gameId, member) {
        const out = {};
        for (const w of member.weak || []) {
            const e = bossNormalizeElement(gameId, String(w).split(/[\s(]/)[0]);
            if (e) out[e] = 'Wk';
        }
        for (const r of member.resists || []) {
            const text = String(r);
            const e = bossNormalizeElement(gameId, text.split(/[\s(]/)[0]);
            if (!e) continue;
            const word = (text.match(/\((\w+)\)/) || [])[1];
            out[e] = BLOCK_WORDS[(word || '').toLowerCase()] || 'Rs';
        }
        return out;
    }

    /* Story day of the fight: its date, or one written in its location or name */
    function fightDay(boss) { return dayOf(boss.date) ?? dayOf(boss.location) ?? dayOf(boss.name); }

    /* The teammate is who you fight: "Chie's Shadow", "Shadow Kanji", "Black Mask (Goro Akechi)" */
    function isOpponent(boss, member) {
        const name = String(boss.name || '').toLowerCase();
        const full = String(member.name).toLowerCase();
        const first = full.split(/\s+/)[0];
        const title = name.split(' (')[0];
        return name.includes(`${first}'s shadow`) || new RegExp(`\\bshadow ${first}\\b`).test(name)
            || (full.includes(' ') && name.includes(full))
            || (first.length >= 3 && new RegExp(`^${first}\\b`).test(title));
    }

    /* In the party on that day: joined, and not away */
    function inParty(member, day) {
        const joins = dayOf(member.joins), leaves = dayOf(member.leaves), rejoins = dayOf(member.rejoins);
        if (day == null) return leaves == null || rejoins != null;
        if (joins != null && joins > day) return false;
        if (leaves != null && day >= leaves) return rejoins != null && day >= rejoins;
        return true;
    }

    /* An undated fight happens before the first dated fight at or above its level */
    function estimateDay(boss, bosses) {
        const level = Number(boss.level) || 0;
        const later = (bosses || []).map(b => ({ level: Number(b.level) || 0, day: fightDay(b) }))
            .filter(b => b.day != null && b.level >= level).map(b => b.day);
        return later.length ? Math.min(...later) : null;
    }

    /* Who can be in the party for this fight */
    function availability(boss, bosses) {
        if (/\bsolo\b/i.test(String(boss.party || ''))) return { solo: true, dated: true, ok: () => false };
        const own = fightDay(boss);
        const day = own ?? estimateDay(boss, bosses);
        return { solo: false, dated: own != null, estimated: own == null && day != null, ok: m => !isOpponent(boss, m) && inParty(m, day) };
    }

    const learnedBy = (s, cap) => s.level != null && Number(s.level) <= cap;

    /* The member's skills for this fight, best first */
    function fightSkills(gameId, member, fight, skillEl, cap) {
        const element = name => bossNormalizeElement(gameId, skillEl[name]);
        const learned = (member.skills || []).filter(s => learnedBy(s, cap));
        const later = (member.skills || []).filter(s => s.level == null).map(s => ({ name: s.name, how: s.how || '' }));
        const avoid = [], usable = [];
        for (const s of learned) {
            const e = element(s.name);
            const b = e && fight.blocked[e];
            if (b && b !== 'Rs') avoid.push({ name: s.name, element: e, label: LABELS[b] });
            else usable.push(s);
        }
        const chosen = [], why = {};
        const take = (s, reason) => { if (chosen.length < 8 && !chosen.includes(s.name)) { chosen.push(s.name); why[s.name] = reason; } };
        const byLevel = (a, b) => Number(b.level) - Number(a.level) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
        for (const weak of fight.weaknesses) {
            usable.filter(s => element(s.name) === weak).sort(byLevel).slice(0, 2).forEach(s => take(s, 'weak'));
        }
        const keep = member.build?.keep || [];
        keep.forEach(n => { const s = usable.find(x => x.name === n); if (s) take(s, 'build'); });
        [...usable].sort(byLevel).forEach(s => take(s, 'other'));
        const level = Object.fromEntries((member.skills || []).map(s => [s.name, s]));
        return {
            skills: chosen.map(n => ({ name: n, level: level[n].level, how: level[n].how || '', why: why[n] })),
            avoid, later
        };
    }

    function score(gameId, member, fight, skillEl, cap) {
        const aff = memberAffinities(gameId, member);
        const learned = (member.skills || []).filter(s => learnedBy(s, cap)).map(s => bossNormalizeElement(gameId, skillEl[s.name])).filter(Boolean);
        const hits = fight.weaknesses.filter(w => learned.includes(w));
        const weakTo = fight.attacks.filter(a => aff[a] === 'Wk');
        const guards = fight.attacks.filter(a => aff[a] && aff[a] !== 'Wk');
        const open = [...new Set(learned)].filter(e => { const b = fight.blocked[e]; return !b || b === 'Rs'; });
        const shut = learned.some(e => { const b = fight.blocked[e]; return b && b !== 'Rs'; });
        let total = hits.length * 12 - weakTo.length * 10 + Math.min(open.length, 3) * 3;
        guards.forEach(a => { total += aff[a] === 'Rs' ? 3 : 6; });
        if (!open.length && shut) total -= 15;
        return { score: total, hits, weakTo, guards };
    }

    /**
     * guide: teammates.json for the game; fight: bossFight(); level: the fight's level cap;
     * bosses: the game's boss guide list, to place undated fights.
     * Returns members (all, in guide order) with fight skills, and the names to bring.
     */
    function plan(gameId, guide, boss, fight, skillEl, level, bosses) {
        const cap = Math.min(99, Math.max(1, Math.round(Number(level) || 1)));
        const members = guide?.members || [];
        const who = availability(boss, bosses);
        const out = members.map(m => {
            const navigator = m.role === 'Navigator';
            const available = !who.solo && who.ok(m);
            return { name: m.name, navigator, available, ...score(gameId, m, fight, skillEl, cap), ...fightSkills(gameId, m, fight, skillEl, cap) };
        });
        const bring = out.filter(m => m.available && !m.navigator)
            .map((m, i) => ({ m, i }))
            .sort((a, b) => b.m.score - a.m.score || a.i - b.i)
            .slice(0, PARTY_SIZE).map(x => x.m.name);
        return { cap, solo: who.solo, dated: who.dated, estimated: who.estimated, bring, members: out };
    }

    /* Boss picker groups: the dungeon part of a location */
    function dungeonOf(location) {
        const text = String(location || '').replace(/^[^:()]*disagree:\s*/i, '').split(/\s+-\s+|\s*\(|\s+\/\s+|,|\s+\d+F\b|\s+B\d+F\b/)[0].trim();
        return text || 'Other';
    }

    return { plan, dungeonOf, dayOf, memberAffinities, availability, inParty, PARTY_SIZE };
})();

/* ── Party tab: build for a fight (web UI) ───────────────────────────────── */
const partyFightState = { game: null, index: -1, level: 0 };

async function partyBossList(gameId) {
    if (!S.guidesData.boss) {
        try {
            const r = await fetch('./data/guides/boss_guides.json');
            if (r.ok) S.guidesData.boss = await r.json();
        } catch (_) {}
    }
    return (S.guidesData.boss || []).find(g => g.gameId === gameId)?.bosses || [];
}

async function partyFightPickerHtml(gameId, color) {
    const bosses = await partyBossList(gameId);
    if (!bosses.length) return '';
    const selected = partyFightState.game === gameId ? partyFightState.index : -1;
    const groups = [];
    bosses.forEach((b, i) => {
        if (hidesBossGuide(gameId, b.name)) return;
        const dungeon = PartyPlanner.dungeonOf(b.location);
        let g = groups.find(x => x.dungeon === dungeon);
        if (!g) groups.push(g = { dungeon, items: [] });
        g.items.push(`<option value="${i}"${i === selected ? ' selected' : ''}>${escHtml(b.name)} · Lv ${escHtml(String(b.level || '?'))}</option>`);
    });
    return `<div class="section-card party-fight-pick">
        <label class="party-fight-label" for="partyFight" style="color:${color}">Build the party for</label>
        <select id="partyFight" name="partyFight" aria-label="Build the party for" onchange="setPartyFight(this.value)">
            <option value="-1"${selected < 0 ? ' selected' : ''}>Final build (end of the game)</option>
            ${groups.map(g => `<optgroup label="${escHtml(g.dungeon)}">${g.items.join('')}</optgroup>`).join('')}
        </select>
        <p class="party-note">Pick a boss to see who to bring and the skills each teammate has by then.</p>
    </div>`;
}

function setPartyFight(value) {
    const index = Number(value);
    partyFightState.game = S.game;
    partyFightState.index = Number.isInteger(index) ? index : -1;
    partyFightState.level = 0;
    buildGuidesScreen();
}

function setPartyFightLevel(value) {
    const n = Math.round(Number(value));
    partyFightState.level = n >= 1 && n <= 99 ? n : 0;
    buildGuidesScreen();
}

function stepPartyFightLevel(delta) {
    const input = document.getElementById('partyFightLevel');
    setPartyFightLevel(Math.min(99, Math.max(1, (Number(input?.value) || 1) + delta)));
}

/* Renders the fight view; false when "Final build" is chosen */
async function renderPartyFight(container, color, guide) {
    const gameId = S.game;
    if (partyFightState.game !== gameId || partyFightState.index < 0) return false;
    const bosses = await partyBossList(gameId);
    const boss = bosses[partyFightState.index];
    if (!boss || hidesBossGuide(gameId, boss.name)) { partyFightState.index = -1; return false; }
    const [enemies, skillEl] = await Promise.all([ensureGameEnemiesLoaded(gameId), bossSkillElements(gameId)]);
    if (S.game !== gameId || S.guideTab !== 'party') return true;
    const enemy = bossMatchEnemy(boss.name, normalizeListData(enemies || [], 'enemies'));
    const fight = bossFight(gameId, boss, enemy, skillEl);
    const level = partyFightState.level || Number(boss.level) || 99;
    const plan = PartyPlanner.plan(gameId, guide, boss, fight, skillEl, level, bosses);
    const byName = Object.fromEntries((guide.members || []).map(m => [m.name, m]));
    const visible = plan.members.filter(m => !hidesTeammate(gameId, byName[m.name]));
    const shown = visible.filter(m => m.available);
    const away = visible.filter(m => !m.available).map(m => m.name);
    const order = [...plan.bring, ...shown.filter(m => !plan.bring.includes(m.name)).map(m => m.name)];
    const first = n => String(n).split(' ')[0];

    const reasons = m => [
        m.hits.length ? `hits ${m.hits.join(', ')}` : '',
        m.guards.length ? `guards ${m.guards.join(', ')}` : '',
        m.weakTo.length ? `weak to ${m.weakTo.join(', ')}` : ''
    ].filter(Boolean).join(' · ');
    const tag = why => why === 'weak' ? '<span class="party-tag party-tag-hit">hits weakness</span>' : '';
    const card = name => {
        const m = shown.find(x => x.name === name);
        const bring = plan.bring.includes(name);
        return `<details class="section-card party-card"${bring ? ' open' : ''}>
            <summary><strong>${escHtml(name)}</strong>${bring ? `<span class="party-tag party-tag-bring" style="background:${color}">Bring</span>` : m.navigator ? '<span class="party-tag">Navigator</span>' : ''}
                ${reasons(m) ? `<span class="party-role">${escHtml(reasons(m))}</span>` : ''}</summary>
            <div class="boss-section-label" style="color:${color}">${m.navigator ? 'Abilities by then' : `Skills for this fight at Lv ${plan.cap}`}</div>
            ${m.skills.length ? `<ol class="party-list">${m.skills.map((s, i) => `<li class="party-skill"><span class="party-n">${i + 1}</span><span class="party-skill-name">${escHtml(s.name)}${skillEl[s.name] ? ` <span class="boss-plan-lvl">${escHtml(skillEl[s.name])}</span>` : ''} ${tag(s.why)}</span><span class="party-learn">${Number(s.level) >= 1 ? `Lv ${Math.floor(Number(s.level))}` : 'Innate'}</span></li>`).join('')}</ol>` : '<p class="party-note">No skills by this level.</p>'}
            ${m.avoid.length ? `<div class="boss-section-label" style="color:#E57373">Don't use here</div><p class="party-text">${m.avoid.map(a => `${escHtml(a.name)} (it ${a.label} ${escHtml(a.element)})`).join(', ')}</p>` : ''}
        </details>`;
    };

    container.innerHTML = `
        ${await partyFightPickerHtml(gameId, color)}
        <div class="section-card">
            <div class="section-title">${escHtml(boss.name)}</div>
            <div class="boss-plan-level">
                <label for="partyFightLevel">Level</label>
                <button type="button" class="boss-plan-step" aria-label="Lower level" onclick="stepPartyFightLevel(-1)">−</button>
                <input id="partyFightLevel" name="partyFightLevel" aria-label="Level" type="number" inputmode="numeric" min="1" max="99" value="${plan.cap}" onchange="setPartyFightLevel(this.value)">
                <button type="button" class="boss-plan-step" aria-label="Raise level" onclick="stepPartyFightLevel(1)">+</button>
            </div>
            <div class="boss-plan-line"><strong style="color:#81C784">Hit:</strong> ${fight.weaknesses.length ? escHtml(fight.weaknesses.join(', ')) : 'No known weakness. Use your strongest attacks.'}</div>
            ${fight.attacks.length ? `<div class="boss-plan-line"><strong style="color:#FFB74D">Guard against:</strong> ${escHtml(fight.attacks.join(', '))}</div>` : ''}
            ${plan.solo ? `<p class="party-note">You fight this one alone.</p>`
                : `<div class="boss-plan-line"><strong style="color:${color}">Bring:</strong> ${plan.bring.length ? escHtml(plan.bring.map(first).join(', ')) : 'Anyone who has joined.'}</div>`}
            ${plan.estimated ? `<p class="party-note">This fight has no set date, so the party is based on its level.</p>` : ''}
            ${!plan.solo && !plan.dated && !plan.estimated ? `<p class="party-note">Optional fight: everyone who can still join is listed.</p>` : ''}
        </div>
        ${plan.solo ? '' : order.map(card).join('')}
        ${!plan.solo && away.length ? `<p class="party-note">Not in the party for this fight: ${escHtml(away.map(first).join(', '))}.</p>` : ''}`;
    return true;
}
