/* Dungeon guides: Palaces, Mementos, the TV world and Tartarus.
   The rules in DungeonGuide are kept in step with DungeonGuide.kt through tests/dungeon-fixtures.json.
   Loaded after app.js and planner.js. */
const DungeonGuide = (() => {
    /* What fights here, lowest level first. `area` in the enemy files names the places, split by " / ". */
    function foes(dungeon, enemies) {
        const lives = area => area.split(' / ').some(part => (dungeon.areaMatch || []).some(a => part.startsWith(a)))
            && !(dungeon.areaExcept || []).some(a => area.includes(a));
        const here = enemies.filter(e => lives(String(e.area || '')))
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

    return { foes, bestElements, bestText, status, weakText };
})();

const dungeonView = { game: '', name: '' };

function hidesDungeon(gameId, d) {
    return isSpoilerNow(S.settings.noSpoilersMode, d.spoiler === true, d.opens, S.currentDays[gameId]) && !isRevealed(gameId, 'dungeon|' + d.name);
}

function dungeonFacts(d) {
    return [
        d.opens ? (d.deadline === d.opens ? `${d.opens} only` : d.deadline ? `${d.opens} to ${d.deadline}` : `From ${d.opens}`) : '',
        d.levelMin ? `Level ${d.levelMin} to ${d.levelMax}` : ''
    ].filter(Boolean).join(', ');
}

async function renderDungeonGuides(container, color) {
    const gameId = S.game;
    S.guidesData.dungeons = S.guidesData.dungeons || {};
    try {
        if (!S.guidesData.dungeons[gameId]) {
            const r = await fetch(`./data/dungeons/${gameId}.json`);
            if (!r.ok) throw new Error(r.statusText);
            S.guidesData.dungeons[gameId] = await r.json();
        }
        await ensureGameEnemiesLoaded(gameId);
    } catch (e) {
        container.innerHTML = `<div class="empty-state">Failed to load the dungeon guides: ${escHtml(e.message)}</div>`;
        return;
    }
    if (S.game !== gameId || S.guideTab !== 'dungeon') return;
    const list = S.guidesData.dungeons[gameId].filter(d => !d.aigis || S.settings.showEpisodeAigis);
    const open = dungeonView.game === gameId && list.find(d => d.name === dungeonView.name && !hidesDungeon(gameId, d));
    container.innerHTML = open ? dungeonHtml(open, gameId, color) : dungeonListHtml(list, gameId, color);
}

function dungeonListHtml(list, gameId, color) {
    const row = d => {
        if (hidesDungeon(gameId, d)) return `
            <button type="button" class="section-card dungeon-row" onclick="revealDungeon('${esc(d.name)}')">
                <strong>Hidden dungeon</strong><span class="party-role">It comes later in the story. Tap to reveal it.</span></button>`;
        const status = DungeonGuide.status(d, S.currentDays[gameId]);
        return `
            <button type="button" class="section-card dungeon-row" ${status.startsWith('Open now') ? `style="border-color:${color}"` : ''} onclick="openDungeon('${esc(d.name)}')">
                <strong>${escHtml(d.name)}</strong><span class="party-role">${escHtml(dungeonFacts(d) || d.floors || '')}</span>
                ${status ? `<span class="dungeon-status">${escHtml(status)}</span>` : ''}</button>`;
    };
    const group = (title, items) => items.length ? `${title ? `<h2 class="section-title dungeon-group">${title}</h2>` : ''}<div class="dungeon-list">${items.map(row).join('')}</div>` : '';
    const main = list.filter(d => !d.aigis && !d.answer);
    return group('', main) + group('Episode Aigis', list.filter(d => d.aigis)) + group('The Answer', list.filter(d => d.answer));
}

function dungeonHtml(d, gameId, color) {
    const { bosses, minis, shadows } = DungeonGuide.foes(d, S.rawData[`enemies_${gameId}`] || []);
    const weak = e => Object.entries(bossEnemyAffinities(gameId, e.resists)).filter(([, v]) => v === 'Wk').map(([k]) => k);
    const best = DungeonGuide.bestElements(shadows, weak);
    const status = DungeonGuide.status(d, S.currentDays[gameId]);
    const card = (title, body) => body ? `<section class="section-card"><h2 class="section-title">${title}</h2>${body}</section>` : '';
    const items = (list, html) => list?.length ? `<ul class="dungeon-items">${list.map(x => `<li>${html(x)}</li>`).join('')}</ul>` : '';
    const foe = e => {
        if ((e.isBoss || e.isMiniBoss) && hidesBoss(gameId, e.name) && !isRevealed(gameId, 'boss|' + e.name)) {
            return `<button type="button" class="dungeon-foe" onclick="revealDungeonBoss('${esc(e.name)}')"><strong>Hidden boss</strong><span>Tap to reveal</span></button>`;
        }
        return `<button type="button" class="dungeon-foe" onclick="openDungeonFoe('${esc(e.name)}', '${esc(e.area || '')}')"><strong>${escHtml(e.name)}</strong><span>Lv ${escHtml(e.level || '?')}. ${escHtml(DungeonGuide.weakText(e, weak))}</span></button>`;
    };
    const foesHtml = list => list.length ? `<div class="dungeon-foes">${list.map(foe).join('')}</div>` : '';
    return `<div class="dungeon">
        <button type="button" class="btn-quiet dungeon-back" onclick="openDungeon('')">All dungeons</button>
        <section class="section-card" style="border-color:${color}">
            <h2 class="dungeon-name">${escHtml(d.name)}</h2>
            <p class="party-note">${escHtml([dungeonFacts(d), status].filter(Boolean).join('. '))}</p>
            ${d.floors ? `<p class="party-note">${escHtml(d.floors)}</p>` : ''}
            ${d.summary ? `<p class="party-text">${escHtml(d.summary)}</p>` : ''}
            ${best.length ? `<p class="party-text"><strong>Best elements:</strong> ${escHtml(DungeonGuide.bestText(best, shadows.length))}</p>` : ''}
        </section>
        ${card('Route', d.steps?.length ? `<ol class="dungeon-steps">${d.steps.map(s => `<li><strong>${escHtml(s.title)}</strong><p class="party-text">${escHtml(s.text)}</p></li>`).join('')}</ol>` : '')}
        ${card('Puzzle answers', (d.puzzles || []).map(p => `<details class="dungeon-puzzle"><summary>${escHtml(p.where)}</summary><p class="party-text">${escHtml(p.answer)}</p></details>`).join(''))}
        ${card('Bosses', foesHtml(bosses))}
        ${card(gameId.startsWith('p3') ? 'Gatekeepers and strong enemies' : 'Mini-bosses', foesHtml(minis))}
        ${card(gameId.startsWith('p3') ? 'Teleporters and rest points' : 'Safe rooms and save points', items(d.safeRooms, escHtml))}
        ${card('Worth picking up', items(d.treasure, t => `<strong>${escHtml(t.what)}</strong><br>${escHtml(t.where)}${t.note ? `<br><span class="party-role">${escHtml(t.note)}</span>` : ''}`))}
        ${card('Will Seeds', items(d.seeds, s => `<strong>${escHtml(s.color)}</strong><br>${escHtml(s.where)}`))}
        ${card('Tips', items(d.tips, escHtml))}
        ${shadows.length ? `<details class="section-card dungeon-puzzle"><summary>Enemies here (${shadows.length})</summary>${foesHtml(shadows)}</details>` : ''}
    </div>`;
}

function openDungeon(name) {
    dungeonView.game = S.game;
    dungeonView.name = name;
    buildGuidesScreen().then(() => { const el = document.getElementById('guidesContent'); if (el) el.scrollTop = 0; });
}

function revealDungeon(name) {
    markRevealed(S.game, 'dungeon|' + name);
    openDungeon(name);
}

function revealDungeonBoss(name) {
    markRevealed(S.game, 'boss|' + name);
    buildGuidesScreen();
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
