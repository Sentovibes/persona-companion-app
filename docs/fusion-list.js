/* ══════════════════════════════════════════════════════════════════════════════
   FUSION SHOPPING LIST. Several Personas you want, one list of what to get, buy and fuse, in order.
   Kept in step with FusionList.kt: tests/fusion-list-fixtures.json checks both.
══════════════════════════════════════════════════════════════════════════════ */
const FusionList = (() => {
    const MAX_TARGETS = 8;
    // A level that is too high or a link that is not maxed, then a Persona nobody can tell you how to get.
    // Both only end up in a list when there is no other way.
    const BLOCKED = 1e9, NOWHERE = 1e12;
    const price = level => 27 * level * level + 120 * level + 2000;
    // A fusion counts for more than buying its result: fusing the same Persona again and again to save
    // a little yen makes a list nobody wants to follow.
    const work = level => 15000 + price(level);
    const byText = (a, b) => a < b ? -1 : a > b ? 1 : 0;

    const STARTERS = { p3: 'Orpheus', p4: 'Izanagi', p5: 'Arsene' };
    /** Games whose list of places leaves nothing out. */
    const COMPLETE = new Set(['p3r', 'p5', 'p5r']);

    /** Where each Persona joins you: a shadow to negotiate with, or the first dungeon whose Shuffle Time has it. */
    function places(game, enemies, shuffle) {
        const out = {};
        const put = (name, text) => { if (name && !(name in out)) out[name] = text; };
        if (game === 'p5' || game === 'p5r') {
            enemies.filter(e => !e.isBoss && !e.isMiniBoss).forEach(e => put(e.persona_name, `${e.name}, ${e.area}`));
        } else if (game === 'p3r' || game === 'p4g') {
            (shuffle || []).forEach(d => (d.personas || []).forEach(p =>
                put(p.name, game === 'p4g' ? `${d.dungeon.split(' (')[0]} ${p.floor}` : d.dungeon)));
        }
        return out;
    }

    /** Dungeons whose name gives the story away, with the day they open. No Spoilers Mode hides them until then. */
    const LATE = {
        p4g: { 'Heaven': '11/6', 'Magatsu Inaba': '12/8', 'Yomotsu Hirasaka': '3/20' },
        p5: { "Shido's Palace": '11/25', 'Depths of Mementos': '12/24', 'Qliphoth': '12/24' },
        p5r: { 'Cruiser': '11/25', 'Depths': '12/24', 'Qliphoth': '12/24', 'Laboratory': '1/13' }
    };
    const lateDay = (game, place) => Object.entries(LATE[game] || {}).find(([name]) => place.includes(name))?.[1] || null;

    /** What a locked Persona asks for, in a few words: "Max the Death link". */
    function unlockText(unlock, linkWord) {
        const link = /^Maxed\s+(Social Link|Confidant|Teammate Link):\s*(.+?)\s+(?:Rank\s+10|Max Link)$/i.exec(unlock);
        if (link) return /^Teammate/i.test(link[1]) ? `Max ${link[2]}'s link` : `Max the ${link[2]} ${linkWord}`;
        const story = unlock.replace(/^[^:]*:\s*/, '');
        return /^Clear(ed)? /.test(story) ? story.replace(/^Cleared /, 'Clear ') : `Reach ${story.replace(/^Unlocked /, 'the ')}`;
    }

    /**
     * What the planner works on. personas: [{ name, level, special, locked }], recipes: name -> lists of
     * ingredients, places: name -> where to get it. [complete] when places leaves nothing out.
     */
    function prepare(personas, recipes, places, complete) {
        const list = [...personas].sort((a, b) => byText(a.name, b.name));
        const at = new Map(list.map((p, i) => [p.name, i]));
        const ways = list.map(p => (recipes[p.name] || []).map(r => [...r].sort(byText))
            .filter(r => r.every(n => at.has(n))).sort((a, b) => byText(a.join('|'), b.join('|'))).map(r => r.map(n => at.get(n))));
        // Going out to get a Persona. Without a known place it had better be an easy one.
        const getting = list.map(p => p.name in places ? 20000 + 2 * price(p.level)
            : complete || p.special || p.locked ? NOWHERE + price(p.level) : 40000 + 15 * price(p.level));
        return { list, at, ways, getting };
    }

    const fusing = (p, registered) => work(p.level) + (p.locked && !registered ? BLOCKED : 0);

    /** The best way to have one of each Persona, for a player at [cap] who has registered [owned]. */
    function solve(data, cap, owned) {
        const { list, ways, getting } = data;
        const high = list.map(p => p.level > cap ? BLOCKED : 0);
        const cost = list.map((p, i) => high[i] + (owned.has(i) ? price(p.level) : getting[i]));
        const start = [...cost], extra = list.map((p, i) => high[i] + fusing(p, owned.has(i)));
        const way = list.map(() => -1);
        for (let changed = true; changed;) {
            changed = false;
            for (let i = 0; i < list.length; i++) {
                for (const r of ways[i]) {
                    let sum = extra[i];
                    for (const k of r) sum += cost[k];
                    if (sum < cost[i]) { cost[i] = sum; changed = true; }
                }
            }
        }
        // Costs are settled, so the choice no longer depends on the order they were found in
        for (let i = 0; i < list.length; i++) {
            if (cost[i] < start[i]) way[i] = ways[i].findIndex(r => r.reduce((sum, k) => sum + cost[k], extra[i]) === cost[i]);
        }
        return { cost, way };
    }

    /** Adds the steps for one target to a plan. Everything obtained along the way is registered from then on. */
    function add(data, plan, target, cap) {
        const { list, ways, getting } = data, { cost, way } = solve(data, cap, plan.owned);
        const pay = n => { plan.weight += n; };
        const obtain = i => {
            const p = list[i], high = p.level > cap ? BLOCKED : 0;
            const registered = plan.owned.has(i);
            if (registered && (way[i] < 0 || price(p.level) + high <= cost[i])) {
                pay(price(p.level) + high);
                return ['buy', p.name];
            }
            if (way[i] < 0) {
                pay(high + getting[i]);
                plan.steps.push({ kind: 'get', name: p.name });
                plan.owned.add(i);
                return ['have', p.name];
            }
            const from = ways[i][way[i]].map(obtain);
            pay(high + fusing(p, registered));
            plan.steps.push({ kind: 'fuse', name: p.name, from });
            plan.owned.add(i);
            return ['have', p.name];
        };
        const [how] = obtain(target);
        if (how === 'buy') plan.steps.push({ kind: 'buy', name: list[target].name, target: true });
        else plan.steps[plan.steps.length - 1].target = true;
    }

    /** Every order of 0..n-1, the plainest first. */
    function orders(n) {
        const out = [], go = (rest, done) => {
            if (!rest.length) out.push(done);
            rest.forEach((x, i) => go(rest.filter((_, k) => k !== i), [...done, x]));
        };
        go([...Array(n).keys()], []);
        return out;
    }

    /**
     * The list for [targets]. [owned] are the registered Personas and [level] is the player's, 0 for not set.
     * A target above that level is planned for the day the player reaches it. [keep] are steps to add on to.
     */
    function build(data, targets, owned, level, keep = []) {
        const { list, at } = data;
        const wanted = [...new Set(targets)].filter(n => at.has(n)).slice(0, MAX_TARGETS)
            .map(n => ({ i: at.get(n), cap: Math.max(level || 0, list[at.get(n)].level), level: list[at.get(n)].level }))
            .sort((a, b) => a.cap - b.cap || a.level - b.level || a.i - b.i);
        const registered = [...owned, ...keep.map(s => s.name)].filter(n => at.has(n)).map(n => at.get(n));
        const fresh = () => ({ steps: [...keep], owned: new Set(registered), weight: 0 });
        const copy = p => ({ steps: [...p.steps], owned: new Set(p.owned), weight: p.weight });
        let best = null;
        if (wanted.length <= 4) {
            for (const order of orders(wanted.length)) {
                if (order.some((x, k) => k && wanted[order[k - 1]].cap > wanted[x].cap)) continue;
                const plan = fresh();
                order.forEach(x => add(data, plan, wanted[x].i, wanted[x].cap));
                if (!best || plan.weight < best.weight) best = plan;
            }
        } else {
            // Too many orders to try them all: always take the target that is cheapest next
            best = fresh();
            for (const left = [...wanted]; left.length;) {
                let pick = null;
                left.filter(w => w.cap === left[0].cap).forEach(w => {
                    const plan = copy(best);
                    add(data, plan, w.i, w.cap);
                    if (!pick || plan.weight < pick.plan.weight) pick = { plan, w };
                });
                best = pick.plan;
                left.splice(left.indexOf(pick.w), 1);
            }
        }
        return best ? best.steps : [];
    }

    /** What the list adds up to. [levelOf] gives a Persona's level. */
    function totals(steps, levelOf) {
        let yen = 0, buys = 0, room = 0, needs = 0;
        const gets = steps.filter(s => s.kind === 'get').length;
        // What you go out for comes first, so it sits in your stock until it is used
        let held = gets;
        steps.forEach(s => {
            needs = Math.max(needs, levelOf(s.name));
            const bought = s.kind === 'buy' ? [s.name] : (s.from || []).filter(([how]) => how === 'buy').map(([, n]) => n);
            bought.forEach(n => { yen += price(levelOf(n)); buys++; needs = Math.max(needs, levelOf(n)); });
            held += bought.length;
            room = Math.max(room, held);
            if (s.kind === 'fuse') held += 1 - s.from.length;
        });
        return { yen, buys, gets, fusions: steps.filter(s => s.kind === 'fuse').length, room, level: needs };
    }

    return { MAX_TARGETS, STARTERS, COMPLETE, price, places, lateDay, unlockText, prepare, solve, build, totals };
})();

/* ── The list on the Fusion page ────────────────────────────────────────────────
   Saved per game and playthrough on this device: { targets, steps, done, added, fresh }. done holds step numbers,
   added the Personas that ticking a step registered, so taking the tick back undoes that too. fresh is what a new
   list would have been when a Persona was added half way: once that changes, the list offers to update itself. */
const FUSION_LIST_KEY = 'fusion_lists';
const fusionListRun = () => { const r = PlaythroughStore.record(S.game); return r.slots?.find(s => s.id === r.active)?.run || 0; };
const fusionListId = () => `${skillLevelKey(S.game)}/${PlaythroughStore.record(S.game).active}`;

function readFusionList() {
    const raw = readJson(FUSION_LIST_KEY, {})?.[fusionListId()], map = S.fusion.personaMap || {};
    const names = v => Array.isArray(v) ? v.filter(n => typeof n === 'string' && map[n]) : [];
    const list = { targets: names(raw?.targets).slice(0, FusionList.MAX_TARGETS), steps: [], done: [], added: (raw?.run || 0) === fusionListRun() ? names(raw?.added) : [] };
    const good = s => s && map[s.name] && ['get', 'buy', 'fuse'].includes(s.kind)
        && (s.kind !== 'fuse' || Array.isArray(s.from) && s.from.length > 1 && s.from.every(f => Array.isArray(f) && map[f[1]]));
    // A list with a Persona that is hidden now (DLC turned off) is made again
    // So is one ticked before New Game+: its Personas may be gone
    if (Array.isArray(raw?.steps) && raw.steps.every(good) && (raw.run || 0) === fusionListRun()) {
        list.steps = raw.steps;
        if (Array.isArray(raw.fresh)) list.fresh = raw.fresh;
        list.done = [...new Set(Array.isArray(raw.done) ? raw.done : [])].filter(i => Number.isInteger(i) && i >= 0 && i < raw.steps.length);
    }
    return list;
}

function saveFusionList(list) {
    const all = readJson(FUSION_LIST_KEY, {}), out = all && typeof all === 'object' && !Array.isArray(all) ? all : {};
    if (list.targets.length) out[fusionListId()] = { ...list, run: fusionListRun() }; else delete out[fusionListId()];
    saveLocal(FUSION_LIST_KEY, JSON.stringify(out));
}

/* Not registered and behind a maxed link or a story event. DLC you turned on is yours. */
function fusionListLocked(p) {
    const arcana = requiredMaxArcana(p);
    return !!p.unlock && !/^Downloadable/.test(p.unlock) && !(arcana && isArcanaMaxed(arcana));
}

/* The open game's recipes and places in the planner's form, or null when something could not load. */
async function fusionListData() {
    const game = S.game, index = S.fusion, aigis = isAigisMode();
    const locked = Object.keys(index.personaMap).filter(n => fusionListLocked(index.personaMap[n])).join('|');
    if (index.listData?.index === index.personaMap && index.listData.locked === locked) return index.listData;
    const [enemies, nego, threeWay] = await Promise.all([
        game.startsWith('p5') ? ensureGameEnemiesLoaded(game) : [],
        ensureNegotiationLoaded(),
        TRIANGLE_GAMES.has(game) ? fetch('./data/fusion-charts/three-way.json').then(r => r.ok ? r.json() : null).catch(() => null) : {}
    ]);
    if (!enemies || !nego || !threeWay || S.game !== game || S.fusion.personaMap !== index.personaMap) return null;
    const recipes = {};
    for (const name in index.personaMap) {
        recipes[name] = [...calcFusionRecipes(name).map(r => r.map(p => p.name)), ...(threeWay[game]?.[name] || [])];
    }
    // Episode Aigis has its own dungeons and starts you off with other Personas
    const places = aigis ? {} : FusionList.places(game, enemies, nego[game.slice(0, 2)]?.dungeon_personas);
    const list = Object.entries(index.personaMap).map(([name, p]) =>
        ({ name, level: fusionLevel(p), special: !!index.specialData[name], locked: fusionListLocked(p) }));
    index.listData = {
        index: index.personaMap, locked, places,
        starter: aigis ? null : FusionList.STARTERS[game.slice(0, 2)],
        data: FusionList.prepare(list, recipes, places, !aigis && FusionList.COMPLETE.has(game))
    };
    return index.listData;
}

function fusionListOwned(it, without = []) {
    const skip = new Set(without);
    return Object.keys(S.fusion.personaMap).filter(n => n === it.starter || isPersonaOwned(S.game, n) && !skip.has(n));
}

/* The last few plans are kept: ticking a step asks for the same one again. */
function planFusionList(it, targets, without, keep) {
    const owned = fusionListOwned(it, without), level = skillPlannerLevel(S.game);
    const key = JSON.stringify([targets, owned, level, keep || 0]);
    const memo = it.plans || (it.plans = new Map());
    if (!memo.has(key)) {
        if (memo.size >= 4) memo.delete(memo.keys().next().value);
        memo.set(key, JSON.stringify(FusionList.build(it.data, targets, owned, level, keep)));
    }
    return JSON.parse(memo.get(key));
}

/* A new list from today's compendium and level. Targets already made are left out. */
async function remakeFusionList(targets) {
    const it = await fusionListData();
    if (!it) return renderFusionList();
    const list = readFusionList(), made = new Set(list.done.map(i => list.steps[i]).filter(s => s.target).map(s => s.name));
    const left = (targets || list.targets).filter(n => !made.has(n));
    saveFusionList({ targets: left, steps: planFusionList(it, left), done: [], added: [] });
    renderFusionList();
}

async function addToFusionList(name) {
    const list = readFusionList();
    S.fusion.query = '';
    S.fusion.adding = false;
    syncHash();
    if (list.targets.includes(name)) return renderFusionList();
    if (list.targets.length >= FusionList.MAX_TARGETS) { alert(`A list holds up to ${FusionList.MAX_TARGETS} Personas. Finish or remove one first.`); return renderFusionList(); }
    const targets = [...list.targets, name];
    // With steps ticked off, the new one goes at the end so nothing you did moves
    if (!list.done.length) return remakeFusionList(targets);
    const it = await fusionListData();
    if (it) saveFusionList({ ...list, targets, steps: planFusionList(it, [name], [], list.steps), fresh: planFusionList(it, targets, list.added) });
    renderFusionList();
}

function toggleFusionListStep(i) {
    const list = readFusionList(), step = list.steps[i];
    if (!step) return;
    const undo = list.done.includes(i), owned = isPersonaOwned(S.game, step.name);
    list.done = undo ? list.done.filter(x => x !== i) : [...list.done, i];
    if (step.kind !== 'buy' && !undo && !owned) {
        toggleOwnedPersona(step.name);
        list.added = [...list.added, step.name];
    } else if (undo && owned && list.added.includes(step.name) && !list.done.some(x => list.steps[x].name === step.name)) {
        toggleOwnedPersona(step.name);
        list.added = list.added.filter(n => n !== step.name);
    }
    saveFusionList(list);
    renderFusionList().then(() => document.querySelector(`[data-list-step="${i}"]`)?.focus({ preventScroll: true }));
}

function setFusionListLevel(value) {
    setSkillPlannerLevel(value);
    return readFusionList().done.length ? renderFusionList() : remakeFusionList();
}

const yenText = n => `¥${n.toLocaleString('en-US')}`;

function fusionListStepHtml(list, i, numbers, level) {
    const s = list.steps[i], p = S.fusion.personaMap[s.name], done = list.done.includes(i);
    const facts = `${escHtml(fusionArcana(p))}, Lv ${fusionLevel(p)}`;
    const title = s.kind === 'fuse' ? `${numbers.get(i)}. Fuse ${s.name}` : s.kind === 'buy' ? `${numbers.get(i)}. Buy ${s.name}` : s.name;
    const notes = [
        s.kind === 'fuse' && fusionListLocked(p) && !list.added.includes(s.name) && !isPersonaOwned(S.game, s.name)
            ? `To unlock it: ${FusionList.unlockText(p.unlock, S.game.startsWith('p5') ? 'confidant' : 'link')}` : '',
        level && fusionLevel(p) > level ? `Needs level ${fusionLevel(p)}` : ''
    ].filter(Boolean);
    const madeAt = n => { for (let k = i - 1; k >= 0; k--) if (list.steps[k].name === n && list.steps[k].kind !== 'buy') return k; return -1; };
    const part = ([how, n]) => {
        if (how === 'buy') return `<li>Buy <strong>${escHtml(n)}</strong>, ${yenText(FusionList.price(fusionLevel(S.fusion.personaMap[n])))}</li>`;
        const at = madeAt(n);
        return `<li><strong>${escHtml(n)}</strong>, ${numbers.has(at) ? `from step ${numbers.get(at)}` : 'the one you got'}</li>`;
    };
    const place = S.fusion.listData?.places[s.name];
    const late = place && isSpoilerNow(S.settings.noSpoilersMode, !!FusionList.lateDay(S.game, place), FusionList.lateDay(S.game, place), S.currentDays[S.game]);
    const where = late ? `${S.game.startsWith('p5') ? `Negotiate with ${place.split(',')[0]}` : 'Shuffle Time'}, place hidden by No Spoilers Mode`
        : place ? `${S.game.startsWith('p5') ? 'Negotiate with' : 'Shuffle Time,'} ${place}`
        : S.game.startsWith('p5') ? 'Place not known' : 'Shuffle Time, floor not known';
    const body = s.kind === 'fuse' ? `<ul class="list-parts">${s.from.map(part).join('')}</ul>`
        : s.kind === 'buy' ? `<p class="hint">Already registered. ${yenText(FusionList.price(fusionLevel(p)))}</p>`
        : `<p class="hint">${escHtml(where)}</p>`;
    return `<li class="list-step${done ? ' done' : ''}">
        <button type="button" class="dungeon-check" role="checkbox" aria-checked="${done}" data-list-step="${i}" aria-label="${escHtml(title)}" onclick="toggleFusionListStep(${i})">${done ? '✓' : ''}</button>
        <div><button type="button" class="tree-name" onclick="jumpToPersona('${esc(s.name)}')"><strong>${escHtml(title)}</strong> <span>${facts}</span></button>
            ${s.target ? '<span class="party-tag list-wanted">On your list</span>' : ''}
            ${done ? '' : body}${done ? '' : notes.map(n => `<p class="list-note">${escHtml(n)}</p>`).join('')}</div></li>`;
}

function fusionListHtml(it, list) {
    const level = skillPlannerLevel(S.game), levelOf = n => fusionLevel(S.fusion.personaMap[n]);
    const sum = FusionList.totals(list.steps, levelOf), all = list.steps.map((s, i) => i);
    const gets = all.filter(i => list.steps[i].kind === 'get'), rest = all.filter(i => list.steps[i].kind !== 'get');
    const numbers = new Map(rest.map((i, n) => [i, n + 1])), left = all.length - list.done.length;
    const same = !list.done.length || JSON.stringify(planFusionList(it, list.targets, list.added)) === JSON.stringify(list.fresh || list.steps);
    const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
    const totals = [
        sum.buys ? `Buy ${sum.buys} for about ${yenText(sum.yen)}` : '', sum.gets ? `get ${sum.gets} yourself` : '',
        sum.fusions ? many(sum.fusions, 'fusion', 'fusions') : ''
    ].filter(Boolean).join(', ');
    const none = !fusionListOwned(it).some(n => n !== it.starter);
    const steps = ids => `<ol class="list-steps">${ids.map(i => fusionListStepHtml(list, i, numbers, level)).join('')}</ol>`;
    return `<div class="fusion-tree fusion-list">
        <div class="tree-head"><div><h2>Shopping list</h2><p>${escHtml(totals.charAt(0).toUpperCase() + totals.slice(1))}.</p></div>
            <button type="button" class="btn-quiet" onclick="clearFusionList()">Clear</button></div>
        <ul class="list-targets" aria-label="Personas you want">${list.targets.map(n => `<li>
            <button type="button" onclick="selectTreeTarget('${esc(n)}')" title="See its fusion tree">${escHtml(n)}</button>
            <button type="button" aria-label="Remove ${escHtml(n)}" onclick="removeFromFusionList('${esc(n)}')">✕</button></li>`).join('')}
            ${isTablet() || list.targets.length >= FusionList.MAX_TARGETS ? '' : '<li class="list-add"><button type="button" onclick="pickForFusionList()">+ Add</button></li>'}</ul>
        <div class="boss-plan-level">
            <label for="fusionListLevel">Your level</label>
            <input id="fusionListLevel" type="number" inputmode="numeric" min="1" max="99" placeholder="Any" value="${level || ''}" onchange="setFusionListLevel(this.value)">
            <span class="hint">${level && sum.level > level ? `You need level ${sum.level} for all of it.` : `Room for ${sum.room} at once.`}</span>
        </div>
        ${none ? '<p class="hint list-tip">You haven\'t marked any registered Personas for this game. Mark yours in the Persona list and this gets much shorter.</p>' : ''}
        ${!same ? `<div class="list-stale"><p>Your level or compendium changed since you started this list.</p>
            <button type="button" class="btn-quiet" onclick="remakeFusionList()">Update the list</button></div>` : ''}
        ${left ? '' : '<div class="list-stale"><p><strong>All done.</strong> Everything on this list is yours.</p></div>'}
        ${gets.length ? `<h3 class="dungeon-label">Get these first</h3>${steps(gets)}` : ''}
        ${rest.length ? `<h3 class="dungeon-label">${sum.fusions ? 'Then buy and fuse in this order' : 'Buy from the compendium'}</h3>${steps(rest)}` : ''}
        <p class="hint">Prices are estimated from level. Ticking a step also marks that Persona as registered.${S.game.startsWith('p5') ? ' Once a Palace is gone, look for its Shadows in Mementos.' : ''}</p>
    </div>`;
}

/* On a phone the list takes the place of the picker, so adding another Persona swaps them. */
function pickForFusionList() {
    S.fusion.adding = true;
    return renderFusionList().then(() => document.getElementById('fusionSearch')?.focus());
}
function showFusionList() {
    S.fusion.adding = false;
    S.fusion.query = '';
    return renderFusionList();
}

function removeFromFusionList(name) { return remakeFusionList(readFusionList().targets.filter(n => n !== name)); }
function clearFusionList() {
    if (readFusionList().done.length && !confirm('Clear this list? Personas you ticked stay registered.')) return;
    saveFusionList({ targets: [], steps: [], done: [], added: [] });
    renderFusionList();
}

/* The list beside the picker on wide screens. On a phone the picker shows while the list is empty or you search. */
async function renderFusionList() {
    const color = SERIES.find(s => s.id === S.series)?.color || '#2196F3', game = S.game;
    const placeholder = document.getElementById('fusionDetailPlaceholder'), pane = document.getElementById('fusionDetailContent');
    let list = readFusionList();
    const picking = !list.targets.length || S.fusion.query || S.fusion.adding;
    if (isTablet() || picking) renderFusionPersonaList(color);
    if (!list.targets.length) {
        if (placeholder) placeholder.style.display = '';
        if (pane) { pane.style.display = 'none'; document.getElementById('fusionRecipeContent').innerHTML = ''; }
        return;
    }
    const search = document.getElementById('fusionSearch');
    search.value = S.fusion.query || '';
    document.getElementById('fusionSearchClear').style.display = search.value ? 'block' : 'none';
    if (!S.fusion.listData && !isTablet() && !picking) {
        document.getElementById('fusionContent').innerHTML = '<div class="loading-wrap"><div class="spinner"></div><div>Working out your list…</div></div>';
    }
    const it = await fusionListData();
    if (S.game !== game || S.fusion.mode !== 'tree' || S.fusion.tree?.target) return;
    if (it && !list.done.length) {
        // Nothing ticked yet, so the list just follows your compendium and level
        list = { targets: list.targets, steps: planFusionList(it, list.targets), done: [], added: [] };
        saveFusionList(list);
    }
    const html = it ? fusionListHtml(it, list)
        : '<div class="empty-state">The list could not load. Check your connection, then open this tab again.</div>';
    if (isTablet()) {
        placeholder.style.display = 'none';
        pane.style.display = 'flex';
        // The pane's close button would have nothing to close
        pane.classList.add('is-list');
        document.getElementById('fusionDetailTitle').textContent = 'Shopping list';
        document.getElementById('fusionRecipeContent').innerHTML = html;
    } else if (!picking) {
        document.getElementById('fusionContent').innerHTML = html;
    }
}
