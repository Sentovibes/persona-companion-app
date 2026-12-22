/* Dungeon guides: Palaces, Mementos, the TV world and Tartarus.
   The rules in DungeonGuide are kept in step with DungeonGuide.kt through tests/dungeon-fixtures.json.
   Loaded after app.js and planner.js. */
const DungeonGuide = (() => {
    /* What fights here, lowest level first. `area` in the enemy files names the places, split by " / ". */
    const lives = (dungeon, area) => area.split(' / ').some(part => (dungeon.areaMatch || []).some(a => part.startsWith(a)))
        && !(dungeon.areaExcept || []).some(a => area.includes(a));

    function foes(dungeon, enemies) {
        const here = enemies.filter(e => lives(dungeon, String(e.area || '')))
            .sort((a, b) => (a.level || 0) - (b.level || 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        return {
            bosses: here.filter(e => e.isBoss),
            minis: here.filter(e => e.isMiniBoss && !e.isBoss),
            shadows: here.filter(e => !e.isBoss && !e.isMiniBoss)
        };
    }

    /* Elements that hit the most ordinary enemies here, with how many are weak to each. */
    function bestElements(shadows, weaknessesOf) {
        const count = new Map();
        for (const e of shadows) for (const el of weaknessesOf(e)) count.set(el, (count.get(el) || 0) + 1);
        return [...count].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([element, weak]) => ({ element, weak }));
    }

    /* Where the saved day stands: before it opens, open now, or past the deadline. Empty when that is unknown. */
    function status(dungeon, today) {
        const at = DayPlanner.ordinal(today), opens = DayPlanner.ordinal(dungeon.opens), ends = DayPlanner.ordinal(dungeon.deadline);
        if (at === null || opens === null) return '';
        const days = n => `${n} ${n === 1 ? 'day' : 'days'}`;
        if (at < opens) return `Opens in ${days(opens - at)}`;
        if (ends === null) return 'Open now';
        if (at > ends) return 'Deadline passed';
        return at === ends ? 'Open now, last day' : `Open now, ${days(ends - at)} left`;
    }

    /* "Elec hits 5 of 14 enemies, Wind 4" */
    function bestText(best, total) {
        return best.map((b, i) => i ? `${b.element} ${b.weak}` : `${b.element} hits ${b.weak} of ${total} enemies`).join(', ');
    }

    /* A fight with several parts or forms often has its weaknesses there and none of its own. */
    function weakText(enemy, weaknessesOf) {
        const weak = weaknessesOf(enemy);
        if (weak.length) return `Weak to ${weak.join(', ')}`;
        return [...(enemy.phases || []), ...(enemy.parts || [])].some(x => weaknessesOf(x).length) ? 'Weakness varies' : 'No weakness';
    }

    /* Elements the most enemies attack with. */
    function attackElements(shadows, elementsOf) {
        const count = new Map();
        for (const e of shadows) for (const el of new Set(elementsOf(e))) count.set(el, (count.get(el) || 0) + 1);
        return [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([element]) => element);
    }

    /* What to plan a team for: the elements that hit most enemies, and the two they use most. */
    function fight(best, attacks) {
        return { weaknesses: best.map(b => b.element), attacks: attacks.slice(0, 2), blocked: {} };
    }

    /* The day to plan the team for: the saved day while the dungeon is open, else the day it opens. */
    function planDay(dungeon, today) {
        const at = DayPlanner.ordinal(today), opens = DayPlanner.ordinal(dungeon.opens), ends = DayPlanner.ordinal(dungeon.deadline);
        if (at === null) return dungeon.opens || null;
        if (opens === null) return today;
        return at >= opens && (ends === null || at <= ends) ? today : dungeon.opens;
    }

    /* A level in the middle of the dungeon, for players who have not saved theirs. */
    const middleLevel = d => Math.floor(((d.levelMin || 99) + (d.levelMax || 99) + 1) / 2);

    const slug = text => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    /* How a finished area is saved, the same on Android: p5r|kamoshida-s-palace|central-hall-2f */
    const stepKey = (gameId, dungeon, step) => `${gameId}|${slug(dungeon.name)}|${slug(step.title)}`;

    /* Which enemies live on the floors of one step. Empty for steps without floors. */
    function stepShadows(dungeon, step, shadows) {
        if (!step.floors && !step.zone) return [];
        const [from, to] = step.floors || [];
        const onFloors = part => part.split(/,\s*(?=[A-Z][a-z]{2,})/).some(zone => (!step.zone || zone.startsWith(step.zone))
            && (!step.floors || [...zone.matchAll(/(\d+)(?:-(\d+))?/g)].some(m => Number(m[1]) <= to && Number(m[2] || m[1]) >= from)));
        return shadows.filter(e => String(e.area || '').split(' / ')
            .some(part => (dungeon.areaMatch || []).some(a => part.startsWith(a)) && onFloors(part)));
    }

    /* The enemy a fight means. A guardian often shares its name with an ordinary enemy of later floors. */
    function fightEnemy(dungeon, step, name, enemies) {
        const known = enemies.filter(e => e.name === name), here = known.filter(e => lives(dungeon, String(e.area || '')));
        const list = here.length ? here : known, onFloors = stepShadows(dungeon, step, list), door = step.title.includes('Monad Door');
        const rank = e => (String(e.area).includes('Monad Door') === door ? 0 : 4) + (onFloors.includes(e) ? 0 : 2) + (e.isBoss || e.isMiniBoss ? 0 : 1);
        return list.map((e, i) => [rank(e), e.level || 0, i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])[0]?.[3] || null;
    }

    /* Everything to pick up, with the area it is in. */
    const allLoot = dungeon => [
        ...dungeon.steps.flatMap(s => (s.loot || []).map(x => ({ ...x, step: s.title }))),
        ...(dungeon.loot || []).map(x => ({ ...x, step: '' }))
    ];

    /* The dungeon to go on with on a day: open and not finished, the nearest deadline first, else the newest. */
    function current(gameId, dungeons, today, ticks) {
        const at = DayPlanner.ordinal(today);
        if (at === null) return null;
        const list = [];
        for (const d of dungeons) {
            const opens = DayPlanner.ordinal(d.opens), ends = DayPlanner.ordinal(d.deadline);
            if (d.aigis || d.answer || opens === null || at < opens || (ends !== null && at > ends)) continue;
            const left = d.steps.filter(s => !ticks.has(stepKey(gameId, d, s)));
            if (left.length) list.push({ dungeon: d, opens, ends, total: d.steps.length, done: d.steps.length - left.length, next: left[0].title });
        }
        list.sort((a, b) => (a.ends === null) - (b.ends === null) || (a.ends ?? 0) - (b.ends ?? 0) || b.opens - a.opens);
        if (!list.length) return null;
        const { dungeon, ends, total, done, next } = list[0];
        return { dungeon, total, done, next, daysLeft: ends === null ? null : ends - at };
    }

    return { foes, bestElements, bestText, status, weakText, attackElements, fight, planDay, middleLevel, slug, stepKey, stepShadows, fightEnemy, allLoot, current };
})();

/* open: the areas shown open, by position. team: whether "Who to bring" is open. */
const dungeonView = { game: '', name: '', open: new Set(), team: false };

function hidesDungeon(gameId, d) {
    return isSpoilerNow(S.settings.noSpoilersMode, d.spoiler === true, d.opens, S.currentDays[gameId]) && !isRevealed(gameId, 'dungeon|' + d.name);
}

function dungeonFacts(d) {
    return [
        d.opens ? (d.deadline === d.opens ? `${d.opens} only` : d.deadline ? `${d.opens} to ${d.deadline}` : `From ${d.opens}`) : '',
        d.levelMin ? `Level ${d.levelMin} to ${d.levelMax}` : ''
    ].filter(Boolean).join(', ');
}

async function loadDungeons(gameId) {
    S.guidesData.dungeons = S.guidesData.dungeons || {};
    if (!S.guidesData.dungeons[gameId]) {
        const r = await fetch(`./data/dungeons/${gameId}.json`);
        if (!r.ok) throw new Error(r.statusText);
        S.guidesData.dungeons[gameId] = await r.json();
    }
    return S.guidesData.dungeons[gameId];
}

async function renderDungeonGuides(container, color) {
    const gameId = S.game;
    try {
        await loadDungeons(gameId);
        await Promise.all([ensureGameEnemiesLoaded(gameId), bossSkillElements(gameId)]);
    } catch (e) {
        container.innerHTML = `<div class="empty-state">Failed to load the dungeon guides: ${escHtml(e.message)}</div>`;
        return;
    }
    if (S.game !== gameId || S.guideTab !== 'dungeon') return;
    const list = S.guidesData.dungeons[gameId].filter(d => !d.aigis || S.settings.showEpisodeAigis);
    const open = dungeonView.game === gameId && list.find(d => d.name === dungeonView.name && !hidesDungeon(gameId, d));
    container.innerHTML = open ? dungeonHtml(open, gameId, color) : dungeonListHtml(list, gameId, color);
    if (open && dungeonView.team) renderDungeonTeam();
}

function dungeonListHtml(list, gameId, color) {
    const row = d => {
        if (hidesDungeon(gameId, d)) return `
            <button type="button" class="section-card dungeon-row" onclick="revealDungeon('${esc(d.name)}')">
                <strong>Hidden dungeon</strong><span class="party-role">It comes later in the story. Tap to reveal it.</span></button>`;
        const status = DungeonGuide.status(d, S.currentDays[gameId]), done = dungeonDoneCount(gameId, d);
        const line = [status, done ? `${done} of ${d.steps.length} areas done` : ''].filter(Boolean).join('. ');
        return `
            <button type="button" class="section-card dungeon-row" ${status.startsWith('Open now') ? `style="border-color:${color}"` : ''} onclick="openDungeon('${esc(d.name)}')">
                <strong>${escHtml(d.name)}</strong><span class="party-role">${escHtml(dungeonFacts(d) || d.floors || '')}</span>
                ${line ? `<span class="dungeon-status">${escHtml(line)}</span>` : ''}</button>`;
    };
    const group = (title, items) => items.length ? `${title ? `<h2 class="section-title dungeon-group">${title}</h2>` : ''}<div class="dungeon-list">${items.map(row).join('')}</div>` : '';
    const main = list.filter(d => !d.aigis && !d.answer);
    return group('', main) + group('Episode Aigis', list.filter(d => d.aigis)) + group('The Answer', list.filter(d => d.answer));
}

const DUNGEON_LOOT = { chest: 'Chest', locked: 'Locked chest', seed: 'Will Seed', key: 'Needed', item: 'Item' };

const dungeonWeak = gameId => e => Object.entries(bossEnemyAffinities(gameId, e.resists)).filter(([, v]) => v === 'Wk').map(([k]) => k);
const dungeonStepDone = (gameId, d, s) => S.dungeonSteps.has(DungeonGuide.stepKey(gameId, d, s));
const dungeonDoneCount = (gameId, d) => d.steps.filter(s => dungeonStepDone(gameId, d, s)).length;

/* The area to show open: the first one not done yet. */
function dungeonNextStep(gameId, d) {
    return d.steps.findIndex(s => !dungeonStepDone(gameId, d, s));
}

function dungeonFoeHtml(gameId, e, tip) {
    if ((e.isBoss || e.isMiniBoss) && hidesBoss(gameId, e.name) && !isRevealed(gameId, 'boss|' + e.name)) {
        return `<button type="button" class="dungeon-foe" onclick="revealDungeonBoss('${esc(e.name)}')"><strong>Hidden boss</strong><span>Tap to reveal</span></button>`;
    }
    const only = /\(Rain\)/.test(e.area) ? ' Only when it rains.' : /\(Rare\)/.test(e.area) ? ' Rare.' : '';
    const persona = e.persona_name && e.persona_name !== e.name ? `Persona: ${e.persona_name}. ` : '';
    return `<button type="button" class="dungeon-foe" onclick="openDungeonFoe('${esc(e.name)}', '${esc(e.area || '')}')">
        <strong>${escHtml(e.name)}</strong><span>${escHtml(`${persona}Lv ${e.level || '?'}. ${DungeonGuide.weakText(e, dungeonWeak(gameId))}.${only}`)}</span>
        ${tip ? `<span class="dungeon-tip">${escHtml(tip)}</span>` : ''}</button>`;
}

function dungeonLootHtml(list, withStep) {
    return `<ul class="dungeon-items">${list.map(x => `<li><strong>${escHtml(x.what)}</strong> <span class="party-tag">${DUNGEON_LOOT[x.kind] || 'Item'}</span>
        <br>${escHtml(x.where)}${withStep && x.step ? ` <span class="party-role">(${escHtml(x.step)})</span>` : ''}${x.note ? `<br><span class="party-role">${escHtml(x.note)}</span>` : ''}</li>`).join('')}</ul>`;
}

function dungeonStepHtml(d, s, i, enemies, shadows, gameId, color) {
    const done = dungeonStepDone(gameId, d, s), open = dungeonView.open.has(i);
    const foes = (s.fights || []).map(f => ({ tip: f.tip, enemy: DungeonGuide.fightEnemy(d, s, f.enemy, enemies) })).filter(f => f.enemy);
    const here = DungeonGuide.stepShadows(d, s, shadows);
    const best = DungeonGuide.bestElements(here, dungeonWeak(gameId));
    const count = (n, one, many) => n ? `${n} ${n === 1 ? one : many}` : '';
    const facts = [
        foes.some(f => f.enemy.isBoss) ? 'Boss' : foes.some(f => f.enemy.isMiniBoss) ? 'Mini-boss' : '',
        count(s.puzzles?.length, 'puzzle', 'puzzles'), count(s.loot?.length, 'item', 'items'), s.rest ? 'rest point' : ''
    ].filter(Boolean).join(', ');
    const label = text => `<h4 class="dungeon-label">${text}</h4>`;
    return `<li class="dungeon-step${done ? ' done' : ''}" id="dungeonStep-${i}">
        <div class="dungeon-step-head">
            <button type="button" class="dungeon-check" role="checkbox" aria-checked="${done}" aria-label="${escHtml(s.title)} done" onclick="toggleDungeonStep(${i})" ${done ? `style="background:${color};border-color:${color}"` : ''}>${done ? '✓' : ''}</button>
            <h3><button type="button" class="dungeon-step-title" aria-expanded="${open}" onclick="openDungeonStep(${i})">
                <span><strong>${escHtml(s.title)}</strong>${facts ? `<span class="party-role">${escHtml(facts[0].toUpperCase() + facts.slice(1))}</span>` : ''}</span>
                <span class="dungeon-sign" aria-hidden="true">${open ? '−' : '+'}</span></button></h3>
        </div>
        ${open ? `<div class="dungeon-step-body">
            <ul class="dungeon-do">${s.do.map(t => `<li>${escHtml(t)}</li>`).join('')}</ul>
            ${(s.puzzles || []).map(p => `<details class="dungeon-puzzle"><summary>Puzzle: ${escHtml(p.where)}</summary><ol class="dungeon-do">${p.answer.map(t => `<li>${escHtml(t)}</li>`).join('')}</ol></details>`).join('')}
            ${foes.length ? `${label('Fights')}<div class="dungeon-foes">${foes.map(f => dungeonFoeHtml(gameId, f.enemy, f.tip)).join('')}</div>` : ''}
            ${s.loot?.length ? label('Pick up') + dungeonLootHtml(s.loot) : ''}
            ${s.rest ? `${label('Rest point')}<p class="party-text">${escHtml(s.rest)}</p>` : ''}
            ${here.length ? `<details class="dungeon-puzzle"><summary>${here.length} ${here.length === 1 ? 'enemy' : 'enemies'} on ${s.floors ? 'these floors' : 'this path'}${best.length ? `. ${escHtml(best[0].element)} hits ${best[0].weak}` : ''}</summary><div class="dungeon-foes">${here.map(e => dungeonFoeHtml(gameId, e)).join('')}</div></details>` : ''}
            <button type="button" class="btn-quiet dungeon-done" onclick="toggleDungeonStep(${i})">${done ? 'Not done yet' : i + 1 < d.steps.length ? 'Done, next area' : 'Done'}</button>
        </div>` : ''}
    </li>`;
}

function dungeonHtml(d, gameId, color) {
    const enemies = S.rawData[`enemies_${gameId}`] || [];
    const { bosses, minis, shadows } = DungeonGuide.foes(d, enemies);
    const skillEl = S.rawData[`bossSkillEl_${gameId}`] || {};
    const best = DungeonGuide.bestElements(shadows, dungeonWeak(gameId));
    const attacks = DungeonGuide.attackElements(shadows, e => (e.skills || []).map(sk => bossNormalizeElement(gameId, skillEl[sk])).filter(Boolean));
    const status = DungeonGuide.status(d, S.currentDays[gameId]);
    const done = dungeonDoneCount(gameId, d), total = d.steps.length, level = skillPlannerLevel(gameId);
    const inSteps = new Set(d.steps.flatMap(s => (s.fights || []).map(f => DungeonGuide.fightEnemy(d, s, f.enemy, enemies))));
    const others = [...bosses, ...minis].filter(e => !inSteps.has(e));
    const loot = DungeonGuide.allLoot(d);
    const card = (title, body) => body ? `<section class="section-card"><h2 class="section-title">${title}</h2>${body}</section>` : '';
    const line = (name, text) => text ? `<p class="party-text"><strong>${name}:</strong> ${escHtml(text)}</p>` : '';
    const fold = (title, body) => `<details class="section-card dungeon-puzzle"><summary>${title}</summary>${body}</details>`;
    const foes = list => `<div class="dungeon-foes">${list.map(e => dungeonFoeHtml(gameId, e)).join('')}</div>`;
    const levelText = !d.levelMin ? '' : `${d.levelMin} to ${d.levelMax}.${!level ? '' : level < d.levelMin ? ` You are ${level}, so level up or fuse first.` : ` You are ${level}, that is enough to start.`}`;
    // Episode Aigis and The Answer have their own party and compendium
    const canPlan = !d.aigis && !d.answer && best.length > 0;
    const allOpen = dungeonView.open.size === total;
    return `<div class="dungeon">
        <button type="button" class="btn-quiet dungeon-back" onclick="openDungeon('')">All dungeons</button>
        <section class="section-card" style="border-color:${color}">
            <h2 class="dungeon-name">${escHtml(d.name)}</h2>
            <p class="party-note">${escHtml([dungeonFacts(d), status].filter(Boolean).join('. '))}</p>
            ${d.floors ? `<p class="party-note">${escHtml(d.floors)}</p>` : ''}
            ${d.summary ? `<p class="party-text">${escHtml(d.summary)}</p>` : ''}
            <div class="dungeon-progress" role="img" aria-label="${done} of ${total} areas done"><span style="width:${Math.round(done / total * 100)}%;background:${color}"></span></div>
            <p class="party-note">${done} of ${total} areas done${done ? ` <button type="button" class="dungeon-link" onclick="clearDungeonSteps()">Start over</button>` : ''}</p>
        </section>
        ${card('Before you go', `
            ${line('Plan', d.plan)}
            ${line('Level', levelText)}
            ${line('Best elements', DungeonGuide.bestText(best, shadows.length))}
            ${line('They attack with', attacks.join(', '))}
            ${d.bring?.length ? `<p class="party-text"><strong>Bring:</strong></p><ul class="dungeon-do">${d.bring.map(t => `<li>${escHtml(t)}</li>`).join('')}</ul>` : ''}
            ${canPlan ? `<button type="button" class="btn-quiet dungeon-done" aria-expanded="${dungeonView.team}" onclick="toggleDungeonTeam()">${dungeonView.team ? 'Hide team' : 'Who to bring'}</button><div id="dungeonTeam" ${dungeonView.team ? '' : 'hidden'}></div>` : ''}`)}
        <section class="section-card">
            <div class="dungeon-walk-head"><h2 class="section-title">Walkthrough</h2>
                <button type="button" class="dungeon-link" onclick="openAllDungeonSteps(${!allOpen})">${allOpen ? 'Close all' : 'Open all'}</button></div>
            <ol class="dungeon-steps">${d.steps.map((s, i) => dungeonStepHtml(d, s, i, enemies, shadows, gameId, color)).join('')}</ol>
        </section>
        ${d.loot?.length ? card('Found anywhere here', dungeonLootHtml(d.loot)) : ''}
        ${others.length ? card('Other strong enemies', foes(others)) : ''}
        ${d.tips?.length ? card('Tips', `<ul class="dungeon-do">${d.tips.map(t => `<li>${escHtml(t)}</li>`).join('')}</ul>`) : ''}
        ${loot.length > (d.loot || []).length ? fold(`Everything to pick up (${loot.length})`, dungeonLootHtml(loot, true)) : ''}
        ${shadows.length ? fold(`Enemies here (${shadows.length})`, foes(shadows)) : ''}
    </div>`;
}

/* ── The open dungeon ──────────────────────────────────────────────────────── */
function openDungeonData() {
    const list = S.guidesData.dungeons?.[S.game] || [];
    return dungeonView.game === S.game ? list.find(d => d.name === dungeonView.name) || null : null;
}

function openDungeon(name) {
    dungeonView.game = S.game;
    dungeonView.name = name;
    dungeonView.team = false;
    const d = openDungeonData(), next = d ? dungeonNextStep(S.game, d) : -1;
    dungeonView.open = new Set(next < 0 ? [] : [next]);
    buildGuidesScreen().then(() => { const el = document.getElementById('guidesContent'); if (el) el.scrollTop = 0; });
}

/* Draws the open dungeon again without losing the place on the page. */
function repaintDungeon(focus) {
    const container = document.getElementById('guidesContent'), d = openDungeonData();
    if (!container || !d) return;
    const top = container.scrollTop;
    container.innerHTML = dungeonHtml(d, S.game, SERIES.find(s => s.id === S.series)?.color || '#2196F3');
    container.scrollTop = top;
    if (dungeonView.team) renderDungeonTeam();
    const el = focus && container.querySelector(focus);
    if (el) el.focus({ preventScroll: true });
    return el;
}

function openDungeonStep(i) {
    if (!dungeonView.open.delete(i)) dungeonView.open.add(i);
    repaintDungeon(`#dungeonStep-${i} .dungeon-step-title`);
}

function openAllDungeonSteps(open) {
    const d = openDungeonData();
    if (!d) return;
    dungeonView.open = new Set(open ? d.steps.keys() : []);
    repaintDungeon('.dungeon-walk-head .dungeon-link');
}

/* Ticking an area closes it and opens the next one that is not done. */
function toggleDungeonStep(i) {
    const d = openDungeonData();
    if (!d) return;
    const key = DungeonGuide.stepKey(S.game, d, d.steps[i]);
    const done = !S.dungeonSteps.has(key);
    if (done) S.dungeonSteps.add(key); else S.dungeonSteps.delete(key);
    saveLocal('dungeon_steps', JSON.stringify([...S.dungeonSteps]));
    if (!done) return void repaintDungeon(`#dungeonStep-${i} .dungeon-check`);
    dungeonView.open.delete(i);
    const next = d.steps.findIndex((s, n) => n > i && !dungeonStepDone(S.game, d, s));
    if (next >= 0) dungeonView.open.add(next);
    repaintDungeon(next >= 0 ? `#dungeonStep-${next} .dungeon-step-title` : `#dungeonStep-${i} .dungeon-check`);
    if (next >= 0) document.getElementById(`dungeonStep-${next}`).scrollIntoView({ block: 'start', behavior: 'auto' });
}

function clearDungeonSteps() {
    const d = openDungeonData();
    if (!d || !confirm(`Clear every tick in ${d.name}?`)) return;
    d.steps.forEach(s => S.dungeonSteps.delete(DungeonGuide.stepKey(S.game, d, s)));
    saveLocal('dungeon_steps', JSON.stringify([...S.dungeonSteps]));
    dungeonView.open = new Set([0]);
    repaintDungeon('.dungeon-name');
}

function toggleDungeonTeam() {
    dungeonView.team = !dungeonView.team;
    repaintDungeon('.dungeon-done');
}

/* Teammates and Personas for the whole dungeon, from the same planners as the boss guides. */
async function renderDungeonTeam() {
    const gameId = S.game, d = openDungeonData();
    const at = () => dungeonView.team && S.game === gameId && openDungeonData() === d ? document.getElementById('dungeonTeam') : null;
    if (!at()) return;
    if (!at().innerHTML) at().innerHTML = '<p class="party-note">Planning your team…</p>';
    let failed = '';
    const ready = await ensureFusionData(null, e => { failed = e.message; });
    const [skillEl, guide] = await Promise.all([bossSkillElements(gameId), loadTeammates().catch(() => null)]);
    const box = at();
    if (!box) return;
    if (!ready || failed) { box.innerHTML = `<p class="party-note">Could not load the Personas: ${escHtml(failed || 'try again')}</p>`; return; }
    const { shadows } = DungeonGuide.foes(d, S.rawData[`enemies_${gameId}`] || []);
    const attacks = DungeonGuide.attackElements(shadows, e => (e.skills || []).map(sk => bossNormalizeElement(gameId, skillEl[sk])).filter(Boolean));
    const fight = DungeonGuide.fight(DungeonGuide.bestElements(shadows, dungeonWeak(gameId)), attacks);
    const level = skillPlannerLevel(gameId) || DungeonGuide.middleLevel(d);
    const members = (guide?.[gameId]?.members || []).filter(m => !hidesTeammate(gameId, m));
    const party = PartyPlanner.plan(gameId, { members }, { name: d.name, date: DungeonGuide.planDay(d, S.currentDays[gameId]), level }, fight, skillEl, level);
    const mates = party.bring.map(n => party.members.find(m => m.name === n)).map(m => `<li><strong>${escHtml(m.name)}</strong>${m.hits.length ? ` hits ${escHtml(m.hits.join(', '))}` : ''}${m.weakTo.length ? `${m.hits.length ? ', but' : ''} is weak to ${escHtml(m.weakTo.join(', '))}` : ''}</li>`);
    const plan = planBossTeam(gameId, fight, S.fusion.personaMap, skillEl, level);
    const label = text => `<h3 class="dungeon-label">${text}</h3>`;
    box.innerHTML = `
        ${episodeSwitchHtml()}
        <div class="boss-plan-level">
            <label for="dungeonLevel">Your level</label>
            <button type="button" class="boss-plan-step" aria-label="Lower level" onclick="setDungeonLevel(${level - 1})">−</button>
            <input id="dungeonLevel" name="dungeonLevel" type="number" inputmode="numeric" min="1" max="99" value="${level}" onchange="setDungeonLevel(this.value)">
            <button type="button" class="boss-plan-step" aria-label="Raise level" onclick="setDungeonLevel(${level + 1})">+</button>
        </div>
        ${mates.length ? `${label('Teammates')}<ul class="dungeon-do">${mates.join('')}</ul>` : ''}
        ${label('Your Personas')}
        ${plan.yours.map(c => bossPlanRow(gameId, c, false)).join('') || '<p class="party-note">None of your registered Personas fit. Mark the ones you own in the compendium.</p>'}
        ${label('Fuse next')}
        ${plan.toFuse.map(c => bossPlanRow(gameId, c, true)).join('') || '<p class="party-note">Nothing better to fuse at this level.</p>'}`;
}

function setDungeonLevel(value) {
    setSkillPlannerLevel(Math.min(99, Math.max(1, Math.round(Number(value)) || 1)));
    repaintDungeon();
}

function revealDungeon(name) {
    markRevealed(S.game, 'dungeon|' + name);
    openDungeon(name);
}

function revealDungeonBoss(name) {
    markRevealed(S.game, 'boss|' + name);
    repaintDungeon();
}

function openDungeonFoe(name, area) {
    const e = (S.rawData[`enemies_${S.game}`] || []).find(x => x.name === name && (x.area || '') === area);
    if (!e) return;
    S.listMode = 'enemies';
    S.query = '';
    S.enemyTab = e.isBoss ? 'main_bosses' : e.isMiniBoss ? 'mini_bosses' : 'enemies';
    // The enemy list comes first, so Back goes enemy, list, then this dungeon again
    navigate('list');
    whenLoaded(() => S.rawData[`enemies_${S.game}`], () => openEnemy(name, area));
}
