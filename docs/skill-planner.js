/* Skill routes ranked by the Personas the player has registered.
   Mirrors the Android app: fusion/SkillRouteRanker.kt. Change both together.
   Loaded after app.js and planner.js and shares the state object S. */

/* ── Inheritance ───────────────────────────────────────────────────────────── */
/* Which elements each inheritance type accepts, as published with the type codes the Persona
   data uses (aqiu384/megaten-fusion-tool). P3 and P4 publish odds: 0 means never. */
const INHERIT_TABLES = {
    p3: ['Slash Strike Pierce Fire Ice Elec Wind Light Dark Almighty Ailment Recovery Support',
        'slash:1110000001011 strike:1110000001011 pierce:1110000001011 fire:1111000111111 ' +
        'ice:1110100111111 elec:1110010111111 wind:1110001111111 light:0001111101011 ' +
        'dark:1111111011100 lidark:0001111111111 ailment:0001111011101 recovery:0001111111111 ' +
        'all:1111111111111'],
    p3r: ['Slash Strike Pierce Fire Ice Elec Wind Light Dark Ailment Recovery Support',
        'none:000000000000 strikeA:011111111111 pierceA:101111111111 slashA:110111111111 ' +
        'iceA:111011111111 fireA:111101111111 windA:111110111111 elecA:111111011111 ' +
        'darkA:111111101101 lightA:111111110011 iceD:111011101101 fireD:111101101101 ' +
        'windD:111110101101 elecD:111111001101 iceL:111011110011 fireL:111101110011 ' +
        'windL:111110110011 elecL:111111010011 strikeB:111000011111 pierceB:111111100001 ' +
        'fireB:111100000011 iceB:111010000011 elecB:111001000011 windB:111000100011 ' +
        'lightB:111000010011 darkB:111000001101 slashB:111000000001 lidarkA:000111111111 ' +
        'lidarkB:111111111000 ailment:000111101101 recovery:000111110011 almighty:111111111111'],
    p4: ['Phys Fire Ice Elec Wind Light Dark Almighty Ailment Recovery Support',
        'phys:10000111011 fire:11011111111 ice:10111111111 elec:11110111111 ' +
        'wind:11101111111 light:01111101011 dark:01111011101 almighty:11111111111 ' +
        'ailment:01111011101 recovery:01111101111 support:11111111111'],
    p5: ['Phys Gun Fire Ice Elec Wind Psy Nuclear Bless Curse Ailment Recovery',
        'phys:110000000011 fire:111011111111 ice:110111111111 elec:111110111111 ' +
        'wind:111101111111 psy:111111101111 nuke:111111011111 bless:001111111001 ' +
        'curse:001111110110 ailment:111111110110 healing:001111111011 support:111111111111 ' +
        'almighty:111111111111 none:000000000000']
};
const INHERIT_FAMILY = { p3fes: 'p3', p3p: 'p3', p3r: 'p3r', p4: 'p4', p4g: 'p4', p5: 'p5', p5r: 'p5' };
const MAX_PLANNED_SKILLS = 4;
const SPECIAL_SKILL_LEVEL = 100; // Learned by a special event, not by levelling
const UNIQUE_SKILL_RANK = 90;    // Persona 5 data gives skills tied to one Persona rank 99

/* Skills with no element rule (passives, for example) are not restricted. */
function canInheritSkill(gameId, inherits, skill) {
    const family = INHERIT_FAMILY[gameId];
    if (!family || !skill) return true;
    if (family === 'p5' && Number(skill.rank) >= UNIQUE_SKILL_RANK) return false;
    const type = String(inherits || '').trim();
    const [elements, types] = INHERIT_TABLES[family];
    const row = type && types.split(' ').find(t => t.startsWith(`${type}:`));
    if (!row) return true;
    if (type === 'none') return false;
    const at = elements.split(' ').indexOf(skill.element === 'Nuke' ? 'Nuclear' : skill.element);
    return at < 0 || row.split(':')[1][at] === '1';
}

/* The type name and the elements it never accepts, for the Persona page. */
function inheritanceText(gameId, inherits) {
    const type = String(inherits || '').trim();
    const base = type.replace(/[A-Z]$/, '');
    const label = base === 'lidark' ? 'Light and Dark' : base === 'nuke' ? 'Nuclear' : base.charAt(0).toUpperCase() + base.slice(1);
    const [elements, types] = INHERIT_TABLES[INHERIT_FAMILY[gameId]] || ['', ''];
    const row = type && types.split(' ').find(t => t.startsWith(`${type}:`));
    if (!row) return { label, rule: '' };
    const allowed = row.split(':')[1];
    const blocked = elements.split(' ').filter((_, i) => allowed[i] === '0');
    if (type === 'none') return { label, rule: 'Cannot inherit any skills' };
    return { label, rule: blocked.length ? `Cannot inherit: ${blocked.join(', ')} skills` : 'Can inherit every skill type' };
}

/* ── Ranking ───────────────────────────────────────────────────────────────── */
const compareNames = (a, b) => a < b ? -1 : a > b ? 1 : 0;

/* routes: [{ key, ingredients, fusions, cost, level }]. owned: Set of names. level: 0 for no limit. */
function rankSkillRoutes(routes, owned, level) {
    return routes.map(route => {
        const missing = route.ingredients.filter(n => !owned.has(n));
        return { ...route, missing, group: Math.min(missing.length, 2), needsLevel: level > 0 && route.level > level ? route.level : 0 };
    }).sort((a, b) =>
        (a.needsLevel > 0) - (b.needsLevel > 0) || a.group - b.group || a.fusions - b.fusions ||
        a.cost - b.cost || a.level - b.level || compareNames(a.key, b.key));
}

/* Personas that would each complete the most reachable routes on their own. */
function suggestSkillUnlocks(ranked, limit = 3) {
    const counts = new Map();
    for (const r of ranked) {
        if (!r.needsLevel && r.missing.length === 1) counts.set(r.missing[0], (counts.get(r.missing[0]) || 0) + 1);
    }
    return [...counts].map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || compareNames(a.name, b.name)).slice(0, limit);
}

/* ── Routes ────────────────────────────────────────────────────────────────── */
/* Every way to fuse the target in one fusion, or with one extra fusion per ingredient, so
   that each skill comes from a Persona that learns it and can pass to each result.
   game: { recipesFor(name), learns(name, skill), accepts(name, skill), level(name), cost(name) } */
function buildSkillRoutes(game, target, skills, owned, level) {
    const all = (1 << skills.length) - 1;
    const mask = test => skills.reduce((m, sk, i) => test(sk) ? m | 1 << i : m, 0);
    const memo = fn => {
        const seen = new Map();
        return name => { if (!seen.has(name)) seen.set(name, fn(name)); return seen.get(name); };
    };
    const learned = memo(name => mask(sk => game.learns(name, sk)));
    const accepted = memo(name => mask(sk => game.accepts(name, sk)));
    const recipes = memo(name => game.recipesFor(name).map(r => [...r].sort(compareNames)));
    if (!all || accepted(target) !== all) return [];

    // Ways to get one ingredient carrying the wanted skills: as it is (null), or by fusing it first
    const ways = new Map();
    function waysToCarry(name, want) {
        const id = `${want}|${name}`;
        if (ways.has(id)) return ways.get(id);
        const pass = want & ~learned(name);
        let list = [];
        if (!pass) list = [null];
        else if ((accepted(name) & pass) === pass) {
            list = recipes(name).filter(r => !r.includes(target) && (r.reduce((m, n) => m | learned(n), 0) & pass) === pass);
            // Several skills multiply the combinations, so keep the best two ways per ingredient
            if (skills.length > 1 && list.length > 2) {
                list = rankSkillRoutes(list.map(r => ({
                    key: r.join(' + '), recipe: r, ingredients: r, fusions: 1,
                    cost: r.reduce((t, n) => t + game.cost(n), 0),
                    level: Math.max(...r.map(game.level))
                })), owned, level).slice(0, 2).map(r => r.recipe);
            }
        }
        ways.set(id, list);
        return list;
    }

    // The first ingredient that learns a skill is the one that passes it on
    function partsOf(recipe, pass) {
        let left = pass;
        return recipe.map(name => {
            const learns = learned(name) & left;
            left &= ~learns;
            return { name, learns, carries: 0 };
        });
    }

    const routes = [], seen = new Set();
    function add(recipe, want, how) {
        const steps = [], leaves = [];
        let top = game.level(target);
        recipe.forEach((name, i) => {
            top = Math.max(top, game.level(name));
            if (!how[i]) { leaves.push(name); return; }
            const pass = want[i] & ~learned(name);
            steps.push({ result: name, parts: partsOf(how[i], pass), passes: pass });
            how[i].forEach(n => { leaves.push(n); top = Math.max(top, game.level(n)); });
        });
        steps.push({
            result: target, passes: all,
            parts: recipe.map((name, i) => ({ name, learns: want[i] & learned(name), carries: want[i] & ~learned(name) }))
        });
        const key = steps.map(s => `${s.parts.map(p => p.name).join(' + ')} = ${s.result}`).join('; ');
        if (seen.has(key)) return;
        seen.add(key);
        routes.push({
            key, steps, ingredients: [...new Set(leaves)], fusions: steps.length,
            cost: leaves.reduce((t, n) => t + game.cost(n), 0), level: top
        });
    }

    for (const recipe of recipes(target)) {
        // If an ingredient learns the skill it carries it, otherwise any that accepts it can
        const carriers = skills.map((_, s) => {
            const direct = recipe.findIndex(n => learned(n) >> s & 1);
            return direct >= 0 ? [direct] : recipe.map((_, i) => i).filter(i => accepted(recipe[i]) >> s & 1);
        });
        const want = recipe.map(() => 0), how = recipe.map(() => null);
        const choose = i => {
            if (i === recipe.length) { add(recipe, want, how); return; }
            for (const way of waysToCarry(recipe[i], want[i])) { how[i] = way; choose(i + 1); }
        };
        const assign = s => {
            if (s === skills.length) { choose(0); return; }
            for (const i of carriers[s]) { want[i] |= 1 << s; assign(s + 1); want[i] &= ~(1 << s); }
        };
        assign(0);
    }
    return routes;
}

/* ── Saved level ───────────────────────────────────────────────────────────── */
function cleanSkillPlannerLevel(value) {
    const n = Math.floor(Number(value));
    return n >= 1 && n <= 99 ? n : 0;
}

function skillPlannerLevels() {
    try {
        const saved = JSON.parse(localStorage.getItem('skill_planner_level') || '{}');
        return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    } catch (_) { return {}; }
}

function restoreSkillPlannerLevels(raw) {
    const levels = skillPlannerLevels();
    Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).forEach(([id, n]) => {
        if ((INHERIT_FAMILY[id] || id === 'p3r_aigis') && cleanSkillPlannerLevel(n)) levels[id] = cleanSkillPlannerLevel(n);
    });
    localStorage.setItem('skill_planner_level', JSON.stringify(levels));
}

const skillLevelKey = gameId => gameId === 'p3r' && isAigisMode() ? 'p3r_aigis' : gameId;
const skillPlannerLevel = gameId => cleanSkillPlannerLevel(skillPlannerLevels()[skillLevelKey(gameId)]);

function setSkillPlannerLevel(value) {
    const level = cleanSkillPlannerLevel(value), clean = {};
    for (const [id, n] of Object.entries({ ...skillPlannerLevels(), [skillLevelKey(S.game)]: level })) {
        if ((INHERIT_FAMILY[id] || id === 'p3r_aigis') && cleanSkillPlannerLevel(n)) clean[id] = cleanSkillPlannerLevel(n);
    }
    try { localStorage.setItem('skill_planner_level', JSON.stringify(clean)); } catch (_) {}
    const input = document.getElementById('skillPlannerLevel');
    if (input) input.value = level || '';
    refreshSkillRouteResults();
}

/* ── Planner for the open game ─────────────────────────────────────────────── */
/* Emptied when the compendium changes (another game, Episode Aigis, DLC filter). The result
   keys cover the registered Personas and the level. */
const skillPlan = { map: null, recipes: null, results: null };

function learnLevelText(at) {
    return at < 1 ? 'Innate' : at >= SPECIAL_SKILL_LEVEL ? 'Special' : `Lv. ${Math.floor(at)}`;
}

function calcSkillInheritanceRoutes(targetName, skillNames) {
    const { personaMap } = S.fusion;
    const target = personaMap?.[targetName];
    const wanted = (skillNames || []).filter(Boolean);
    if (!target || !wanted.length) return null;
    const list = S.rawData[`skills_${S.game}`] || [];
    const owned = new Set(Object.keys(personaMap).filter(n => isPersonaOwned(S.game, n)));
    const level = skillPlannerLevel(S.game);

    if (skillPlan.map !== personaMap) Object.assign(skillPlan, { map: personaMap, recipes: new Map(), results: new Map() });
    const key = JSON.stringify([S.game, PERSONA_PATHS[S.game], targetName, wanted, level, list.length, [...owned]]);
    const known = skillPlan.results.get(key);
    if (known) return known;

    const info = {};
    list.forEach(sk => { info[sk.name] ||= sk; });
    const at = (name, sk) => personaMap[name].skills?.[sk];
    const accepts = (name, sk) => canInheritSkill(S.game, personaMap[name].inherits, info[sk]);

    const naturalSkills = [], needed = [], itemizers = {};
    for (const sk of wanted) {
        if (at(targetName, sk) !== undefined) naturalSkills.push({ skill: sk, atLevel: learnLevelText(at(targetName, sk)) });
        else needed.push(sk);
        for (const [name, p] of Object.entries(personaMap)) {
            if (p.item === sk || p.itemr === sk) (itemizers[sk] ||= []).push({ name, isAlarm: p.item !== sk });
        }
    }
    const planned = needed.slice(0, MAX_PLANNED_SKILLS);
    const game = {
        recipesFor: name => {
            if (!skillPlan.recipes.has(name)) skillPlan.recipes.set(name, calcFusionRecipes(name).map(r => r.map(i => i.name)));
            return skillPlan.recipes.get(name);
        },
        learns: (name, sk) => at(name, sk) < SPECIAL_SKILL_LEVEL,
        accepts,
        level: name => fusionLevel(personaMap[name]),
        cost: name => estimatePersonaCost(fusionLevel(personaMap[name]))
    };
    const routes = rankSkillRoutes(buildSkillRoutes(game, targetName, planned, owned, level), owned, level);
    const result = {
        targetName, naturalSkills, neededSkills: needed, planned, itemizers, routes,
        blocked: planned.filter(sk => !accepts(targetName, sk)),
        // Skills only learned as "Special", or by no Persona in this compendium
        unlearned: planned.filter(sk => !Object.keys(personaMap).some(n => game.learns(n, sk))),
        unlocks: suggestSkillUnlocks(routes)
    };
    if (skillPlan.results.size > 3) skillPlan.results.delete(skillPlan.results.keys().next().value);
    skillPlan.results.set(key, result);
    return result;
}

/* ── Screen ────────────────────────────────────────────────────────────────── */
const SKILL_ROUTE_PAGE = 20;

function renderSkillPlannerControls() {
    return `
        <div class="skill-planner-controls">
            <label class="skill-planner-field" for="skillPlannerLevel">
                <span>My level</span>
                <input id="skillPlannerLevel" type="number" inputmode="numeric" min="1" max="99" placeholder="No limit"
                    value="${skillPlannerLevel(S.game) || ''}" onchange="setSkillPlannerLevel(this.value)">
            </label>
            <label class="skill-planner-field" for="skillPlannerOwned">
                <input id="skillPlannerOwned" type="checkbox" ${S.fusion.skillRouteOwnedOnly ? 'checked' : ''} onchange="setSkillRouteOwnedOnly(this.checked)">
                <span>Owned only</span>
            </label>
        </div>`;
}

function setSkillRouteOwnedOnly(on) {
    S.fusion.skillRouteOwnedOnly = !!on;
    refreshSkillRouteResults();
}

function showMoreSkillRoutes() {
    S.fusion.skillRouteShown = (S.fusion.skillRouteShown || SKILL_ROUTE_PAGE) + SKILL_ROUTE_PAGE;
    refreshSkillRouteResults(true);
}

function refreshSkillRouteResults(keepShown) {
    const el = document.getElementById(isTablet() ? 'fusionRecipeContent' : 'skillRouteResults');
    if (!el || S.fusion.mode !== 'skillRoute') return;
    const color = SERIES.find(s => s.id === S.series)?.color || '#2196F3';
    el.innerHTML = renderSkillRouteResultsHtml(S.fusion.skillRouteTarget, S.fusion.skillRouteSkills || [], color, keepShown);
}

function skillListText(names) {
    return names.map(n => `<strong>${escHtml(n)}</strong>`).join(', ');
}

function renderSkillRouteCard(r, index, planned, color) {
    const pick = mask => planned.filter((_, i) => mask >> i & 1);
    const missing = new Set(r.missing);
    const part = p => {
        const at = sk => learnLevelText(S.fusion.personaMap[p.name]?.skills?.[sk] ?? 0);
        const notes = [
            ...pick(p.learns).map(sk => `learns <strong>${escHtml(sk)}</strong>, ${at(sk)}`),
            ...pick(p.carries).map(sk => `carries <strong>${escHtml(sk)}</strong> from an earlier step`)
        ];
        const tag = !p.carries && missing.has(p.name) ? ' <span class="route-missing">not registered</span>' : '';
        return `<li><strong style="color:var(--text)">${escHtml(p.name)}</strong>${notes.length ? ` (${notes.join('; ')})` : ''}${tag}</li>`;
    };
    const status = r.missing.length
        ? `<span class="route-missing">Missing: ${r.missing.map(escHtml).join(', ')}</span>`
        : `<span class="route-ready">${r.needsLevel ? 'All ingredients registered' : 'You can fuse this now'}</span>`;
    return `
        <div class="route-card-wrap">
            <div class="route-header" style="align-items:flex-start;gap:12px;font-size:.85rem">
                <span>${index + 1}. ${status}${r.needsLevel ? ` <span class="route-missing">Needs level ${r.needsLevel}</span>` : ''}</span>
                <span style="color:var(--text2);white-space:nowrap">${r.fusions} fusion${r.fusions === 1 ? '' : 's'}</span>
            </div>
            <div class="route-steps-flow">
                ${r.steps.map((s, i) => `
                    <div class="route-step-card"${i === r.steps.length - 1 ? ` style="border-color:${color}"` : ''}>
                        <div class="route-step-title">Step ${i + 1}: fuse ${escHtml(s.result)}</div>
                        <ul class="route-step-action route-step-parts">${s.parts.map(part).join('')}</ul>
                        <div class="route-step-action">${escHtml(s.result)} inherits ${skillListText(pick(s.passes))}.</div>
                    </div>`).join('')}
            </div>
            <div class="hint" style="margin-top:8px">Est. cost: ¥ ${r.cost.toLocaleString()} · Highest level: ${r.level}</div>
        </div>`;
}

function renderSkillRouteList(result, color, keepShown) {
    const { routes, planned, targetName } = result;
    if (!keepShown) S.fusion.skillRouteShown = SKILL_ROUTE_PAGE;
    if (!planned.length) return '';
    const empty = html => `<div class="empty-state" style="padding:24px;border:1px solid var(--hairline-strong);border-radius:8px;line-height:1.5">${html}</div>`;
    if (!routes.length) {
        const reasons = [];
        if (result.blocked.length) reasons.push(`${escHtml(targetName)} cannot inherit ${skillListText(result.blocked)} by fusion.`);
        if (result.unlearned.length) reasons.push(`No Persona here learns ${skillListText(result.unlearned)} by levelling, so fusion cannot pass it on.`);
        if (!reasons.length) reasons.push(`No route with up to one extra fusion per ingredient passes ${skillListText(planned)} to ${escHtml(targetName)}.`);
        return empty(reasons.join('<br>'));
    }

    const visible = S.fusion.skillRouteOwnedOnly ? routes.filter(r => !r.missing.length) : routes;
    if (!visible.length) {
        const tips = result.unlocks.map(u => `<li><strong style="color:var(--text)">${escHtml(u.name)}</strong>: ${u.count.toLocaleString()} route${u.count === 1 ? '' : 's'}</li>`).join('');
        return empty(`No route uses only your registered Personas.${tips
            ? `<div style="margin-top:8px">Registering one of these unlocks the most routes:</div><ul class="route-step-parts" style="display:inline-block;text-align:left">${tips}</ul>`
            : '<br>Every route needs at least two more Personas or a higher level.'}`);
    }

    const heading = r => r.needsLevel ? 'Above your level' : ['You can fuse this now', 'Missing one Persona', 'Missing two or more Personas'][r.group];
    const counts = {};
    visible.forEach(r => { counts[heading(r)] = (counts[heading(r)] || 0) + 1; });
    const shown = visible.slice(0, S.fusion.skillRouteShown);
    let last = '';
    return shown.map((r, i) => {
        const title = heading(r);
        const head = title === last ? '' : `<h3 class="fusion-count" style="padding:0;margin:8px 0;font-size:.95rem;font-weight:700;color:var(--text)">${title} (${counts[title].toLocaleString()})</h3>`;
        last = title;
        return head + renderSkillRouteCard(r, i, planned, color);
    }).join('') + (shown.length < visible.length
        ? `<button class="slot-action-btn" style="min-height:40px;width:100%" onclick="showMoreSkillRoutes()">Show more (${shown.length} of ${visible.length.toLocaleString()})</button>` : '');
}

function renderSkillRouteResultsHtml(skillRouteTarget, skills, color, keepShown) {
    const result = calcSkillInheritanceRoutes(skillRouteTarget, skills);
    if (!result) {
        return `
        <div class="empty-state" style="padding:24px;border:1px dashed var(--hairline-soft);border-radius:8px">
            <div style="font-weight:700;font-size:1rem;color:var(--text);margin-bottom:8px">Skill route planner</div>
            <div style="font-size:.85rem;color:var(--text2);line-height:1.5">
                Select a target Persona and one or more desired skills. Routes that use your registered Personas come first.
            </div>
        </div>`;
    }
    let html = `<div style="display:flex;flex-direction:column;gap:12px">`;

    if (result.naturalSkills.length) {
        html += `
        <div class="route-banner" style="border-color:#81C784">
            <div>
                <div class="route-banner-title" style="color:#81C784">Learned naturally</div>
                <div class="route-banner-desc">
                    <strong>${escHtml(skillRouteTarget)}</strong> already learns
                    ${result.naturalSkills.map(n => `<strong>${escHtml(n.skill)}</strong> (${n.atLevel})`).join(', ')}.
                </div>
            </div>
        </div>`;
    }

    const cards = Object.entries(result.itemizers);
    if (cards.length) {
        html += `
        <div class="route-banner" style="border-color:#FFD700">
            <div>
                <div class="route-banner-title" style="color:#FFD700">Velvet Room skill cards</div>
                <div class="route-banner-desc">
                    ${cards.map(([sk, list]) => `
                        <div><strong>${escHtml(sk)}</strong> card via: ${list.map(it => `<strong>${escHtml(it.name)}</strong>${it.isAlarm ? ' (Fusion Alarm)' : ''}`).join(', ')}</div>
                    `).join('')}
                </div>
            </div>
        </div>`;
    }

    if (result.neededSkills.length > result.planned.length) {
        html += `<div class="hint">Routes cover up to ${MAX_PLANNED_SKILLS} inherited skills. Not planned: ${skillListText(result.neededSkills.slice(result.planned.length))}.</div>`;
    }
    if (result.planned.length) {
        html += `<div class="hint">Skill elements are checked against each Persona's inheritance type. Skills without an element rule, such as passives, and the number of skills a fusion can pass on are not checked.</div>`;
    }
    html += `<div>${renderSkillRouteList(result, color, keepShown)}</div>`;
    return html + `</div>`;
}
