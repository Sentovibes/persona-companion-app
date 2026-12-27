/* ── Series / Game Data ────────────────────────────────────────────────────── */
const SERIES = [
    { id:'p3', title:'Persona 3', color:'#1A6FCC', games:[
        { id:'p3fes', title:'Persona 3 FES' },
        { id:'p3p',   title:'Persona 3 Portable' },
        { id:'p3r',   title:'Persona 3 Reload' },
    ]},
    { id:'p4', title:'Persona 4', color:'#F5A800', games:[
        { id:'p4',  title:'Persona 4' },
        { id:'p4g', title:'Persona 4 Golden' },
    ]},
    { id:'p5', title:'Persona 5', color:'#CC1A1A', games:[
        { id:'p5',  title:'Persona 5' },
        { id:'p5r', title:'Persona 5 Royal' },
    ]},
];

const PERSONA_PATHS = {
    p3fes:'./data/persona3/personas.json', p3p:'./data/persona3/portable_personas.json',
    p3r:'./data/persona3/reload_personas.json', p4:'./data/persona4/personas.json',
    p4g:'./data/persona4/golden_personas.json', p5:'./data/persona5/personas.json',
    p5r:'./data/persona5/royal_personas.json'
};
const P3R_PERSONAS = { main: PERSONA_PATHS.p3r, aigis: './data/persona3/aigis_personas.json' };
const ENEMY_PATHS = {
    p3fes:'./data/enemies/p3fes_enemies.json', p3p:'./data/enemies/p3p_enemies.json',
    p3r:'./data/enemies/p3r_enemies.json', p4:'./data/enemies/p4_enemies.json',
    p4g:'./data/enemies/p4g_enemies.json', p5:'./data/enemies/p5_enemies.json',
    p5r:'./data/enemies/p5r_enemies.json'
};
const CLASSROOM_PATHS = {
    p3fes:'./data/classroom/p3fes_p3p_classroom_answers.json', p3p:'./data/classroom/p3fes_p3p_classroom_answers.json',
    p3r:'./data/classroom/p3_classroom_answers.json', p4:'./data/classroom/p4_vanilla_classroom_answers.json',
    p4g:'./data/classroom/p4_classroom_answers.json', p5:'./data/classroom/p5_vanilla_classroom_answers.json',
    p5r:'./data/classroom/p5_classroom_answers.json'
};
const SL_PATHS = {
    p3fes:'./data/social-links/p3fes_social_links.json',
    p3p:'./data/social-links/p3p_male_social_links.json',
    p3r:'./data/social-links/p3r_social_links.json',
    p4:'./data/social-links/p4+p4g_social_links.json',
    p4g:'./data/social-links/p4+p4g_social_links.json',
    p5:'./data/social-links/p5+p5r_social_links.json',
    p5r:'./data/social-links/p5+p5r_social_links.json'
};
const ITEM_PATHS = {
    p3fes:'./data/items/p3fes_items.json', p3p:'./data/items/p3p_items.json',
    p3r:'./data/items/p3r_items.json', p4:'./data/items/p4_items.json',
    p4g:'./data/items/p4g_items.json', p5:'./data/items/p5_items.json',
    p5r:'./data/items/p5r_items.json'
};
const SKILL_PATHS = {
    p3fes:'./data/skills/p3fes_skills.json', p3p:'./data/skills/p3p_skills.json',
    p3r:'./data/skills/p3r_skills.json', p4:'./data/skills/p4_skills.json',
    p4g:'./data/skills/p4g_skills.json', p5:'./data/skills/p5_skills.json',
    p5r:'./data/skills/p5r_skills.json'
};
const REQUEST_PATHS = {
    p3fes:'./data/requests/p3fes_requests.json', p3p:'./data/requests/p3p_requests.json',
    p3r:'./data/requests/p3r_requests.json', p4:'./data/requests/p4_requests.json',
    p4g:'./data/requests/p4g_requests.json', p5:'./data/requests/p5r_requests.json',
    p5r:'./data/requests/p5r_requests.json'
};
const ELEMENTS = {
    p3:['Slash','Strike','Pierce','Fire','Ice','Elec','Wind','Light','Dark','Almighty'],
    p4:['Phys','Fire','Ice','Elec','Wind','Light','Dark','Almighty'],
    p5:['Phys','Gun','Fire','Ice','Elec','Wind','Psy','Nuke','Bless','Curse']
};

const CAT_ICONS = {
    'Personas':         `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M18 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 14H8v-2h8v2zm0-4H8v-2h8v2zm0-4H8V6h8v2z"/></svg>`,
    'Fusion Calculator':`<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14l-5-5 1.41-1.41L12 14.17l7.59-7.59L21 8l-9 9z"/></svg>`,
    'Enemies':          `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>`,
    'Social Links':     `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>`,
    'Confidants':       `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>`,
    'Classroom Answers':`<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/></svg>`,
    'Items':            `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M20 7h-9l-3 3h-5V5h2V3c0-1.1.9-2 2-2h6c1.1 0 2 .9 2 2v2h2v2zm-12-2h6V3H8v2zM3 10h18v10c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V10zm2 2v6h14v-6H5z"/></svg>`,
    'Skills':           `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
    'Requests & Quests': `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5H8V7h5v2z"/></svg>`,
    'Guides & Walkthroughs': `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M18 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 4h5v8l-2.5-1.5L6 12V4z"/></svg>`,
    'Shadow Negotiation': `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12zM7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"/></svg>`,
    'Shuffle Time & Arcana': `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M21 3H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H3V5h18v14zM5 15h14v3H5zm0-4h14v3H5zm0-4h14v3H5z"/></svg>`,
    'Shuffle Time & Negotiation': `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12zM7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"/></svg>`
};

const DEFAULT_SETTINGS = { showDlc:true, showEpisodeAigis:true, noSpoilersMode:false, defaultGame_p3:'p3r', defaultGame_p4:'p4g', defaultGame_p5:'p5r', p3pProtagonist:'MALE', vhUrl:'http://localhost:7770', vhAutoSync:false };

function normalizeListData(raw, type) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    const ELEM_MAP = {
        'fir':'Fire', 'ice':'Ice', 'win':'Wind', 'ele':'Elec', 'ble':'Bless', 'cur':'Curse', 'alm':'Almighty', 'nuk':'Nuke', 'psy':'Psy', 'ail':'Ailment',
        'lig':'Light', 'dar':'Dark', 'phy':'Phys', 'gun':'Gun', 'rec':'Recovery', 'sup':'Support', 'pas':'Passive', 'sla':'Slash', 'pie':'Pierce', 'str':'Strike', 'spe':'Special'
    };
    if (type === 'skills' && typeof raw === 'object' && !raw.skills) {
        return Object.keys(raw).map(id => {
            const item = raw[id];
            const parts = item.a || [];
            const costs = item.b || [];
            const effects = item.c || [];
            const name = item.name || parts[0] || 'Unknown';
            const element = item.element || ELEM_MAP[parts[1]] || parts[1] || 'Other';
            const target = item.target || parts[2] || '-';
            const cost = (item.cost !== undefined && item.cost !== null && item.cost > 0)
                ? (item.costType ? `${item.cost}${item.costType.startsWith('%') ? '' : ' '}${item.costType}` : `${item.cost} SP`)
                : (costs[7] ? (costs[1] >= 1000 ? `${costs[7]} SP` : `${costs[7]}% HP`) : (costs[2] ? `${costs[2]} HP` : ''));
            const effect = item.effect || item.description || effects[0] || '';
            const note = item.note || effects[2] || '';
            const power = item.power ?? (costs[2] && costs[1] >= 1000 ? costs[2] : null);
            const accuracy = item.accuracy ?? costs[5] ?? null;
            const rank = item.rank ?? null;
            return { name, element, target, cost, effect, note, power, accuracy, rank };
        });
    }
    if (raw.skills)   return Array.isArray(raw.skills) ? raw.skills : normalizeListData(raw.skills, 'skills');
    if (raw.items)    return raw.items;
    if (raw.requests) return raw.requests;
    if (raw.quests)   return raw.quests;
    return [];
}

const CHEVRON_SVG = `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>`;
const CHEVRON_SM_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>`;
const STAR_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>`;
const CALENDAR_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`;

/* ── State ─────────────────────────────────────────────────────────────────── */
const S = {
    screen:'home', prevScreen:'home', series:null, game:null,
    listMode:null, // 'personas'|'enemies'|'classroom'|'items'|'skills'|'requests'
    sort:'arcana', enemyTab:'enemies', query:'',
    enemySort:'level', enemySortDir:1, favOnly:false, ownedFilter:'all', aigisOnly:false, hideCompletedReq:false,
    classroomFilter:'all',
    itemQuery:'', itemView:'items', skillQuery:'', requestQuery:'',
    guideTab:'boss', guideQuery:'', guideBossFilter:'all', guideGiverFilter:'all', guideMonthFilter:'all',
    guidesData:{ boss:null, quest:null, day:null },
    negoTab:'matrix', negoQuery:'', negoFilter:'all', negoData:null,
    negoRank: 1, negoFloorBlock: '',
    detail:null, favorites:new Set(), ownedPersonas:new Set(), completedRequests:new Set(), pinnedSl:new Set(), maxedSl:new Set(), showMaxedSl:true,
    recents:{ personas:[], enemies:[] },
    savedTab:'favorites', savedTypeFilter:'all',
    globalSearch:{ query:'', game:'all', category:'all', indexing:false, entries:[], urlCache:{}, indexedKey:'' },
    rawData:{},
    slData:null, slQuery:'', slDetail:null,
    fusion:{
        personas:null, query:'', selected:null, recipes:null, ownedOnly:false,
        mode:'reverse', forwardSubTab:'chamber', forwardSlots:[null, null, null],
        forwardSource:null, forwardQuery:'', activePickerSlot:null,
        skillRouteTarget:null, skillRouteSkill:null, skillRouteSkills:[], skillsList:null,
        personaMap:{}, chart:null, byArcana:{}, specialData:{}, game:null
    },
    settings:{ ...DEFAULT_SETTINGS },
    velvetHex:{
        connected: false,
        timer: null,
        data: null
    }
};

/* ── Boot ──────────────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
    loadSavedState();
    if (localStorage.getItem('p3r_aigis') === '1') setAigisMode(true, false);
    if (S.settings.vhAutoSync) {
        startVhSync();
    }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        initAutoUpdatingServiceWorker();
    }
    setTimeout(typeOldFavorites, 4000);
    // Restore location: URL hash wins, then last visited, else home
    const h = location.hash && location.hash !== '#' ? location.hash : (localStorage.getItem('last_loc') || '');
    if (h && h.replace('#','')) applyHash(h); else buildHome();
    window.addEventListener('hashchange', () => {
        // Ignore echoes of our own hash writes — only react when the hash differs from current state
        if (location.hash.replace(/^#/,'') !== currentHash()) applyHash(location.hash);
    });
    window.addEventListener('popstate', closeSubView);
    // Another tab saved something: read it, so this tab's next save does not undo it
    window.addEventListener('storage', e => {
        if (e.key === null || SAVED_KEYS.includes(e.key)) { loadSavedState(); loadPlannerState(); }
    });
    initKeyboardShortcuts();
    initBackToTop();
});

const SAVED_KEYS = ['favs', 'owned_personas', 'completed_requests', 'pinned_sl', 'maxed_sl', 'recent_items', 'settings', 'sl_ranks', 'social_stats', 'completed_days', 'dungeon_steps', 'current_days'];

function loadSavedState() {
    const readStore = key => {
        try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { return null; }
    };
    S.favorites = plainTextSet(readStore('favs'));
    S.ownedPersonas = plainTextSet(readStore('owned_personas'));
    S.completedRequests = plainTextSet(readStore('completed_requests'));
    S.pinnedSl = plainTextSet(readStore('pinned_sl'));
    S.maxedSl = plainTextSet(readStore('maxed_sl'));
    try {
        const rec = JSON.parse(localStorage.getItem('recent_items')||'null');
        if (rec && typeof rec === 'object') {
            S.recents = {
                personas: cleanRecents(rec.personas),
                enemies: cleanRecents(rec.enemies)
            };
        }
    } catch (_) {
        S.recents = { personas:[], enemies:[] };
    }
    S.settings = { ...DEFAULT_SETTINGS, ...cleanSettings(readStore('settings')) };
}

/* Full or blocked storage must not stop the page from working. */
let storageWarned = false;
function saveLocal(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (_) {
        if (!storageWarned) { storageWarned = true; alert('Your browser would not save this change. Its storage may be full or blocked.'); }
        return false;
    }
}

/* ── Deep links (#series/game/section) ─────────────────────────────────────── */
function currentHash() {
    if (S.screen === 'search') return 'search';
    if (S.screen === 'settings') return 'settings';
    if (S.screen === 'saved') return S.savedTab === 'recent' ? 'recent' : 'favorites';
    if (!S.series) return '';
    if (S.screen === 'game' || !S.game) return S.series;
    let part = '';
    if (S.screen === 'list' || S.screen === 'detail') part = S.listMode;
    else if (S.screen === 'sldetail') part = 'sociallinks';
    else if (['items','skills','requests','fusion','sociallinks','negotiation','guides'].includes(S.screen)) part = S.screen;
    if (S.screen === 'guides' && S.guideTab === 'day') part = 'today';
    return S.series + '/' + S.game + (part ? '/' + part : '');
}

// Links from the static pages, such as #p5r/fusion/Arsene
function openPersonaLink(sec, raw) {
    let name;
    try { name = decodeURIComponent(raw); } catch (_) { return false; }
    if (sec === 'fusion') { openFusionForPersona(name); return true; }
    if (sec === 'personas') { jumpToPersona(name); return true; }
    const open = {
        enemies: () => { S.listMode = 'enemies'; navigate('list'); },
        items: () => { S.listMode = 'items'; navigate('items'); },
        skills: () => { S.listMode = 'skills'; navigate('skills'); },
        sociallinks: openSocialLinks
    }[sec];
    if (!open) return false;
    open();
    const gameId = S.game;
    whenLoaded(() => S.game !== gameId ? false : sec === 'sociallinks' ? S.slData : S.rawData[`${sec}_${gameId}`], data => {
        if (sec === 'sociallinks') {
            const hit = data.find(([arcana]) => arcana.toLowerCase() === name.toLowerCase());
            if (!hit) return linkNotFound(name);
            if (hidesLink(gameId, hit[0]) && !isRevealed(gameId, 'link|' + hit[0])) return;
            return openSlDetail(hit[0]);
        }
        const hit = (Array.isArray(data) ? data : Object.entries(data).map(([n, v]) => ({ name: n, ...v }))).find(x => x.name.toLowerCase() === name.toLowerCase());
        if (!hit) return linkNotFound(name);
        if (sec === 'enemies') {
            if ((hit.isBoss || hit.isMiniBoss) && hidesBoss(gameId, hit.name) && !isRevealed(gameId, 'boss|' + hit.name)) return;
            openEnemy(hit.name, hit.area);
        } else if (sec === 'items') openItem(hit.name, hit.category);
        else openSkill(hit.name);
    });
    return true;
}

/* Runs `then` with the data once `ready` returns it. Gives up after 10 seconds, or when `ready` returns false. */
function whenLoaded(ready, then, tries = 50) {
    const data = ready();
    if (data === false) return;
    if (data) then(data);
    else if (tries > 0) setTimeout(() => whenLoaded(ready, then, tries - 1), 200);
}

function linkNotFound(name) {
    const el = document.querySelector('.screen.active .list-content');
    if (el) el.insertAdjacentHTML('afterbegin', `<p class="hint" role="status">Nothing called "${escHtml(name)}" is in this game.</p>`);
}

function applyHash(h) {
    window._applyingHash = true;
    try {
        const clean = (h||'').replace(/^#/,'').trim();
        if (!clean || clean === 'home' || clean === '/') { navigate('home'); return; }
        if (clean === 'settings') { navigate('settings'); return; }
        if (clean === 'puzzle') { navigate('home'); return; } // The daily puzzle is gone
        if (clean === 'search') { openGlobalSearch(); return; }
        if (clean === 'favorites') { S.savedTab = 'favorites'; navigate('saved'); return; }
        if (clean === 'recent') { S.savedTab = 'recent'; navigate('saved'); return; }

        const parts = clean.split('/').filter(Boolean);
        if (!parts.length) { navigate('home'); return; }

        // Direct game shortcuts (e.g. #p3r, #p4g, #p5r)
        const GAME_MAP = {
            p3fes:{series:'p3',game:'p3fes'}, p3p:{series:'p3',game:'p3p'}, p3r:{series:'p3',game:'p3r'},
            p4:{series:'p4',game:'p4'}, p4g:{series:'p4',game:'p4g'},
            p5:{series:'p5',game:'p5'}, p5r:{series:'p5',game:'p5r'}
        };
        if (parts.length === 1 && GAME_MAP[parts[0]]) {
            selectGame(GAME_MAP[parts[0]].series, GAME_MAP[parts[0]].game);
            return;
        }

        // Shorthand section routes (e.g. #compendium, #personas, #enemies, #requests, #fusion, #classroom)
        const SECTION_MAP = {
            compendium:'personas', personas:'personas', enemies:'enemies',
            requests:'requests', fusion:'fusion', classroom:'classroom',
            items:'items', skills:'skills', social:'sociallinks',
            sociallinks:'sociallinks', guides:'guides', today:'today', negotiation:'negotiation'
        };
        if (parts.length === 1 && SECTION_MAP[parts[0]]) {
            if (!S.game) { S.series = 'p5'; S.game = 'p5r'; }
            const sec = SECTION_MAP[parts[0]];
            if (['personas','enemies','classroom'].includes(sec)) { S.listMode = sec; navigate('list'); }
            else if (sec === 'items')       { S.listMode = 'items';    navigate('items'); }
            else if (sec === 'skills')      { S.listMode = 'skills';   navigate('skills'); }
            else if (sec === 'requests')    { S.listMode = 'requests'; navigate('requests'); }
            else if (sec === 'fusion')      { openFusion(); }
            else if (sec === 'sociallinks') { openSocialLinks(); }
            else if (sec === 'guides')      { openGuides(); }
            else if (sec === 'today')       { openToday(); }
            else if (sec === 'negotiation') { openNegotiation(); }
            return;
        }

        const series = SERIES.find(s => s.id === parts[0]);
        // "p4" and "p5" name both a series and a game: #p5/personas/Arsene means the original Persona 5
        if (!series || (parts[1] && !series.games.some(g => g.id === parts[1]))) {
            for (const s of SERIES) {
                const g = s.games.find(gm => gm.id === parts[0]);
                if (g) {
                    switchGame(g.id);
                    const sec = parts[1];
                    if (!sec) { navigate('category'); return; }
                    if (parts[2] && openPersonaLink(sec, parts[2])) return;
                    if (['personas','enemies','classroom'].includes(sec)) { S.listMode = sec; navigate('list'); }
                    else if (sec === 'items')       { S.listMode = 'items';    navigate('items'); }
                    else if (sec === 'skills')      { S.listMode = 'skills';   navigate('skills'); }
                    else if (sec === 'requests')    { S.listMode = 'requests'; navigate('requests'); }
                    else if (sec === 'fusion')      { openFusion(); }
                    else if (sec === 'sociallinks') { openSocialLinks(); }
                    else if (sec === 'guides')      { openGuides(); }
            else if (sec === 'today')       { openToday(); }
                    else if (sec === 'negotiation') { openNegotiation(); }
                    else navigate('category');
                    return;
                }
            }
            if (!series) { navigate('home'); return; }
        }
        S.series = series.id;
        const game = series.games.find(g => g.id === parts[1]);
        if (!game) { navigate('game', S.series); return; }
        switchGame(game.id);
        const sec = parts[2];
        if (!sec) { navigate('category'); return; }
        if (parts[3] && openPersonaLink(sec, parts[3])) return;
        if (['personas','enemies','classroom'].includes(sec)) { S.listMode = sec; navigate('list'); }
        else if (sec === 'items')       { S.listMode = 'items';    navigate('items'); }
        else if (sec === 'skills')      { S.listMode = 'skills';   navigate('skills'); }
        else if (sec === 'requests')    { S.listMode = 'requests'; navigate('requests'); }
        else if (sec === 'fusion')      { openFusion(); }
        else if (sec === 'sociallinks') { openSocialLinks(); }
        else if (sec === 'guides')      { openGuides(); }
            else if (sec === 'today')       { openToday(); }
        else if (sec === 'negotiation') { openNegotiation(); }
        else navigate('category');
    } finally { window._applyingHash = false; }
}

function syncHash() {
    const h = currentHash();
    saveLocal('last_loc', h);
    if (window._applyingHash) return;
    const marked = !!history.state?.sub;
    if (location.hash.replace(/^#/,'') !== h) {
        // the hashchange listener ignores writes matching currentHash()
        if (inSubView() && S.screen !== 'fusion') history.replaceState(null, '', '#' + h); // the list this entry belongs to
        else if (marked) location.replace('#' + h);
        else location.hash = h;
    } else if (marked) {
        if (!inSubView()) history.back();
        return;
    }
    if (inSubView()) history.pushState({ sub: true }, '', location.href);
}

/* On a phone an entry opens over its list. It gets its own history step, so Back returns to the list. */
function inSubView() {
    return fusionSubView() || S.screen === 'detail' || S.screen === 'sldetail' || !!document.querySelector('.pane-detail.mobile-open');
}

/* On a phone a Persona's recipes or tree replace the picker on the Fusion page. */
function fusionSubView() {
    return S.screen === 'fusion' && !isTablet() && !!(S.fusion.mode === 'reverse' ? S.fusion.selected : S.fusion.mode === 'tree' && S.fusion.tree?.target);
}

function closeSubView() {
    if (history.state?.sub || !inSubView() || location.hash.replace(/^#/,'') !== currentHash()) return;
    const pane = document.querySelector('.pane-detail.mobile-open');
    if (pane) closeMobilePane(pane.id);
    else if (fusionSubView()) clearFusionSelection();
    else navigate(S.screen === 'sldetail' ? 'sociallinks' : 'list');
}

/* ── Keyboard shortcuts ────────────────────────────────────────────────────── */
function initKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        const ae = document.activeElement;
        const inInput = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA');
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            openGlobalSearch();
            return;
        }
        if (e.key === '/' && !inInput) {
            const input = document.querySelector('.screen.active .search-input');
            if (input) { e.preventDefault(); input.focus(); input.select(); }
            else { e.preventDefault(); openGlobalSearch(); }
        } else if (e.key === 'Escape') {
            if (inInput && ae.classList.contains('search-input')) {
                if (ae.value) {
                    ae.value = '';
                    ae.dispatchEvent(new Event('input'));
                } else {
                    ae.blur();
                    if (S.screen === 'search') closeGlobalSearch();
                }
            } else if (S.screen === 'search') {
                closeGlobalSearch();
            }
        }
    });
}

/* ── Debounced search ──────────────────────────────────────────────────────── */
let _searchTimer = null;
function debounceSearch(fn) { clearTimeout(_searchTimer); _searchTimer = setTimeout(fn, 150); }

/* ── Back to top ───────────────────────────────────────────────────────────── */
function initBackToTop() {
    const btn = document.getElementById('backToTop');
    if (!btn) return;
    document.addEventListener('scroll', (e) => {
        const el = e.target;
        if (!el || !el.classList || !(el.classList.contains('list-content') || el.classList.contains('detail-content'))) return;
        window._scrollEl = el;
        btn.style.display = el.scrollTop > 400 ? 'flex' : 'none';
    }, true);
    btn.addEventListener('click', () => {
        if (window._scrollEl) window._scrollEl.scrollTo({ top: 0, behavior: A11y.motion() });
        btn.style.display = 'none';
    });
}

/* ── Navigation ────────────────────────────────────────────────────────────── */
function isTablet() { return window.innerWidth >= 840; }
/* Turning a tablet can cross that width. The Fusion page lays itself out differently on each side, so it is drawn again. */
let wasTablet = isTablet();
window.addEventListener('resize', () => {
    if (wasTablet === isTablet()) return;
    wasTablet = !wasTablet;
    if (S.screen === 'fusion') buildFusionScreen();
});

function openMobilePane(paneId) {
    const pane = document.getElementById(paneId);
    if (pane && !isTablet()) { pane.classList.add('mobile-open'); syncHash(); }
}

function closeMobilePane(paneId) {
    const pane = document.getElementById(paneId);
    if (!pane) return;
    pane.classList.remove('mobile-open');
    syncHash();
    A11y.paneClosed();
}

function navigate(to, payload) {
    document.querySelectorAll('.pane-detail.mobile-open').forEach(p => p.classList.remove('mobile-open'));
    if (to !== 'game' && S.game) S.series = inferSeriesForGame(S.game);
    if (to === 'search' && S.screen !== 'search') {
        S.prevScreen = S.screen || 'home';
    }
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-'+to).classList.add('active');
    S.screen = to;
    if (to==='home')        buildHome();
    if (to==='game')        buildGameScreen(payload);
    if (to==='category')    buildCategoryScreen();
    if (to==='list')        buildListScreen(payload);
    if (to==='detail')      buildDetailScreen();
    if (to==='sociallinks') buildSocialLinksScreen();
    if (to==='sldetail')    buildSlDetailScreen();
    if (to==='fusion')      return finishNavigation(to, buildFusionScreen());
    if (to==='items')       buildItemsScreen();
    if (to==='skills')      buildSkillsScreen();
    if (to==='requests')    buildRequestsScreen();
    if (to==='guides')      buildGuidesScreen();
    if (to==='negotiation') buildNegotiationScreen();
    if (to==='search')      buildGlobalSearchScreen();
    if (to==='saved')       buildSavedScreen();
    if (to==='settings')    buildSettingsScreen();
    finishNavigation(to);
}

function finishNavigation(to, ready) {
    updateRailState(to);
    const backToTop = document.getElementById('backToTop');
    if (backToTop) backToTop.style.display = 'none';
    syncHash();
    A11y.screenChanged(to);
    return ready;
}

/* ── Image Helpers ───────────────────────────────────────────────────────── */
function getPersonaImageFilename(name) {
    if (!name) return '';
    const safe = name.toLowerCase()
        .replace(/[èé]/g, 'e')
        .replace(/[ā]/g, 'a')
        .replace(/[ō]/g, 'o')
        .replace(/[ū]/g, 'u')
        .replace(/[î]/g, 'i')
        .replace(/\s+/g, '_')
        .replace(/\//g, '_')
        .replace(/[:?'’&]/g, '');
    return `assets/images/personas/${safe}.webp`;
}

function getEnemyImageFilename(name, gameId) {
    if (!name) return '';
    let clean = name;
    if (clean.match(/\s[A-Z]$/)) clean = clean.substring(0, clean.length - 2).trim();
    clean = clean.replace(' (Vision Quest)', '');
    if (clean.includes(' & ')) clean = clean.split(' & ')[0];
    if (gameId === 'p3r') {
        const bossMap = { 'chidori yoshino':'chidori', 'jin shirato':'jin', 'takaya sakaki':'takaya' };
        const lc = clean.toLowerCase();
        if (bossMap[lc]) clean = bossMap[lc];
    }
    const safe = clean.toLowerCase()
        .replace(/[èé]/g, 'e')
        .replace(/[ā]/g, 'a')
        .replace(/[ō]/g, 'o')
        .replace(/[ū]/g, 'u')
        .replace(/[î]/g, 'i')
        .replace(/\s+/g, '_')
        .replace(/\//g, '_')
        .replace(/[:?'’&]/g, '');
    return `assets/images/enemies/${safe}.webp`;
}

/* Who a link is with. Reload has its own art; Portable shares FES's, Golden shares Persona 4's, Royal shares Persona 5's.
   The team links show the player's own character. The same rule as LinkPictures on Android. */
const TEAM_LINKS = ['SEES', 'Nyx Annihilation Team', 'Investigation Team'];

function getLinkImageFilename(gameId, name) {
    if (!name) return '';
    const lead = gameId === 'p3p' && S.settings.p3pProtagonist === 'FEMC' ? 'protagonist_female' : 'protagonist';
    const who = TEAM_LINKS.includes(name) ? lead : name.replace(/\([^)]*\)/g, '').toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '');
    return `assets/images/links/${gameId === 'p3r' ? 'p3r' : gameId.slice(0, 2)}/${who}.webp`;
}

/* The round picture of a link. Shows a figure instead when there is no picture. */
function linkAvatar(arcana, extra = '') {
    return `<span class="link-avatar ${extra}" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-3.3 0-8 1.6-8 4.6V20h16v-1.4c0-3-4.7-4.6-8-4.6z"/></svg>
        <img src="${getLinkImageFilename(S.game, getSlCharacterName(S.game, arcana))}" alt="" loading="lazy" onerror="this.remove()" onload="this.previousElementSibling.remove()">
    </span>`;
}

/* ── Rail / Bottom Navigation ────────────────────────────────────────────── */
function railNav(section) {
    if (!S.game) {
        S.series = 'p5';
        S.game = 'p5r';
    }
    if (section === 'personas')        { S.listMode='personas';  navigate('list'); }
    else if (section === 'fusion')     { openFusion(); }
    else if (section === 'enemies')    { S.listMode='enemies';   navigate('list'); }
    else if (section === 'sl')         { openSocialLinks(); }
    else if (section === 'classroom')  { S.listMode='classroom'; navigate('list'); }
    else if (section === 'items')      { S.listMode='items';     navigate('items'); }
    else if (section === 'skills')     { S.listMode='skills';    navigate('skills'); }
    else if (section === 'requests')   { S.listMode='requests';  navigate('requests'); }
    else if (section === 'guides')     { openGuides(); }
    else if (section === 'negotiation') { openNegotiation(); }
}

function bottomNavMore() {
    if (S.game) {
        navigate('category');
    } else {
        navigate('settings');
    }
}

function updateRailState(screenName) {
    // Show/hide game-specific rail items
    const gameItems = ['rail-personas','rail-fusion','rail-enemies','rail-sl','rail-class','rail-items','rail-skills','rail-requests','rail-guides','rail-negotiation'];
    gameItems.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'flex';
    });

    const negoLabel = document.getElementById('rail-negotiation-label');
    if (negoLabel) {
        negoLabel.textContent = S.series === 'p5' ? 'Talk' : (S.series === 'p3' ? 'Shuffle' : 'Sweep');
    }

    // Map screen → rail item id
    const screenToRail = {
        home: 'rail-home', game: 'rail-home', saved: 'rail-home', search: 'rail-search',
        list: S.listMode==='personas'?'rail-personas':S.listMode==='enemies'?'rail-enemies':S.listMode==='classroom'?'rail-class':null,
        items: 'rail-items', skills: 'rail-skills', requests: 'rail-requests',
        detail: S.listMode==='personas'?'rail-personas':S.listMode==='enemies'?'rail-enemies':S.listMode==='items'?'rail-items':S.listMode==='skills'?'rail-skills':null,
        fusion: 'rail-fusion', sociallinks: 'rail-sl', sldetail: 'rail-sl',
        guides: 'rail-guides',
        negotiation: 'rail-negotiation'
    };
    document.querySelectorAll('.rail-item').forEach(el => el.classList.remove('active'));
    const activeId = screenToRail[screenName];
    if (activeId) document.getElementById(activeId)?.classList.add('active');

    // Bottom bar active synchronization (Mobile phone experience)
    const screenToBottom = {
        home: 'bottom-home', game: 'bottom-home',
        list: S.listMode==='personas'?'bottom-personas':S.listMode==='enemies'?'bottom-enemies':null,
        detail: S.listMode==='personas'?'bottom-personas':S.listMode==='enemies'?'bottom-enemies':null,
        fusion: 'bottom-fusion',
        category: 'bottom-more',
        settings: 'bottom-more',
        items: 'bottom-more', skills: 'bottom-more', requests: 'bottom-more',
        sociallinks: 'bottom-more', guides: 'bottom-more', negotiation: 'bottom-more'
    };
    document.querySelectorAll('.bottom-bar-item').forEach(el => el.classList.remove('active'));
    const bId = screenToBottom[screenName];
    if (bId) document.getElementById(bId)?.classList.add('active');
}

/* ── Home ──────────────────────────────────────────────────────────────────── */
const GAME_SHORT = { p3fes:'FES', p3p:'Portable', p3r:'Reload', p4:'Original', p4g:'Golden', p5:'Original', p5r:'Royal' };
const SECTION_LABELS = { personas:'Personas', enemies:'Enemies', classroom:'Classroom', items:'Items', skills:'Skills', requests:'Requests', fusion:'Fusion', sociallinks:'Social Links', guides:'Guides', today:'Today', negotiation:'Negotiation' };

function openFavoritesFromHome() {
    S.savedTab = 'favorites';
    navigate('saved');
}

function openRecentFromHome() {
    S.savedTab = 'recent';
    navigate('saved');
}

function buildHome() {
    // Update favorites & recent badge counts
    const favCount = document.getElementById('homeFavCount');
    if (favCount) favCount.textContent = S.favorites.size;
    const recentCount = document.getElementById('homeRecentCount');
    if (recentCount) {
        const totalRecent = (S.recents?.personas?.length || 0) + (S.recents?.enemies?.length || 0);
        recentCount.textContent = totalRecent;
    }

    // Continue card — jump straight back to the last visited game/section
    let continueHtml = '';
    const last = (localStorage.getItem('last_loc') || '').split('/').filter(Boolean);
    if (last.length >= 2) {
        const cs = SERIES.find(s => s.id === last[0]);
        const cg = cs && cs.games.find(g => g.id === last[1]);
        if (cs && cg) {
            const secLabel = SECTION_LABELS[last[2]] || 'Overview';
            continueHtml = `
            <div class="continue-card" onclick="applyHash('${last.join('/')}')">
                <div class="continue-kicker">Continue</div>
                <div class="continue-main">${cg.title} · ${secLabel}</div>
                <div class="series-card-arrow">${CHEVRON_SVG}</div>
            </div>`;
        }
    }
    document.getElementById('continueSlot').innerHTML = continueHtml;

    const SERIES_LOGOS = { p3:'assets/p3r_logo.png', p4:'assets/p4g_logo.png', p5:'assets/p5r_logo.png' };

    document.getElementById('seriesList').innerHTML = SERIES.map(s => {
        const defaultGame = S.settings['defaultGame_' + s.id] || 'none';
        const cardAction = (defaultGame && defaultGame !== 'none') ? `selectGame('${s.id}','${defaultGame}')` : `navigate('game','${s.id}')`;
        return `
        <div class="series-card series-card--${s.id}" onclick="${cardAction}">
            <div class="series-card-gradient"></div>
            ${s.id==='p5' ? `<div class="series-card-star-badge">${STAR_SVG}</div>` : ''}
            <div class="series-card-bg-num">${s.id.replace('p','')}</div>
            <div class="series-card-content">
                <img class="series-card-logo" src="${SERIES_LOGOS[s.id]}" alt="${s.title}"
                     onerror="this.outerHTML='<div class=&quot;series-card-title&quot;>${s.title}</div>'">
                <div class="series-card-sub">${s.games.length} games available</div>
                <div class="series-card-games">
                    ${s.games.map(g => `<button class="series-game-chip" onclick="event.stopPropagation(); selectGame('${s.id}','${g.id}')">${GAME_SHORT[g.id]||g.title}</button>`).join('')}${s.id === 'p4' ? `<a class="series-game-chip" href="persona-4-revival.html" onclick="event.stopPropagation()">Revival</a>` : ''}
                </div>
            </div>
            <div class="series-card-arrow">${CHEVRON_SVG}</div>
        </div>`;
    }).join('');
}

/* ── Game Selection ────────────────────────────────────────────────────────── */
function buildGameScreen(seriesId) {
    if (seriesId) S.series = seriesId;
    const series = SERIES.find(s=>s.id===S.series);
    if (!series) return;
    document.getElementById('gameScreenTitle').textContent = series.title;
    document.getElementById('gameList').innerHTML = series.games.map(g => `
        <button class="game-btn" onclick="selectGame('${S.series}','${g.id}')">
            <span class="game-btn-dot" style="background:${series.color}"></span>
            ${g.title}
            <span class="game-btn-arrow">${CHEVRON_SVG}</span>
        </button>`).join('') + (S.series === 'p4' ? `
        <a class="game-btn" href="persona-4-revival.html">
            <span class="game-btn-dot" style="background:${series.color}"></span>
            Persona 4 Revival
            <span class="game-btn-arrow">${CHEVRON_SVG}</span>
        </a>` : '');
}

function selectGame(seriesId, gameId) {
    switchGame(gameId, true);
    navigate('category');
}

/* Every way into a game goes through here, so nothing from the last one is left open or filtered. */
function switchGame(gameId, reset = S.game !== gameId) {
    S.series = inferSeriesForGame(gameId); S.game = gameId;
    if (!reset) return;
    S.arcanaFilter=''; S.itemQuery=''; S.skillQuery=''; S.requestQuery=''; S.slQuery=''; S.negoQuery=''; S.guideQuery=''; S.aigisOnly=false; S.slData=null;
    S.query=''; S.sort='arcana'; S.enemyTab='enemies'; S.itemView='items'; S.itemFilter=null;
    S.enemySort='level'; S.enemySortDir=1; resetListFilters(); S.favOnly=false; S.ownedFilter='all'; S.classroomFilter='all'; S.hideCompletedReq=false;
    S.fusion = { personas:null, query:'', selected:null, recipes:null, ownedOnly:false, mode:'reverse', forwardSubTab:'chamber', forwardSlots:[null,null,null], forwardSource:null, forwardQuery:'', activePickerSlot:null, skillRouteTarget:null, skillRouteSkill:null, skillRouteSkills:[], skillsList:null }; // reset on game change
    resetDetailPanes();
}

// Side panes (tablet/desktop) must not keep showing the previous game's entry
function resetDetailPanes() {
    S.detail = null; S.slDetail = null; S.currentRequest = null;
    [['listDetailPlaceholder','listDetailContent'], ['itemDetailPlaceholder','itemDetailContentWrap'],
     ['skillDetailPlaceholder','skillDetailContentWrap'], ['requestDetailPlaceholder','requestDetailContentWrap'],
     ['fusionDetailPlaceholder','fusionDetailContent'], ['slDetailPlaceholder','slDetailPaneContent']]
        .forEach(([ph, ct]) => {
            const p = document.getElementById(ph), c = document.getElementById(ct);
            if (p) p.style.display = 'flex';
            if (c) c.style.display = 'none';
        });
}


/* ── Category Screen (mirrors Android CategoryScreen) ──────────────────────── */
function buildCategoryScreen() {
    const series = SERIES.find(s=>s.id===S.series);
    const game   = series?.games.find(g=>g.id===S.game);
    if (!series||!game) return;
    document.getElementById('categoryTitle').textContent = game.title;
    const color = series.color;
    const isP5 = S.series==='p5';
    const isP3 = S.series==='p3';
    const slLabel = isP5 ? 'Confidants' : 'Social Links';
    const negoLabel = isP5 ? 'Shadow Negotiation' : (isP3 ? 'Shuffle Time & Arcana' : 'Shuffle Time & Negotiation');

    const guide = tab => () => { S.guideTab = tab; navigate('guides'); };
    const list = mode => () => { S.listMode = mode; navigate(mode === 'personas' || mode === 'enemies' || mode === 'classroom' ? 'list' : mode); };
    // Mirrors the Android game menu: one card per section, with a button for each part
    const sections = [
        { title:'Today & Links', icon:'Classroom Answers', sub: todaySummary(), parts:[
            { label:'Today', action:()=>openToday() },
            { label: isP5 ? 'Class & TV Quiz' : 'Classroom', action:list('classroom') },
            { label:slLabel, action:()=>openSocialLinks() } ] },
        { title:'Personas & Fusion', icon:'Personas', parts:[
            { label:'Personas', action:list('personas') },
            { label:'Fusion', action:()=>openFusion() },
            { label:'Skills', action:list('skills') },
            { label:'Party', action:guide('party') } ] },
        { title:'Requests & Quests', icon:'Requests & Quests', parts:[
            { label:'Checklist', action:list('requests') },
            { label:'Quest guides', action:guide('quest') } ] },
        { title:'Battle', icon:'Enemies', parts:[
            { label:'Enemies', action:list('enemies') },
            { label:'Bosses', action:guide('boss') },
            { label:negoLabel, action:()=>openNegotiation() } ] },
        { title:'Items', icon:'Items', parts:[
            { label:'Items & shops', action:list('items') } ] }
    ];

    window._catActions = {};
    document.getElementById('categoryList').innerHTML = playthroughEntry() + sections.map((sec, i) => {
        sec.parts.forEach((p, j) => { window._catActions[`${i}:${j}`] = p.action; });
        return `
        <div class="menu-section" style="--game:${color}">
            <button type="button" class="menu-section-head" onclick="categoryAction('${i}:0')">
                <span class="category-icon">${CAT_ICONS[sec.icon]||''}</span>
                <span class="menu-section-text"><strong>${sec.title}</strong><span>${escHtml(sec.sub || sec.parts.map(p => p.label).join(' · '))}</span></span>
                <span class="category-chevron" style="color:${color}">${CHEVRON_SVG}</span>
            </button>
            ${sec.parts.length > 1 ? `<div class="menu-section-parts">${sec.parts.map((p, j) => `<button type="button" class="sort-chip" onclick="categoryAction('${i}:${j}')">${escHtml(p.label)}</button>`).join('')}</div>` : ''}
        </div>`;
    }).join('');
}

function categoryAction(label) {
    if (window._catActions && window._catActions[label]) window._catActions[label]();
}

function openGuides() {
    if (S.guideTab === 'day') S.guideTab = 'boss';
    navigate('guides');
}

function openNegotiation() {
    navigate('negotiation');
}

function openSocialLinks() {
    // P3P: respect protagonist setting
    if (S.game==='p3p') {
        SL_PATHS['p3p'] = S.settings.p3pProtagonist==='FEMC'
            ? './data/social-links/p3p_femc_social_links.json'
            : './data/social-links/p3p_male_social_links.json';
    }
    // P5/P5R shared file, filter by game inside
    S.slData = null; S.slQuery = '';
    navigate('sociallinks');
}

function openFusion() {
    return navigate('fusion');
}

/* ── List Screen ───────────────────────────────────────────────────────────── */
function buildListScreen(mode) {
    if (mode) S.listMode = mode;
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    const titles = { personas:'Personas', enemies:'Enemies', classroom:'Classroom Answers' };
    document.getElementById('listScreenTitle').textContent = titles[S.listMode]||'';
    renderEpisodeSwitch('listEpisodes', S.listMode === 'personas');

    // Sort bar (personas and enemies)
    const sortBar = document.getElementById('sortBar');
    const favChip = `<button class="sort-chip fav-chip ${S.favOnly?'active':''}"
            style="flex:0 0 auto;${S.favOnly?`color:${color};background:${color}22`:''}"
            onclick="toggleFavOnly()" title="Favorites only" aria-label="Favorites only">&#x2665;</button>`;
    if (S.listMode==='personas') {
        sortBar.style.display='flex';
        const arcanas = [...ARCANA, ...(EXTRA_ARCANA[S.game] || [])];
        const arcanaSelect = `
            <select id="arcanaFilter" class="sort-chip arcana-select" aria-label="Arcana filter" onchange="onArcanaFilter(this.value)" style="background:#1E1E1E;color:#fff;border:1px solid #333;border-radius:16px;padding:4px 10px;font-size:.75rem;cursor:pointer;">
                <option value="">All Arcanas</option>
                ${arcanas.map(a => `<option value="${a}" ${S.arcanaFilter===a?'selected':''}>${a === 'Hanged' ? 'Hanged Man' : a}</option>`).join('')}
            </select>`;
        sortBar.innerHTML = ['arcana','level','name'].map(opt=>`
            <button class="sort-chip ${S.sort===opt&&!listFilters('personas').stat?'active':''}"
                    style="${S.sort===opt&&!listFilters('personas').stat?`color:${color};background:${color}22`:''}"
                    onclick="setSort('${opt}','${color}')">
                ${opt[0].toUpperCase()+opt.slice(1)}
            </button>`).join('') + arcanaSelect + filterButtonHtml('personas', color) + favChip;
    } else if (S.listMode==='enemies') {
        sortBar.style.display='flex';
        const aigisChip = (S.game === 'p3r' && S.settings.showEpisodeAigis) ? `
            <button class="sort-chip ${S.aigisOnly?'active':''}"
                    style="flex:0 0 auto;${S.aigisOnly?`color:#38BDF8;background:rgba(2,132,199,0.18)`:''}"
                    onclick="toggleAigisOnly()" title="Episode Aigis only">Aigis Only</button>` : '';
        sortBar.innerHTML = [['level','Level'],['name','Name'],['hp','HP']].map(([opt,label])=>`
            <button class="sort-chip ${S.enemySort===opt?'active':''}"
                    style="${S.enemySort===opt?`color:${color};background:${color}22`:''}"
                    onclick="setEnemySort('${opt}')">
                ${label} ${S.enemySort===opt?`<span aria-hidden="true">${S.enemySortDir===1?'&#x25B2;':'&#x25BC;'}</span><span class="sr-only">${S.enemySortDir===1?'ascending':'descending'}</span>`:''}
            </button>`).join('') + aigisChip + filterButtonHtml('enemies', color) + favChip;
    } else { sortBar.style.display='none'; }

    // Tab bar (enemies only)
    const tabBar = document.getElementById('tabBar');
    if (S.listMode==='enemies') {
        tabBar.style.display='flex';
        tabBar.innerHTML = ['enemies','mini_bosses','main_bosses'].map(t=>`
            <button class="tab-item ${S.enemyTab===t?'active':''}" id="etab-${t}"
                    onclick="setEnemyTab('${t}')">${t.replace('_',' ')}</button>`).join('');
    } else { tabBar.style.display='none'; }

    document.getElementById('searchInput').value = S.query;
    document.getElementById('searchClear').style.display = S.query?'block':'none';
    loadAndRender(color);
}

async function loadAndRender(color) {
    const key = `${S.listMode}_${S.game}`;
    if (!S.rawData[key]) {
        showLoading();
        try {
            const paths = { 
                personas: PERSONA_PATHS, 
                enemies: ENEMY_PATHS, 
                classroom: CLASSROOM_PATHS,
                items: ITEM_PATHS,
                skills: SKILL_PATHS,
                requests: REQUEST_PATHS
            };
            const path = paths[S.listMode]?.[S.game];
            if (!path) { showEmpty('No data available'); return; }
            const r = await fetch(path);
            if (!r.ok) throw new Error(r.statusText);
            const loaded = await r.json();
            if (paths[S.listMode]?.[S.game] !== path) return;
            S.rawData[key] = loaded;
        } catch(e) { showEmpty('Failed to load: '+e.message); return; }
    }
    renderList(S.rawData[key], color);
}

function renderList(data, color) {
    const q = foldText(S.query);
    const el = document.getElementById('listContent');
    if (S.listMode==='personas')  renderPersonas(data, q, color, el);
    else if (S.listMode==='enemies')   renderEnemies(data, q, color, el);
    else if (S.listMode==='classroom') renderClassroom(data, q, el);
}

function onArcanaFilter(val) {
    S.arcanaFilter = val;
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    loadAndRender(color);
}

/* ── Shared Content Filters ────────────────────────────────────────────────── */
const DLC_NAMES_BY_GAME = {
    p3r: new Set(['Arsene','Captain Kidd','Zorro','Carmen','Goemon','Johanna','Milady',
                  'Robin Hood','Cendrillon','Satanael','Seiten Taisei A','Mercurius',
                  'Hecate','Kamu Susano-o','Anat','Astarte','Loki A','Vanadis',
                  'Izanagi','Magatsu-Izanagi','Kaguya']),
    p5:  new Set(['Izanagi','Izanagi Picaro','Orpheus','Orpheus Picaro','Ariadne',
                  'Ariadne Picaro','Asterius','Asterius Picaro','Thanatos','Thanatos Picaro',
                  'Magatsu-Izanagi','Magatsu-Izanagi Picaro','Kaguya','Kaguya Picaro',
                  'Tsukiyomi','Tsukiyomi Picaro','Messiah','Messiah Picaro']),
    p5r: new Set(['Orpheus F','Orpheus F Picaro','Izanagi','Izanagi Picaro','Orpheus',
                  'Orpheus Picaro','Raoul','Athena','Athena Picaro','Ariadne','Ariadne Picaro',
                  'Asterius','Asterius Picaro','Thanatos','Thanatos Picaro',
                  'Magatsu-Izanagi','Magatsu-Izanagi Picaro','Kaguya','Kaguya Picaro',
                  'Tsukiyomi','Tsukiyomi Picaro','Messiah','Messiah Picaro',
                  'Izanagi-no-Okami','Izanagi-no-Okami Picaro'])
};
const SPOILER_BOSS_REGEX = /adachi|sagiri|marie|kusumi|izanami|akechi|shido|yaldabaoth|maruki|azathoth|kadmon|lavenza|nyx|erebus|ryoji|chidori|\bjin\b|takaya|shadow rise|rise's shadow|mitsuo|magatsu-izanagi|\bcrow\b|\bloki\b|robin hood|samael|human sacrifice|holy grail|god of control|yoshizawa|cendrillon|caroline & justine|colosseo|^\?\?\?|^(?:akihiko|ken|junpei|koromaru|yukari|mitsuru)(?: (?:sanada|amada|iori|takeba|kirijo))?$/i;

function isDlcPersona(gameId, name, p) {
    return Boolean((p && p.isDlc) || (DLC_NAMES_BY_GAME[gameId] && DLC_NAMES_BY_GAME[gameId].has(name)));
}

/* ── Personas & Compendium Registration ────────────────────────────────────── */
/* Episode Aigis has its own compendium, so its registered Personas are kept apart from the main story. */
const ownedName = (gameId, name) => gameId === 'p3r' && isAigisMode() ? `aigis:${name}` : name;

const ARCANA = ['Fool', 'Magician', 'Priestess', 'Empress', 'Emperor', 'Hierophant', 'Lovers', 'Chariot', 'Justice', 'Hermit', 'Fortune', 'Strength', 'Hanged', 'Death', 'Temperance', 'Devil', 'Tower', 'Star', 'Moon', 'Sun', 'Judgement'];
const EXTRA_ARCANA = { p3fes: ['Aeon'], p3p: ['Aeon'], p3r: ['Aeon'], p4: ['World'], p4g: ['Jester', 'Aeon', 'World'], p5r: ['Faith', 'Councillor', 'World'] };

function isPersonaOwned(gameId, name) {
    if (!S.ownedPersonas || !gameId || !name) return false;
    const seriesId = inferSeriesForGame(gameId);
    name = ownedName(gameId, name);
    return S.ownedPersonas.has(`${gameId}_${name}`) || S.ownedPersonas.has(`${seriesId}_${gameId}_${name}`);
}

function toggleOwnedPersona(name, ev) {
    if (ev) ev.stopPropagation();
    if (!S.game || !name) return;
    const seriesId = S.series || inferSeriesForGame(S.game);
    const shortKey = `${S.game}_${ownedName(S.game, name)}`;
    const canonicalKey = `${seriesId}_${shortKey}`;
    const currentlyOwned = isPersonaOwned(S.game, name);
    if (currentlyOwned) {
        S.ownedPersonas.delete(shortKey);
        S.ownedPersonas.delete(canonicalKey);
    } else {
        S.ownedPersonas.add(shortKey);
    }
    saveLocal('owned_personas', JSON.stringify(Array.from(S.ownedPersonas)));

    const series = SERIES.find(s => s.id === S.series);
    const color = series?.color || '#2196F3';
    if (S.screen === 'list' && S.listMode === 'personas') {
        renderList(S.rawData[`personas_${S.game}`] || {}, color);
    }
    if (S.detail && S.detail.type === 'persona' && S.detail.name === name) {
        if (isTablet()) renderPersonaDetail(S.detail.name, S.detail.data, color);
        else renderPersonaDetail(S.detail.name, S.detail.data, color, 'detailContentPhone');
    }
}

function setOwnedFilter(mode) {
    S.ownedFilter = mode;
    const series = SERIES.find(s => s.id === S.series);
    renderList(S.rawData[`personas_${S.game}`] || {}, series?.color || '#2196F3');
}

function renderPersonas(data, q, color, el) {
    // Episode Aigis has no Social Links, so it has no ultimates
    const noUltimates = S.game === 'p3r' && isAigisMode();
    if (noUltimates && S.ownedFilter === 'ultimates') S.ownedFilter = 'all';
    const allEntries = Object.entries(data).filter(([name, p]) => {
        if (!S.settings.showDlc && isDlcPersona(S.game, name, p)) return false;
        if (!S.settings.showEpisodeAigis && p.episodeAigis) return false;
        return true;
    });
    const total = allEntries.length;
    const ownedCount = allEntries.filter(([name]) => isPersonaOwned(S.game, name)).length;
    const ownedPct = total ? Math.round((ownedCount / total) * 100) : 0;

    const compendiumBarHtml = `
        <div class="compendium-bar" style="margin-left:0;margin-right:0;margin-top:4px">
            <div class="compendium-top">
                <div class="compendium-stats">Compendium: <strong>${ownedCount} / ${total}</strong> Registered (${ownedPct}%)</div>
                <div class="compendium-filters">
                    <button class="compendium-pill ${S.ownedFilter==='all'?'active':''}" onclick="setOwnedFilter('all')">All</button>
                    <button class="compendium-pill ${S.ownedFilter==='owned'?'active':''}" onclick="setOwnedFilter('owned')">Registered (${ownedCount})</button>
                    <button class="compendium-pill ${S.ownedFilter==='missing'?'active':''}" onclick="setOwnedFilter('missing')">Missing (${total - ownedCount})</button>
                    ${noUltimates ? '' : `<button class="compendium-pill ${S.ownedFilter==='ultimates'?'active':''}" onclick="setOwnedFilter('ultimates')">Ultimates</button>`}
                </div>
            </div>
            <div class="req-progress-bar"><div class="req-progress-fill" style="width:${ownedPct}%;background:${color}"></div></div>
        </div>`;

    let items = allEntries.filter(([name, p]) =>
        textMatch(q, name, p.arcana || p.race));
    if (S.arcanaFilter) items = items.filter(([name, p]) => (p.arcana||p.race||'').toLowerCase() === S.arcanaFilter.toLowerCase());
    if (S.favOnly) items = items.filter(([name])=>isFavorite('persona', name));
    items = items.filter(([name, p]) => personaPassesFilters(name, p));
    if (S.ownedFilter === 'owned') items = items.filter(([name]) => isPersonaOwned(S.game, name));
    else if (S.ownedFilter === 'missing') items = items.filter(([name]) => !isPersonaOwned(S.game, name));
    else if (S.ownedFilter === 'ultimates') items = sortUltimates(items.filter(([, p]) => requiredMaxArcana(p)));

    if (!items.length) {
        const emptyMsg = S.favOnly
            ? 'No favorites yet. Open a persona and tap the heart icon.'
            : S.ownedFilter === 'owned'
                ? 'No personas registered yet. Tap the check button on any persona row to mark it registered.'
                : S.ownedFilter === 'missing'
                    ? 'Compendium 100% registered for the current filters.'
                    : 'No personas found';
        el.innerHTML = compendiumBarHtml + `<div class="empty-state">${emptyMsg}</div>`;
        return;
    }

    let html = compendiumBarHtml + ((q || S.favOnly || S.ownedFilter !== 'all' || S.arcanaFilter || activeFilterCount('personas')) ? `<div class="result-count">${items.length} of ${total} shown</div>` : '');
    if (S.ownedFilter === 'ultimates') {
        items.forEach(([name,p]) => { html += personaRow(name,p,color); });
    } else if (listFilters('personas').stat) {
        const stat = listFilters('personas').stat;
        items.sort((a, b) => statSortValue(b[1], stat) - statSortValue(a[1], stat) || a[0].localeCompare(b[0]));
        items.forEach(([name,p]) => { html += personaRow(name,p,color); });
    } else if (S.sort==='arcana') {
        const grouped = {};
        items.forEach(([name,p]) => {
            const a = p.arcana||p.race||'Unknown';
            (grouped[a]||(grouped[a]=[])).push([name,p]);
        });
        Object.keys(grouped).sort().forEach(arcana => {
            html += `<div class="arcana-header">
                <div class="arcana-bar" style="background:${color}"></div>
                <div class="arcana-label" style="color:${color}">${arcana}</div>
            </div>`;
            grouped[arcana].forEach(([name,p]) => { html += personaRow(name,p,color); });
        });
    } else {
        if (S.sort==='level') items.sort((a,b)=>((a[1].level??a[1].lvl??0)-(b[1].level??b[1].lvl??0)));
        if (S.sort==='name')  items.sort((a,b)=>a[0].localeCompare(b[0]));
        items.forEach(([name,p]) => { html += personaRow(name,p,color); });
    }
    el.innerHTML = html;
}

function personaRow(name, p, color) {
    const level = p.level??p.lvl??'?';
    const arcana = p.arcana||p.race||'Unknown';
    const skills = p.skills ? Object.keys(p.skills).length : 0;
    const weakRow = renderWeaknessRow(p, S.game);
    const isFav = isFavorite('persona', name);
    const isOwned = isPersonaOwned(S.game, name);
    const imgUrl = getPersonaImageFilename(name);
    return `<div class="row-card persona-row-card" onclick="openPersona('${esc(name)}')">
        <div class="persona-avatar-box">
            <img src="${imgUrl}" class="persona-avatar-img" alt="" loading="lazy"
                 onload="this.classList.add('loaded')"
                 onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'">
            <div class="persona-avatar-fallback" style="display:none;background:${color}22;color:${color}">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/></svg>
            </div>
            <div class="level-badge-pill" style="background:${color};color:${S.series==='p4'?'#000':'#fff'}"><span class="sr-only">Level </span>${level}</div>
        </div>
        <div class="row-main">
            <div class="row-name-line">
                <span class="row-name">${name}</span>
                ${isFav?` <span class="fav-mark" style="color:${color}"><span aria-hidden="true">&#x2665;</span><span class="sr-only">Favorite</span></span>`:''}
                <span class="arcana-tag" style="border-color:${color}44;color:${color};background:${color}15">${arcana}</span>
                ${p.isDlc?`<span class="arcana-tag" style="border-color:#FFD70044;color:#FFD700;background:rgba(255,215,0,0.12);font-weight:700">DLC</span>`:''}
                ${ultimateBadge(p)}
            </div>
            ${weakRow}
        </div>
        <div class="row-meta">
            ${skills?`<div class="row-hint">${skills} skills</div>`:''}
            <button class="reg-check-btn ${isOwned?'registered':''}" onclick="toggleOwnedPersona('${esc(name)}', event)" title="${isOwned?'Registered in Compendium':'Mark Registered in Compendium'}" aria-label="Registered, ${escHtml(name)}" aria-pressed="${isOwned}">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
            </button>
            <div class="row-chevron" style="color:${color}">${CHEVRON_SVG}</div>
        </div>
    </div>`;
}

function renderWeaknessRow(p, gameId) {
    const aff = parsePersonaAffinities(p, gameId);
    const weak = aff.weak || [];
    const res = aff.resist || [];
    if (!weak.length && !res.length) return '';
    let html = '<div class="weakness-row">';
    html += affinityBadges('weak', 'Wk', 'Weak', weak, 4) + affinityBadges('resist', 'Rs', 'Resists', res, 2);
    html += '</div>';
    return html;
}

// The code in front keeps the meaning clear without the badge color
function affinityBadges(cls, code, label, list, max) {
    if (!list.length) return '';
    return `<span class="aff-group"><span class="sr-only">${label}: ${list.join(', ')}. </span><span class="aff-tag" aria-hidden="true">${code}</span>`
        + list.slice(0, max).map(e => `<span class="${cls}-label" aria-hidden="true">${e.slice(0,2)}</span>`).join('') + '</span>';
}

/* ── Enemies ───────────────────────────────────────────────────────────────── */
// Multi-part bosses store HP on their phases or parts. Unknown HP shows as ??
function revealSpoiler(name) {
    markRevealed(S.game, 'boss|' + name);
    buildListScreen();
}

function enemyHp(e) {
    const sum = list => (list || []).reduce((t, x) => t + (x.hp || 0), 0);
    return e.hp || sum(e.phases) || sum(e.parts) || '??';
}

function renderEnemies(data, q, color, el) {
    const rawAll = Array.isArray(data) ? data.map(e=>[e.name,e]) : Object.entries(data);
    const all = rawAll.filter(([,e]) => {
        if (S.game === 'p3r' && !S.settings.showEpisodeAigis && e.episodeAigis) return false;
        return true;
    });
    const enemies    = all.filter(([,e])=>!e.isMiniBoss&&!e.isBoss);
    const miniBosses = all.filter(([,e])=>e.isMiniBoss);
    const mainBosses = all.filter(([,e])=>e.isBoss);
    ['enemies','mini_bosses','main_bosses'].forEach((t,i)=>{
        const btn = document.getElementById('etab-'+t);
        if (btn) btn.textContent = `${t.replace('_',' ')} (${[enemies,miniBosses,mainBosses][i].length})`;
    });
    let pool = S.enemyTab==='enemies'?enemies:S.enemyTab==='mini_bosses'?miniBosses:mainBosses;
    const total = pool.length;
    if (q) pool = pool.filter(([name, e]) => textMatch(q, name, e.arcana, e.area));
    if (S.favOnly) pool = pool.filter(([name])=>isFavorite('enemy', name));
    if (S.aigisOnly) pool = pool.filter(([,e])=>e.episodeAigis);
    pool = pool.filter(([, e]) => enemyPassesFilters(e));
    if (!pool.length) { showEmpty(S.favOnly ? 'No favorites yet. Open an enemy and tap the heart.' : (S.aigisOnly ? 'No Episode Aigis enemies found' : 'No enemies found')); return; }
    const dir = S.enemySortDir;
    pool = pool.slice().sort((a,b)=>{
        if (S.enemySort==='name') return a[0].localeCompare(b[0])*dir;
        if (S.enemySort==='hp')   return ((Number(enemyHp(a[1]))||0)-(Number(enemyHp(b[1]))||0))*dir;
        return ((a[1].level||0)-(b[1].level||0))*dir;
    });
    const countLine = (q || S.favOnly || S.aigisOnly || activeFilterCount('enemies')) ? `<div class="result-count">${pool.length} of ${total} shown</div>` : '';
    el.innerHTML = countLine + pool.map(([name,e])=>{
        const elems = ELEMENTS[S.series]||ELEMENTS.p5;
        const resists = e.resists ? parseResistSummary(e.resists, elems) : '';
        const isFav = isFavorite('enemy', name);
        const imgUrl = getEnemyImageFilename(e.persona_name || name, S.game);
        const isConcealed = (e.isBoss || e.isMiniBoss) && hidesBoss(S.game, name) && !isRevealed(S.game, 'boss|' + name);

        if (isConcealed) {
            return `
            <div class="row-card enemy-row-card" onclick="event.stopPropagation(); revealSpoiler('${esc(name)}')">
                <div class="enemy-avatar-box">
                    <div class="enemy-avatar-fallback" style="display:flex;background:#2a1515;color:#E57373">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>
                    </div>
                </div>
                <div class="row-main">
                    <div class="row-name-line">
                        <span class="row-name" style="color:#E57373">Concealed Boss (Spoiler)</span>
                        <span class="sort-chip" style="font-size:0.65rem;padding:2px 6px;margin-left:6px;background:rgba(229,115,115,0.2);color:#FF9E9E">Reveal</span>
                    </div>
                    <div class="row-sub" style="color:var(--text3)">Late-game story boss hidden · Tap to view</div>
                </div>
            </div>`;
        }

        return `
        <div class="row-card enemy-row-card" onclick="openEnemy('${esc(name)}', '${esc(e.area||'')}')">
            <div class="enemy-avatar-box">
                <img src="${imgUrl}" class="enemy-avatar-img" alt="" loading="lazy"
                     onload="this.classList.add('loaded')"
                     onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'">
                <div class="enemy-avatar-fallback" style="display:none;background:${color}22;color:${color}">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
                </div>
                <div class="level-badge-pill" aria-hidden="true" style="background:${color};color:${S.series==='p4'?'#000':'#fff'}">${e.level||'?'}</div>
            </div>
            <div class="row-main">
                <div class="row-name-line">
                    <span class="row-name">${name}</span>
                    ${isFav?` <span class="fav-mark" style="color:${color}"><span aria-hidden="true">&#x2665;</span><span class="sr-only">Favorite</span></span>`:''}
                    ${e.episodeAigis ? `<span class="arcana-tag" style="border-color:#38BDF844;color:#38BDF8;background:rgba(2,132,199,0.12);font-size:.7rem;margin-left:4px">Episode Aigis</span>` : ''}
                </div>
                <div class="row-sub">${e.arcana||'Shadow'} · Lv. ${e.level||'?'}</div>
                ${resists}
                ${e.area&&e.area!=='Unknown'?`<div class="row-hint" style="font-size:.75rem;color:var(--text3);margin-top:2px">${e.area}</div>`:''}
            </div>
            <div class="row-right">
                <div class="row-hp">${enemyHp(e)} HP</div>
                <div class="row-exp">${e.exp ? `${e.exp} EXP` : ''}</div>
            </div>
        </div>`}).join('');
}

function parseResistSummary(str, elems) {
    const weak = [], res = [], nul = [], rep = [], abs = [];
    str.split('').forEach((c,i)=>{
        if(i>=elems.length) return;
        if(c==='R'){ rep.push(elems[i]); return; }  // 'R' = Repel, 'r' = Resist
        const lc=c.toLowerCase();
        if(lc==='w') weak.push(elems[i]);
        else if(lc==='s'||lc==='r') res.push(elems[i]);
        else if(lc==='n'||c==='_') nul.push(elems[i]);
        else if(lc==='p') rep.push(elems[i]);
        else if(lc==='d'||lc==='a') abs.push(elems[i]);
    });
    if(!weak.length && !res.length && !nul.length && !rep.length && !abs.length) return '';
    let html = '<div class="weakness-row">';
    html += affinityBadges('weak', 'Wk', 'Weak', weak, 4) + affinityBadges('resist', 'Rs', 'Resists', res, 2)
        + affinityBadges('null', 'Nu', 'Nulls', nul, 2) + affinityBadges('repel', 'Rp', 'Repels', rep, 2) + affinityBadges('drain', 'Dr', 'Drains', abs, 2);
    html += '</div>';
    return html;
}

/* ── Classroom ─────────────────────────────────────────────────────────────── */
function flattenClassroom(data) {
    if (Array.isArray(data)) return data;
    let items = [];
    
    // Extract everything first
    Object.entries(data).forEach(([month, monthData]) => {
        if (typeof monthData !== 'object') return;
        
        const types = monthData.Classroom || monthData.Exam ? ['Classroom', 'Exam'] : ['_root_'];
        
        types.forEach(type => {
            const section = type === '_root_' ? monthData : monthData[type];
            if (!section) return;
            
            Object.entries(section).forEach(([date, qas]) => {
                if (Array.isArray(qas)) {
                    qas.forEach(qa => items.push({ Date: date, Kind: type === '_root_' ? '' : type, ...qa }));
                }
            });
        });
    });

    // Sort chronologically: April-Dec is Year 1, Jan-Mar is Year 2
    items.sort((a, b) => {
        if (!a.Date || !b.Date) return 0;
        const [m1, d1] = a.Date.split('/').map(Number);
        const [m2, d2] = b.Date.split('/').map(Number);
        
        const mon1 = (m1 < 4) ? m1 + 12 : m1;
        const mon2 = (m2 < 4) ? m2 + 12 : m2;
        
        if (mon1 !== mon2) return mon1 - mon2;
        return d1 - d2;
    });

    return items;
}

function setClassroomFilter(filterVal) {
    S.classroomFilter = filterVal;
    const series = SERIES.find(s=>s.id===S.series);
    renderList(S.rawData[`classroom_${S.game}`]||{}, series?.color||'#2196F3');
}

function renderClassroom(data, q, el) {
    const MONTH_NAMES = ['','January','February','March','April','May','June','July','August','September','October','November','December'];
    const MONTH_SHORT = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    const all = flattenClassroom(data);

    const availableMonths = [];
    const seenMonths = new Set();
    all.forEach(qa => {
        const m = qa.Date ? parseInt(qa.Date.split('/')[0], 10) : null;
        if (m && !seenMonths.has(m)) {
            seenMonths.add(m);
            availableMonths.push(m);
        }
    });

    const curFilter = S.classroomFilter || 'all';
    const filterBarHtml = `
        <div class="filter-scroll-row" style="padding:4px 0 10px">
            <button class="sort-chip ${curFilter==='all'?'active':''}" style="${curFilter==='all'?`color:${color};background:${color}22`:''}" onclick="setClassroomFilter('all')">All (${all.length})</button>
            <button class="sort-chip ${curFilter==='exams'?'active':''}" style="${curFilter==='exams'?'color:#FF7043;background:#FF704322':''}" onclick="setClassroomFilter('exams')">Exams</button>
            ${S.game === 'p5r' ? `<button class="sort-chip ${curFilter==='crosswords'?'active':''}" style="${curFilter==='crosswords'?`color:${color};background:${color}22`:''}" onclick="setClassroomFilter('crosswords')">Crosswords</button>` : ''}
            ${S.series === 'p5' ? `<button class="sort-chip ${curFilter==='tvquiz'?'active':''}" style="${curFilter==='tvquiz'?`color:${color};background:${color}22`:''}" onclick="setClassroomFilter('tvquiz')">TV Quiz</button>` : ''}
            ${availableMonths.map(m => {
                const key = 'm_' + m;
                const active = curFilter === key;
                return `<button class="sort-chip ${active?'active':''}" style="${active?`color:${color};background:${color}22`:''}" onclick="setClassroomFilter('${key}')">${MONTH_SHORT[m]||('M'+m)}</button>`;
            }).join('')}
        </div>`;

    if (curFilter === 'crosswords' && S.game === 'p5r') { renderCrosswords(q, el, filterBarHtml); return; }
    if (curFilter === 'tvquiz' && S.series === 'p5') { renderTvQuizzes(q, el, filterBarHtml); return; }

    let items = all;
    if (curFilter === 'exams') {
        items = items.filter(qa => (qa.Kind||'').toLowerCase() === 'exam');
    } else if (curFilter.startsWith('m_')) {
        const targetM = parseInt(curFilter.slice(2), 10);
        items = items.filter(qa => (qa.Date ? parseInt(qa.Date.split('/')[0], 10) : null) === targetM);
    }
    if (q) items = items.filter(qa => textMatch(q, qa.Question, qa.Answer, qa.Date));
    if (!items.length) { el.innerHTML = filterBarHtml + `<div class="empty-state">No answers found</div>`; return; }

    let html = filterBarHtml;
    if (!q && curFilter === 'all') {
        html += renderWeeklyClassroomOutlook(all, color);
    }
    if (q || curFilter !== 'all') html += `<div class="result-count">${items.length} of ${all.length} shown</div>`;
    let lastMonth = null;
    items.forEach(qa=>{
        const month = qa.Date ? parseInt(qa.Date.split('/')[0], 10) : null;
        if (month && month !== lastMonth) {
            lastMonth = month;
            html += `<div class="arcana-header">
                <div class="arcana-bar" style="background:${color}"></div>
                <div class="arcana-label" style="color:${color}">${MONTH_NAMES[month]||('Month '+month)}</div>
            </div>`;
        }
        const isExam = (qa.Kind||'').toLowerCase() === 'exam';
        html += `
        <div class="qa-card ${isExam?'qa-card--exam':''}">
            <div style="display:flex;align-items:center;gap:8px">
                ${qa.Date?`<div class="qa-date">${qa.Date}</div>`:''}
                ${isExam?`<span class="exam-badge">EXAM</span>`:''}
            </div>
            <div class="qa-question">${qa.Question||'Question not available'}</div>
            <div class="qa-answer">${qa.Answer||'Not available'}</div>
        </div>`;
    });
    el.innerHTML = html;
}

/* ── Social Links ──────────────────────────────────────────────────────────── */
/* A link file's links for one game. Persona 5 shares Royal's file, with its own text in the "P5 ..." fields. */
function linkEntries(raw, game) {
    // Akechi can only be met in Royal. In the original his ranks come from the story.
    const storyAkechi = 'The story raises these ranks, starting on 6/10. Meeting Akechi yourself is only in Royal.';
    const own = v => v && typeof v === 'object' && 'P5 Requirements' in v ? { ...v, Requirements: v['P5 Requirements'] } : v;
    return Object.entries(raw)
        .filter(([arcana, d]) => !arcana.startsWith('EXTRA:') && !(d['P5R Exclusive'] && game === 'p5') && !(d['P4G Exclusive'] && game === 'p4'))
        .map(([arcana, d]) => {
            const ranks = d['Rank Up Progression'];
            if (game === 'p5' && d.Details?.['P5R Reworked']) return [arcana, { 'Rank 1 to 10: Auto': { Requirements: storyAkechi }, UltimatePersona: d.UltimatePersona }];
            if (game !== 'p5' || !ranks) return [arcana, d];
            return [arcana, { ...d, 'Rank Up Progression': Object.fromEntries(Object.entries(ranks).map(([k, v]) => [k, own(v)])) }];
        });
}

async function buildSocialLinksScreen() {
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    const isP5   = S.series==='p5';
    document.getElementById('slTitle').textContent = isP5 ? 'Confidants' : 'Social Links';

    if (S.game === 'p3p') {
        const isFemc = S.settings.p3pProtagonist === 'FEMC';
        SL_PATHS['p3p'] = isFemc
            ? './data/social-links/p3p_femc_social_links.json'
            : './data/social-links/p3p_male_social_links.json';
    }

    if (!S.slData) {
        document.getElementById('slContent').innerHTML = `<div class="loading-wrap"><div class="spinner"></div><div>Loading…</div></div>`;
        const game = S.game, path = SL_PATHS[game];
        const current = () => S.game === game && SL_PATHS[game] === path;
        try {
            if (!path) { document.getElementById('slContent').innerHTML=`<div class="empty-state">Not available</div>`; return; }
            const r = await fetch(path);
            if (!r.ok) throw new Error(r.statusText);
            const raw = await r.json();
            if (!current()) return; // another game was opened while this one loaded
            S.slData = linkEntries(raw, S.game);
        } catch(e) {
            if (current()) document.getElementById('slContent').innerHTML=`<div class="empty-state">Failed to load: ${e.message}</div>`;
            return;
        }
    }
    renderSlList(color);
    if (!S.statsData) loadSocialStats().then(refreshStatViews);
}

function setSlP3PProtagonist(mc) {
    S.settings.p3pProtagonist = mc;
    saveLocal('settings', JSON.stringify(S.settings));
    S.slData = null;
    buildSocialLinksScreen();
}

function getSlCharacterName(gameId, arcana) {
    const clean = (arcana||'').trim();
    const g = (gameId||'').toLowerCase();
    if (g.startsWith('p5')) {
        const map = {
            'Fool': 'Igor', 'Magician': 'Morgana', 'Priestess': 'Makoto Niijima', 'Empress': 'Haru Okumura',
            'Emperor': 'Yusuke Kitagawa', 'Hierophant': 'Sojiro Sakura', 'Lovers': 'Ann Takamaki',
            'Chariot': 'Ryuji Sakamoto', 'Justice': 'Goro Akechi', 'Hermit': 'Futaba Sakura',
            'Fortune': 'Chihaya Mifune', 'Strength': 'Caroline & Justine', 'Hanged-Man': 'Munehisa Iwai',
            'Hanged Man': 'Munehisa Iwai', 'Death': 'Tae Takemi', 'Temperance': 'Sadayo Kawakami',
            'Devil': 'Ichiko Ohya', 'Tower': 'Shinya Oda', 'Star': 'Hifumi Togo', 'Moon': 'Yuuki Mishima',
            'Sun': 'Toranosuke Yoshida', 'Judgement': 'Sae Niijima', 'Faith': 'Kasumi Yoshizawa',
            'Councillor': 'Takuto Maruki'
        };
        return map[clean] || null;
    }
    if (g.startsWith('p4')) {
        if (clean === 'Fool') return 'Investigation Team';
        if (clean === 'Magician') return 'Yosuke Hanamura';
        if (clean === 'Priestess') return 'Yukiko Amagi';
        if (clean === 'Empress') return 'Margaret';
        if (clean === 'Emperor') return 'Kanji Tatsumi';
        if (clean === 'Hierophant') return 'Ryotaro Dojima';
        if (clean === 'Lovers') return 'Rise Kujikawa';
        if (clean === 'Chariot') return 'Chie Satonaka';
        if (clean === 'Justice') return 'Nanako Dojima';
        if (clean === 'Hermit') return 'Fox (Tatsuhime Shrine)';
        if (clean === 'Fortune') return 'Naoto Shirogane';
        if (clean.startsWith('Strength (Basketball)')) return 'Kou Ichijo';
        if (clean.startsWith('Strength (Soccer)')) return 'Daisuke Nagase';
        if (clean.startsWith('Strength')) return 'Kou Ichijo / Daisuke Nagase';
        if (clean.startsWith('Hanged')) return 'Naoki Konishi';
        if (clean === 'Death') return 'Hisano Kuroda';
        if (clean === 'Temperance') return 'Eri Minami';
        if (clean === 'Devil') return 'Sayoko Uehara';
        if (clean === 'Tower') return 'Shu Nakajima';
        if (clean === 'Star') return 'Teddie';
        if (clean === 'Moon') return 'Ai Ebihara';
        if (clean.startsWith('Sun (Drama)')) return 'Yumi Ozawa';
        if (clean.startsWith('Sun (Band)')) return 'Ayane Matsunaga';
        if (clean.startsWith('Sun')) return 'Yumi Ozawa / Ayane Matsunaga';
        if (clean === 'Judgement') return 'Seekers of Truth';
        if (clean === 'Jester' || clean === 'Hunger') return 'Tohru Adachi';
        if (clean === 'Aeon') return 'Marie';
        return null;
    }
    if (g === 'p3p_femc' || (g === 'p3p' && (S.settings.p3pProtagonist === 'FEMC' || S.protagonist === 'femc'))) {
        const map = {
            'Fool': 'SEES', 'Magician': 'Junpei Iori', 'Priestess': 'Fuuka Yamagishi', 'Empress': 'Mitsuru Kirijo',
            'Emperor': 'Hidetoshi Odagiri', 'Hierophant': 'Bunkichi & Mitsuko', 'Lovers': 'Yukari Takeba',
            'Chariot': 'Rio Iwasaki', 'Justice': 'Ken Amada', 'Hermit': 'Saori Hasegawa',
            'Fortune': 'Ryoji Mochizuki', 'Strength': 'Koromaru', 'Hanged-Man': 'Maiko Oohashi',
            'Hanged Man': 'Maiko Oohashi', 'Death': 'Pharos', 'Temperance': 'Bebe (Andre)',
            'Devil': 'President Tanaka', 'Tower': 'Mutatsu (Monk)', 'Star': 'Akihiko Sanada',
            'Moon': 'Shinjiro Aragaki', 'Sun': 'Akinari Kamiki', 'Judgement': 'Nyx Annihilation Team',
            'Aeon': 'Aigis'
        };
        return map[clean] || null;
    }
    if (g.startsWith('p3')) {
        const map = {
            'Fool': 'SEES', 'Magician': 'Kenji Tomochika', 'Priestess': 'Fuuka Yamagishi', 'Empress': 'Mitsuru Kirijo',
            'Emperor': 'Hidetoshi Odagiri', 'Hierophant': 'Bunkichi & Mitsuko', 'Lovers': 'Yukari Takeba',
            'Chariot': 'Kazushi Miyamoto', 'Justice': 'Chihiro Fushimi', 'Hermit': 'Maya',
            'Fortune': 'Keisuke Hiraga', 'Strength': 'Yuko Nishiwaki', 'Hanged-Man': 'Maiko Oohashi',
            'Hanged Man': 'Maiko Oohashi', 'Death': 'Pharos', 'Temperance': 'Bebe (Andre)',
            'Devil': 'President Tanaka', 'Tower': 'Mutatsu (Monk)', 'Star': 'Mamoru Hayase',
            'Moon': 'Nozomi Suemitsu', 'Sun': 'Akinari Kamiki', 'Judgement': 'Nyx Annihilation Team',
            'Aeon': 'Aigis'
        };
        return map[clean] || null;
    }
    return null;
}

function getSlPrefKey(gameId, arcana) {
    if (gameId === 'p3p') {
        const mc = (S.settings.p3pProtagonist === 'FEMC' || S.protagonist === 'femc') ? 'femc' : 'male';
        return `p3p_${mc}_${arcana}`;
    }
    return `${gameId}_${arcana}`;
}

function togglePinSl(arcana, ev) {
    if (ev) ev.stopPropagation();
    const key = getSlPrefKey(S.game, arcana);
    if (S.pinnedSl.has(key)) {
        S.pinnedSl.delete(key);
    } else {
        S.pinnedSl.add(key);
    }
    saveLocal('pinned_sl', JSON.stringify(Array.from(S.pinnedSl)));
    const series = SERIES.find(s => s.id === S.series);
    renderSlList(series?.color || '#2196F3');
    if (S.slDetail === arcana) buildSlDetailScreen();
}

function toggleMaxSl(arcana, ev) {
    if (ev) ev.stopPropagation();
    const key = getSlPrefKey(S.game, arcana);
    if (S.maxedSl.has(key)) {
        S.maxedSl.delete(key);
        if (S.slRanks[key] === 10) {
            S.slRanks[key] = 9;
            saveLocal('sl_ranks', JSON.stringify(S.slRanks));
        }
    } else {
        S.maxedSl.add(key);
        if (S.pinnedSl.has(key)) {
            S.pinnedSl.delete(key);
            saveLocal('pinned_sl', JSON.stringify(Array.from(S.pinnedSl)));
        }
    }
    saveLocal('maxed_sl', JSON.stringify(Array.from(S.maxedSl)));
    const series = SERIES.find(s => s.id === S.series);
    renderSlList(series?.color || '#2196F3');
    if (S.slDetail === arcana) buildSlDetailScreen();
}

function toggleMaxedSlSection(color) {
    S.showMaxedSl = !S.showMaxedSl;
    renderSlList(color);
}

function renderSlRowHtml(arcana, data, color) {
    const charName = getSlCharacterName(S.game, arcana);
    const loc = data.Details?.Location || '';
    const isConcealed = hidesLink(S.game, arcana) && !isRevealed(S.game, 'link|' + arcana);

    if (isConcealed) {
        return `
        <div class="row-card" onclick="event.stopPropagation(); markRevealed(S.game, 'link|${esc(arcana)}'); renderSlList('${color}');">
            <div class="row-main">
                <div style="display:flex;align-items:center;gap:8px">
                    <span class="row-name" style="color:#E57373;font-size:1.02rem;font-weight:700">Concealed ${S.series === 'p5' ? 'Confidant' : 'Social Link'} (Spoiler)</span>
                    <span class="sort-chip" style="font-size:0.65rem;padding:2px 6px;background:rgba(229,115,115,0.2);color:#FF9E9E">Reveal</span>
                </div>
                <div class="row-sub" style="margin-top:3px;color:var(--text3)">Plot-critical ${S.series === 'p5' ? 'confidant' : 'link'} hidden · Tap to view</div>
            </div>
        </div>`;
    }

    const key = getSlPrefKey(S.game, arcana);
    const isPinned = S.pinnedSl.has(key);
    const isMaxed = S.maxedSl.has(key);
    const borderStyle = isPinned ? 'border-color:rgba(201,164,92,0.5);' : (isMaxed ? 'border-color:rgba(76,175,80,0.28);' : '');

    const pinSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="${isPinned ? '#C9A45C' : 'none'}" stroke="${isPinned ? '#C9A45C' : 'var(--text3)'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
    const checkSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="${isMaxed ? '#4CAF50' : 'var(--text3)'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>`;

    return `<div class="row-card" style="${borderStyle}" onclick="openSlDetail('${esc(arcana)}')">
        ${linkAvatar(arcana)}
        <div class="row-main">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <div class="row-name" style="font-size:1.02rem;font-weight:700">${escHtml(charName || arcana)}</div>
                ${charName ? `<span class="skill-chip-tag" style="background:${color}22;color:${color};font-size:.75rem;padding:2px 7px;border-radius:4px;font-weight:700">${escHtml(arcana)}</span>` : ''}
                ${isMaxed ? `<span style="background:rgba(76,175,80,0.16);color:#4CAF50;border:1px solid rgba(76,175,80,0.4);font-size:.65rem;padding:1px 6px;border-radius:4px;font-weight:700">MAX</span>` : slRankByKey(key) > 0 ? `<span class="rank-chip">Rank ${slRankByKey(key)}</span>` : ''}
            </div>
            ${loc ? `<div class="row-sub" style="margin-top:3px"><span style="color:var(--text3)">${escHtml(loc)}</span></div>` : ''}
            ${isMaxed ? '' : statNeedLine(arcana, slRankByKey(key))}
        </div>
        <div style="display:flex;align-items:center;gap:4px">
            <button class="icon-btn" title="${isPinned ? 'Unpin' : 'Pin to top'}" aria-label="Pinned, ${escHtml(charName || arcana)}" aria-pressed="${isPinned}" onclick="togglePinSl('${esc(arcana)}', event)" style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;border-radius:6px">${pinSvg}</button>
            <button class="icon-btn" title="${isMaxed ? 'Unmark maxed' : 'Mark maxed'}" aria-label="Maxed, ${escHtml(charName || arcana)}" aria-pressed="${isMaxed}" onclick="toggleMaxSl('${esc(arcana)}', event)" style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;border-radius:6px">${checkSvg}</button>
            <div class="row-chevron" style="color:var(--text3)">${CHEVRON_SVG}</div>
        </div>
    </div>`;
}

function renderSlList(color) {
    const q = foldText(S.slQuery);
    let items = S.slData||[];
    if (q) {
        items = items.filter(([arcana]) => {
            return textMatch(q, arcana, getSlCharacterName(S.game, arcana));
        });
    }

    const isP3P = S.game === 'p3p';
    const topHtml = (isP3P ? `
        <div class="sort-bar" style="margin-bottom:10px">
            <button class="sort-chip ${S.settings.p3pProtagonist !== 'FEMC' ? 'active' : ''}"
                    style="${S.settings.p3pProtagonist !== 'FEMC' ? `color:${color};border-color:${color}` : ''}"
                    onclick="setSlP3PProtagonist('MALE')">
                Male Protagonist
            </button>
            <button class="sort-chip ${S.settings.p3pProtagonist === 'FEMC' ? 'active' : ''}"
                    style="${S.settings.p3pProtagonist === 'FEMC' ? `color:${color};border-color:${color}` : ''}"
                    onclick="setSlP3PProtagonist('FEMC')">
                Female Protagonist
            </button>
        </div>` : '') + statSummaryRow();

    if (!items.length) { document.getElementById('slContent').innerHTML = topHtml + `<div class="empty-state">No results</div>`; return; }

    const pinnedItems = items.filter(([arcana]) => S.pinnedSl.has(getSlPrefKey(S.game, arcana)));
    const maxedItems = items.filter(([arcana]) => {
        const key = getSlPrefKey(S.game, arcana);
        return !S.pinnedSl.has(key) && S.maxedSl.has(key);
    });
    const activeItems = items.filter(([arcana]) => {
        const key = getSlPrefKey(S.game, arcana);
        return !S.pinnedSl.has(key) && !S.maxedSl.has(key);
    });

    const hasGroups = pinnedItems.length > 0 || maxedItems.length > 0;
    const isP5 = S.series === 'p5';
    let html = topHtml;

    if (pinnedItems.length > 0) {
        html += `<div class="arcana-header" style="margin-top:4px;margin-bottom:6px"><div class="arcana-bar" style="background:#C9A45C"></div><span style="color:#C9A45C;font-weight:700;font-size:.78rem;letter-spacing:.05em">PINNED (${pinnedItems.length})</span></div>`;
        html += pinnedItems.map(([arcana, data]) => renderSlRowHtml(arcana, data, color)).join('');
    }

    if (activeItems.length > 0) {
        if (hasGroups) {
            html += `<div class="arcana-header" style="margin-top:12px;margin-bottom:6px"><div class="arcana-bar" style="background:${color}"></div><span style="color:${color};font-weight:700;font-size:.78rem;letter-spacing:.05em">${isP5 ? 'CONFIDANTS' : 'SOCIAL LINKS'} (${activeItems.length})</span></div>`;
        }
        html += activeItems.map(([arcana, data]) => renderSlRowHtml(arcana, data, color)).join('');
    }

    if (maxedItems.length > 0) {
        const expanded = S.showMaxedSl || !!q;
        html += `<div class="arcana-header" role="button" tabindex="0" aria-expanded="${expanded}" onclick="toggleMaxedSlSection('${color}')" style="margin-top:12px;margin-bottom:6px;cursor:pointer;justify-content:space-between">
            <div style="display:flex;align-items:center;gap:8px">
                <div class="arcana-bar" style="background:#4CAF50"></div>
                <span style="color:#4CAF50;font-weight:700;font-size:.78rem;letter-spacing:.05em">MAXED (${maxedItems.length})</span>
            </div>
            <span style="font-size:.75rem;color:var(--text3)">${expanded ? 'Hide' : 'Show'}</span>
        </div>`;
        if (expanded) {
            html += maxedItems.map(([arcana, data]) => renderSlRowHtml(arcana, data, color)).join('');
        }
    }

    document.getElementById('slContent').innerHTML = html;
}

/* Count total ranks across both auto and progression formats */
function countRanks(data) {
    let count = 0;
    Object.keys(data).forEach(key => {
        if (['P4G Exclusive','P5R Exclusive','P5R Reworked','Details'].includes(key)) return;
        if (key === 'Rank Up Progression') {
            count += Object.keys(data[key]).length;
        } else if (typeof data[key] === 'object') {
            count++;
        }
    });
    return count;
}

function openSlDetail(arcana) {
    S.slDetail = arcana;
    if (isTablet()) {
        showSlDetailPane();
    } else {
        navigate('sldetail');
    }
}

function showSlDetailPane() {
    if (!S.slDetail||!S.slData) return;
    document.getElementById('slDetailPlaceholder').style.display = 'none';
    const paneContent = document.getElementById('slDetailPaneContent');
    paneContent.style.display = 'flex';
    document.getElementById('slDetailTitle').textContent = S.slDetail;
    buildSlDetailScreen(); // writes to #slDetailContent
    A11y.paneOpened('slDetailTitle');
}

function renderSlDetailInPane() {} // no-op, kept for compat

function buildSlDetailScreen() {
    if (!S.slDetail||!S.slData) return;
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    const entry  = S.slData.find(([a])=>a===S.slDetail);
    if (!entry) return;
    const [arcana, data] = entry;

    const phoneEl = document.getElementById('slDetailContentPhone');
    const paneEl  = document.getElementById('slDetailContent');
    const charName = getSlCharacterName(S.game, arcana);
    if (phoneEl) document.getElementById('slDetailTitlePhone').textContent = charName ? `${charName} (${arcana})` : arcana;

    const prefKey = getSlPrefKey(S.game, arcana);
    const isPinned = S.pinnedSl.has(prefKey);
    const isMaxed = S.maxedSl.has(prefKey);

    let html = `
    <div class="link-hero">${linkAvatar(arcana, 'large')}<div><strong>${escHtml(charName || arcana)}</strong>${charName ? `<span>${escHtml(arcana)}</span>` : ''}</div></div>
    <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
        <button class="sort-chip ${isPinned ? 'active' : ''}" onclick="togglePinSl('${esc(arcana)}', event)" style="${isPinned ? 'color:#C9A45C;border-color:#C9A45C;background:rgba(201,164,92,0.12)' : ''};padding:6px 12px;border-radius:6px;font-weight:600">
            ${isPinned ? 'Pinned to Top' : 'Pin to Top'}
        </button>
        <button class="sort-chip ${isMaxed ? 'active' : ''}" onclick="toggleMaxSl('${esc(arcana)}', event)" style="${isMaxed ? 'color:#4CAF50;border-color:#4CAF50;background:rgba(76,175,80,0.12)' : ''};padding:6px 12px;border-radius:6px;font-weight:600">
            ${isMaxed ? 'Maxed Out' : 'Mark Maxed'}
        </button>
    </div>` + renderRankStepper(arcana) + statNeedsCard(arcana);

    // ── Details block (Schedule / Location / Trigger) ──────────────────────
    if (data.Details && typeof data.Details === 'object') {
        html += `<div class="section-card">`;
        Object.entries(data.Details).forEach(([k, v]) => {
            if (k === 'Schedule') v = LinkAvailability.editionOf(S.game, v);
            html += `<div class="info-row"><div class="info-label">${k}</div><div class="info-val" style="text-align:right;max-width:60%">${v}</div></div>`;
        });
        html += `</div>`;
    }

    // ── Auto ranks at top level ─────────────────────────────────────────────
    Object.entries(data).forEach(([rankKey, rankVal]) => {
        if (['P4G Exclusive','P5R Exclusive','P5R Reworked','Details','Rank Up Progression','Bonus Events','Summer Festival','Phone Invitations','Gifts Guide','Gift Guide','UltimatePersona','ThirdAwakening'].includes(rankKey)) return;
        if (typeof rankVal !== 'object') return;
        const isAuto = rankKey.toLowerCase().includes('auto');
        html += `<div class="section-card">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                <div class="section-title" style="color:${color};margin-bottom:0">${rankKey}</div>
                ${isAuto ? `<span style="font-size:.7rem;font-weight:700;color:#4CAF50;background:rgba(76,175,80,.15);padding:3px 8px;border-radius:4px">AUTO</span>` : ''}
            </div>`;
        if (rankVal.Requirements) {
            html += `<div class="info-row"><div class="info-label">Requirements</div><div class="info-val" style="text-align:right;max-width:65%">${rankVal.Requirements}</div></div>`;
        }
        if (rankVal.Benefit) {
            const bName = typeof rankVal.Benefit === 'string' ? rankVal.Benefit : (rankVal.Benefit.Name || '');
            const bDesc = typeof rankVal.Benefit === 'object' ? (rankVal.Benefit.Description || '') : '';
            html += `<div class="benefit-card">
                <div style="display:flex;align-items:center;gap:6px;margin-bottom:${bDesc ? '4px' : '0'}">
                    <span class="perk-badge" style="background:${color}22;color:${color}">Perk</span>
                    <span style="font-weight:700;font-size:.85rem;color:var(--text)">${bName}</span>
                </div>
                ${bDesc ? `<div style="font-size:.8rem;color:var(--text2);line-height:1.4">${bDesc}</div>` : ''}
            </div>`;
        }
        html += `</div>`;
    });

    // ── Rank Up Progression ─────────────────────────────────────────────────
    if (data['Rank Up Progression'] && typeof data['Rank Up Progression'] === 'object') {
        Object.entries(data['Rank Up Progression']).forEach(([rankKey, rankVal]) => {
            if (typeof rankVal !== 'object') return;
            // Vanilla P5 shares the P5R file; its own requests are stored as "P5 Task" / "P5 Guide".
            if (S.game === 'p5' && (rankVal['P5 Task'] || rankVal['P5 Guide'])) {
                rankVal = { ...rankVal, Task: rankVal['P5 Task'] || rankVal.Task, Guide: rankVal['P5 Guide'] || rankVal.Guide };
            }
            html += `<div class="section-card">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                    <div class="section-title" style="color:${color};margin-bottom:0">${rankKey}</div>
                    ${rankVal['Next Pts'] > 0 ? `<span style="font-size:.75rem;color:var(--text2)">${rankVal['Next Pts']} pts needed</span>` : ''}
                </div>`;

            if (rankVal.Requirements) {
                html += `<div class="info-row" style="margin-bottom:8px"><div class="info-label">Requirements</div><div class="info-val" style="text-align:right;max-width:65%">${rankVal.Requirements}</div></div>`;
            }
            if (rankVal.Task) {
                html += `<div class="info-row" style="margin-bottom:8px"><div class="info-label">Assignment</div><div class="info-val" style="text-align:right;max-width:65%;font-weight:600;color:${color}">${rankVal.Task}</div></div>`;
            }
            if (rankVal.Guide) {
                html += `<div style="margin:8px 0;padding:8px 10px;background:rgba(255,255,255,0.03);border:1px solid var(--border);border-radius:6px">
                    <div style="font-size:.72rem;color:var(--text3);text-transform:uppercase;font-weight:700;margin-bottom:4px">Fusion Guide</div>
                    <div style="font-size:.8rem;color:var(--text2);line-height:1.4">${rankVal.Guide}</div>
                </div>`;
            }
            if (rankVal['Stat Bonus']) {
                html += `<div class="info-row" style="margin-bottom:8px"><div class="info-label">Stat Bonus</div><div class="info-val" style="text-align:right;max-width:65%;color:#4CAF50;font-weight:600">${rankVal['Stat Bonus']}</div></div>`;
            }

            if (rankVal.Benefit) {
                const bName = typeof rankVal.Benefit === 'string' ? rankVal.Benefit : (rankVal.Benefit.Name || '');
                const bDesc = typeof rankVal.Benefit === 'object' ? (rankVal.Benefit.Description || '') : '';
                html += `<div class="benefit-card">
                    <div style="display:flex;align-items:center;gap:6px;margin-bottom:${bDesc ? '4px' : '0'}">
                        <span class="perk-badge" style="background:${color}22;color:${color}">Perk</span>
                        <span style="font-weight:700;font-size:.85rem;color:var(--text)">${bName}</span>
                    </div>
                    ${bDesc ? `<div style="font-size:.8rem;color:var(--text2);line-height:1.4">${bDesc}</div>` : ''}
                </div>`;
            }

            // Dialogues
            if (Array.isArray(rankVal.Dialogues)) {
                const rankIdSafe = rankKey.replace(/[^a-zA-Z0-9]/g, '_');
                const isAnswersConcealed = S.settings.noSpoilersMode && !isRevealed(S.game, 'ans|' + arcana + '|' + rankIdSafe);

                if (isAnswersConcealed) {
                    html += `<div style="margin-top:8px;padding:10px 12px;background:rgba(255,255,255,0.04);border:1px dashed var(--border);border-radius:6px;display:flex;align-items:center;justify-content:space-between;cursor:pointer" onclick="event.stopPropagation(); markRevealed(S.game, 'ans|${esc(arcana)}|${rankIdSafe}'); buildSlDetailScreen();">
                        <div>
                            <div style="font-size:0.85rem;font-weight:700;color:var(--text)">Dialogue Choices Hidden</div>
                            <div style="font-size:0.75rem;color:var(--text3)">Tap to reveal best responses and point values</div>
                        </div>
                        <button class="sort-chip" style="font-size:0.7rem;padding:3px 8px;background:${color}22;color:${color};border-color:${color}44">Reveal</button>
                    </div>`;
                } else {
                    rankVal.Dialogues.forEach(dialogue => {
                        const isPhone = (dialogue.Question||'').toLowerCase().includes('phone');
                        if (dialogue.Question && dialogue.Question !== 'Dialogue 1' && dialogue.Question !== 'Dialogue 2' && dialogue.Question !== 'Dialogue 3') {
                            html += `<div style="font-size:.8rem;color:var(--text2);margin:8px 0 4px;font-style:italic">${dialogue.Question}</div>`;
                        }
                        if (Array.isArray(dialogue.Choices)) {
                            dialogue.Choices.forEach(choice => {
                                const pts = choice.Points || 0;
                                const ptColor = pts >= 10 ? '#4CAF50' : pts > 0 ? color : 'var(--text3)';
                                const ptLabel = pts > 0 ? `+${pts}` : pts === 0 && choice.Answer === 'Any' ? '—' : `${pts}`;
                                let flagBadge = '';
                                if (choice.Flag) {
                                    if (choice.Flag.toLowerCase().includes('romance') || choice.Flag.toLowerCase().includes('heart')) {
                                        flagBadge = `<span style="display:inline-block;padding:2px 6px;border-radius:4px;background:rgba(225,29,72,0.18);border:1px solid rgba(225,29,72,0.45);color:#FB7185;font-size:.7rem;font-weight:700;margin-right:6px">♥ ${choice.Flag}</span>`;
                                    } else if (choice.Flag.toLowerCase().includes('platonic') || choice.Flag.toLowerCase().includes('avoided')) {
                                        flagBadge = `<span style="display:inline-block;padding:2px 6px;border-radius:4px;background:rgba(2,132,199,0.18);border:1px solid rgba(2,132,199,0.45);color:#38BDF8;font-size:.7rem;font-weight:700;margin-right:6px">✦ ${choice.Flag}</span>`;
                                    } else if (choice.Flag.toLowerCase().includes('optimal')) {
                                        flagBadge = `<span style="display:inline-block;padding:2px 6px;border-radius:4px;background:rgba(76,175,80,0.18);border:1px solid rgba(76,175,80,0.45);color:#4CAF50;font-size:.7rem;font-weight:700;margin-right:6px">★ Optimal</span>`;
                                    } else {
                                        flagBadge = `<span style="display:inline-block;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,0.1);color:var(--text2);font-size:.7rem;font-weight:600;margin-right:6px">${choice.Flag}</span>`;
                                    }
                                }
                                html += `<div class="skill-row" style="margin-bottom:6px;align-items:center">
                                    <div class="skill-name" style="font-size:.875rem;font-weight:400">${isPhone ? '<span style="color:var(--text2);font-size:.75rem;margin-right:4px">[Phone]</span> ' : ''}${flagBadge}${choice.Answer}</div>
                                    <div class="skill-level" style="color:${ptColor};font-weight:700;font-size:.8rem;flex-shrink:0;margin-left:8px">${ptLabel}</div>
                                </div>`;
                            });
                        }
                    });
                }
            }

            if (Array.isArray(rankVal.Unlocks) && rankVal.Unlocks.length) {
                html += `<div style="margin-top:8px;padding:8px 10px;background:rgba(255,255,255,0.03);border:1px solid var(--border);border-radius:6px">
                    <div style="font-size:.72rem;color:var(--text3);text-transform:uppercase;font-weight:700;margin-bottom:4px">Key Item Unlocks</div>
                    <div style="font-size:.82rem;color:var(--text);font-weight:600">${rankVal.Unlocks.join(', ')}</div>
                </div>`;
            }

            html += `</div>`;
        });
    }

    if (data.UltimatePersona) {
        html += `<div class="awakening-card" style="border-color:${color}">
            <div class="awakening-title">Ultimate Persona</div>
            <div class="awakening-name">${data.UltimatePersona}</div>
            <div class="awakening-req">Unlocked at Rank 10</div>
        </div>`;
    }
    if (data.ThirdAwakening && S.game !== 'p5' && S.game !== 'p4') { // Royal and Golden only
        html += `<div class="awakening-card" style="border-color:#FFD700">
            <div class="awakening-title">Third Awakening</div>
            <div class="awakening-name">${data.ThirdAwakening.Persona || data.ThirdAwakening}</div>
            <div class="awakening-req">${data.ThirdAwakening.Requirement || 'Third Semester Event'}</div>
        </div>`;
    }

    // ── Summer Festival ─────────────────────────────────────────────────────
    if (Array.isArray(data['Summer Festival']) && data['Summer Festival'].length) {
        html += `<div class="section-card">
            <div class="section-title" style="color:${color}">Summer Festival</div>`;
        data['Summer Festival'].forEach(ev => {
            html += `<div style="font-size:.85rem;font-weight:700;color:var(--text);margin-bottom:4px">${ev.Event || 'Festival'}</div>`;
            if (ev.Question) html += `<div style="font-size:.8rem;color:var(--text2);margin-bottom:6px;font-style:italic">${ev.Question}</div>`;
            if (Array.isArray(ev.Choices)) {
                ev.Choices.forEach(c => {
                    const pts = c.Points || 0;
                    html += `<div class="skill-row" style="margin-bottom:4px;align-items:center">
                        <div class="skill-name" style="font-size:.85rem">${c.Answer}</div>
                        <div class="skill-level" style="color:#4CAF50;font-weight:700;font-size:.8rem">+${pts}</div>
                    </div>`;
                });
            }
        });
        html += `</div>`;
    }

    // ── Special Events & Hangouts (Bonus Events) ────────────────────────────
    if (Array.isArray(data['Bonus Events']) && data['Bonus Events'].length) {
        html += `<div class="section-card">
            <div class="section-title" style="color:${color}">Special Events & Hangouts</div>`;
        data['Bonus Events'].forEach(bev => {
            const title = bev.Event || (bev.Location ? `Outing: ${bev.Location}` : 'Special Event');
            html += `<div style="margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--border)">
                <div style="font-size:.875rem;font-weight:700;color:var(--text);margin-bottom:2px">${title}</div>`;
            if (bev['Earliest Date Available']) {
                html += `<div style="font-size:.78rem;color:var(--text3);margin-bottom:4px">Available: ${bev['Earliest Date Available']}</div>`;
            }
            if (bev.Reward) {
                html += `<div style="font-size:.8rem;color:#4CAF50;font-weight:600;margin-bottom:4px">Reward: ${bev.Reward}</div>`;
            }
            if (bev.Details) {
                html += `<div style="font-size:.8rem;color:var(--text2);margin-bottom:6px">${bev.Details}</div>`;
            }
            if (Array.isArray(bev.Dialogues)) {
                bev.Dialogues.forEach(d => {
                    if (d.Question && !d.Question.startsWith('Dialogue')) {
                        html += `<div style="font-size:.78rem;color:var(--text3);margin:4px 0 2px;font-style:italic">${d.Question}</div>`;
                    }
                    if (Array.isArray(d.Choices)) {
                        d.Choices.forEach(c => {
                            const pts = c.Points || 0;
                            const ptColor = pts > 0 ? color : 'var(--text3)';
                            html += `<div class="skill-row" style="margin-bottom:4px;align-items:center">
                                <div class="skill-name" style="font-size:.85rem">${c.Answer}</div>
                                <div class="skill-level" style="color:${ptColor};font-weight:700;font-size:.8rem">${pts > 0 ? `+${pts}` : '—'}</div>
                            </div>`;
                        });
                    }
                });
            }
            html += `</div>`;
        });
        html += `</div>`;
    }

    // ── Phone Invitations (Sunday Hangouts) ─────────────────────────────────
    if (Array.isArray(data['Phone Invitations']) && data['Phone Invitations'].length) {
        html += `<div class="section-card">
            <div class="section-title" style="color:${color}">Phone Invitations (Sunday Hangouts)</div>`;
        data['Phone Invitations'].forEach(pi => {
            html += `<div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border)">
                <div style="font-size:.8rem;font-weight:700;color:var(--text2);margin-bottom:2px">Rank ${pi.Rank || '—'} Call</div>
                <div style="font-size:.82rem;color:var(--text);margin-bottom:6px;font-style:italic">"${pi.Question}"</div>`;
            if (Array.isArray(pi.Choices)) {
                pi.Choices.forEach(c => {
                    const pts = c.Points || 0;
                    html += `<div class="skill-row" style="margin-bottom:4px;align-items:center">
                        <div class="skill-name" style="font-size:.85rem">${c.Answer}</div>
                        <div class="skill-level" style="color:#4CAF50;font-weight:700;font-size:.8rem">+${pts}</div>
                    </div>`;
                });
            }
            html += `</div>`;
        });
        html += `</div>`;
    }

    // ── Gifts Guide ─────────────────────────────────────────────────────────
    const gifts = data['Gifts Guide'] || data['Gift Guide'];
    if (Array.isArray(gifts) && gifts.length) {
        html += `<div class="section-card">
            <div class="section-title" style="color:${color}">Gift Guide</div>
            <div style="display:grid;gap:6px">`;
        gifts.forEach(g => {
            const pts = g.Points || 0;
            const ptColor = pts >= 50 ? '#4CAF50' : pts >= 30 ? color : 'var(--text2)';
            html += `<div class="skill-row" style="align-items:center">
                <div class="skill-name" style="font-size:.85rem;font-weight:500">${g.Item || g.Name || 'Gift'}</div>
                <div class="skill-level" style="color:${ptColor};font-weight:700;font-size:.82rem">+${pts} pts</div>
            </div>`;
        });
        html += `</div></div>`;
    }

    const content = html || `<div class="empty-state">No data available</div>`;
    if (paneEl)  { paneEl.innerHTML  = content; paneEl.scrollTop  = 0; }
    if (phoneEl) { phoneEl.innerHTML = content; phoneEl.scrollTop = 0; }
}

function onSlSearch(val) {
    S.slQuery = val;
    document.getElementById('slSearchClear').style.display = val?'block':'none';
    const series = SERIES.find(s=>s.id===S.series);
    debounceSearch(()=>renderSlList(series?.color||'#2196F3'));
}
function clearSlSearch() { document.getElementById('slSearch').value=''; onSlSearch(''); }

/* ── Detail Screen ─────────────────────────────────────────────────────────── */
function openPersona(name) {
    const key = `personas_${S.game}`;
    const data = S.rawData[key];
    if (!data||!data[name]) return;
    recordRecent('persona', S.series, S.game, name);
    S.detail = {type:'persona', name, data:data[name]};
    if (isTablet()) {
        showListDetailPane();
    } else {
        navigate('detail');
    }
}
function openEnemy(name, area) {
    const key = `enemies_${S.game}`;
    const data = S.rawData[key];
    if (!data) return;
    const enemy = Array.isArray(data)
        ? (area ? data.find(e => e.name === name && e.area === area) : null) || data.find(e => e.name === name)
        : data[name];
    if (!enemy) return;
    recordRecent('enemy', S.series, S.game, enemy.name || name);
    S.detail = {type:'enemy', name, data:enemy};
    if (isTablet()) {
        showListDetailPane();
    } else {
        navigate('detail');
    }
}

function showListDetailPane() {
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    document.getElementById('listDetailPlaceholder').style.display = 'none';
    const paneContent = document.getElementById('listDetailContent');
    paneContent.style.display = 'flex';
    document.getElementById('listDetailTitle').textContent = S.detail.name;
    const isFav = isFavorite(S.detail.type, S.detail.name);
    const heartFilled = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
    const heartEmpty = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z"/></svg>`;
    document.getElementById('favBtn').innerHTML = isFav ? heartFilled : heartEmpty;
    document.getElementById('favBtn').style.color = isFav ? color : '';
    if (S.detail.type==='persona') renderPersonaDetail(S.detail.name, S.detail.data, color);
    else renderEnemyDetail(S.detail.name, S.detail.data, color);
    A11y.paneOpened('listDetailTitle');
}

function renderDetailInPane() {} // no-op, kept for compat

function buildDetailScreen() {
    if (!S.detail) return;
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    document.getElementById('detailTitle').textContent = S.detail.name;
    const isFav = isFavorite(S.detail.type, S.detail.name);
    const heartFilled = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
    const heartEmpty = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z"/></svg>`;
    document.getElementById('favBtnPhone').innerHTML = isFav ? heartFilled : heartEmpty;
    document.getElementById('favBtnPhone').style.color = isFav ? color : '';
    if (S.detail.type==='persona') renderPersonaDetail(S.detail.name, S.detail.data, color, 'detailContentPhone');
    else renderEnemyDetail(S.detail.name, S.detail.data, color, 'detailContentPhone');
}

function selectPersona(name) {
    openPersona(name);
}

async function openFusionForPersona(name) {
    const gameId = S.game;
    S.fusion.mode = 'reverse';
    await openFusion();
    if (S.screen === 'fusion' && S.game === gameId) selectFusionPersona(name);
}

function renderPersonaDetailHtml(name, p, color) {
    const stats = p.stats||[];
    const maxStat = stats.length?Math.max(...stats,1):1;
    const statLabels = ['STR','MAG','END','AGI','LUK'];
    const level = p.level??p.lvl??'?';
    const arcana = p.arcana||p.race||'Unknown';
    const imgUrl = getPersonaImageFilename(name);
    const isOwned = isPersonaOwned(S.game, name);

    let html = `
    <div class="detail-hero detail-hero--enhanced" style="--hero-color:${color}">
        <div class="detail-hero-backdrop" style="background:radial-gradient(circle at 80% 40%, ${color}40 0%, transparent 70%)"></div>
        <div class="detail-hero-layout">
            <div class="detail-hero-left">
                <div class="detail-level-box" style="background:${color}18;border:1px solid ${color}44">
                    <div class="detail-level-label" style="color:${color}">Lv.</div>
                    <div class="detail-level-num" style="color:${color}">${level}</div>
                </div>
                <div class="detail-hero-info">
                    <div class="detail-hero-name">${name}</div>
                    <div class="detail-hero-arcana">${arcana} Arcana ${p.isDlc ? `<span class="arcana-tag" style="border-color:#FFD70044;color:#FFD700;background:rgba(255,215,0,0.12);font-weight:700;margin-left:6px">DLC</span>` : ''}</div>
                    ${p.trait?`<div class="detail-hero-trait" style="color:${color}">Trait: ${p.trait}</div>`:''}
                    ${p.inherits?`<div style="font-size:.8rem;color:var(--text3);margin-top:2px">Inherits: <strong style="color:var(--text2)">${escHtml(inheritanceText(S.game, p.inherits).label)}</strong></div>`:''}
                </div>
            </div>
            <div class="detail-hero-art-container">
                <img src="${imgUrl}" class="detail-hero-photo" alt="" onerror="this.parentElement.style.display='none'">
            </div>
        </div>
        <div class="detail-hero-actions" style="flex-wrap:wrap">
            <button class="hero-action-btn" onclick="openFusionForPersona('${esc(name)}')">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14l-5-5 1.41-1.41L12 14.17l7.59-7.59L21 8l-9 9z"/></svg>
                Fusion Recipes
            </button>
            <button class="hero-action-btn" style="${isOwned?'background:rgba(76,175,80,0.16);border-color:rgba(76,175,80,0.45);color:#4CAF50':''}" onclick="toggleOwnedPersona('${esc(name)}', event)">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
                ${isOwned ? 'Registered' : 'Register'}
            </button>
        </div>
    </div>`;

    if (p.description) html += `<div class="desc-box">${p.description}</div>`;
    if (p.unlock) html += `<div class="unlock-box"><div class="unlock-icon"><svg viewBox="0 0 24 24" width="20" height="20" fill="#FFD700"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg></div><div><div class="unlock-label">Unlock</div><div class="unlock-text">${p.unlock}</div></div></div>`;

    html += `<div class="section-card">
        <div class="section-title">Elemental Affinities</div>
        ${renderPersonaAffinityMatrixHtml(p, S.game)}
    </div>`;

    if (p.item || p.itemr) {
        html += `<div class="section-card" style="border-color:rgba(255,215,0,0.32)">
            <div class="section-title" style="color:#FFD700">Itemization (Electric Chair / Transmute)</div>
            ${p.item ? `<div style="font-size:.88rem;color:var(--text);margin-bottom:4px">Item: <strong>${p.item}</strong></div>` : ''}
            ${p.itemr ? `<div style="font-size:.85rem;color:#FFD700">Fusion Alarm Item: <strong>${p.itemr}</strong></div>` : ''}
        </div>`;
    }

    if (p.heart) {
        html += `<div class="section-card" style="border-color:rgba(233,30,99,0.32)">
            <div class="section-title" style="color:#E91E63">Heart Item (Level Up Reward)</div>
            <div style="font-size:.88rem;color:var(--text)">Produces: <strong>${p.heart}</strong></div>
        </div>`;
    }

    if (stats.length>=5) {
        html += `<div class="section-card"><div class="section-title">Base Stats</div>`;
        statLabels.forEach((lbl,i)=>{
            const pct = Math.round((stats[i]/maxStat)*100);
            html += `<div class="stat-row">
                <div class="stat-label">${lbl}</div>
                <div class="stat-bar-wrap"><div class="stat-bar-fill" style="width:${pct}%;background:${color}"></div></div>
                <div class="stat-val">${stats[i]}</div>
            </div>`;
        });
        html += `</div>`;
    }

    if (p.inherits) {
        html += renderInheritanceSection(S.game, p.inherits);
    }

    if (p.skills&&Object.keys(p.skills).length) {
        html += `<div class="section-card"><div class="section-title">Skills (${Object.keys(p.skills).length}) <span style="font-size:.72rem;font-weight:400;color:var(--text3);text-transform:none;letter-spacing:0">· Tap a skill to inspect</span></div>`;
        Object.entries(p.skills).forEach(([skill,lvl])=>{
            const label = lvl<1?'Innate':lvl>=100?'Special':`Lv. ${Math.floor(lvl)}`;
            const lcolor = lvl<1?color:lvl>=100?'#FFD700':'var(--text2)';
            html += `<div class="skill-row-wrap" data-skill="${esc(skill)}">
                <div class="skill-row skill-row--interactive" onclick="toggleInlineSkillDetail(this.parentElement, '${esc(skill)}')">
                    <div class="skill-name">${skill}</div>
                    <div class="skill-level" style="color:${lcolor}">${label}</div>
                </div>
                <div class="skill-expand-box"></div>
            </div>`;
        });
        html += `<div style="margin-top:10px">
            <button class="slot-action-btn" style="width:100%;padding:10px 14px;font-size:.85rem;font-weight:700;color:${color}" onclick="setSkillRoutePreload('${esc(name)}', null)">
                <span>Inherit a Desired Skill (Find Fusion Route)</span>${CHEVRON_SM_SVG}
            </button>
        </div>`;
        html += `</div>`;
    }

    if (p.skills && INHERIT_FAMILY[S.game]) html += buildPlannerSectionHtml(name, color);

    return html;
}

function renderPersonaDetail(name, p, color, containerId) {
    const el = document.getElementById(containerId||'detailContent');
    if (!el) return;
    el.innerHTML = renderPersonaDetailHtml(name, p, color);
    el.scrollTop = 0;
}

function renderEnemyDetail(name, e, color, containerId) {
    const el = document.getElementById(containerId||'detailContent');
    if (!el) return;
    const isBoss = e.isBoss || e.isMiniBoss;
    const elems = ELEMENTS[S.series]||ELEMENTS.p5;
    const imgUrl = e.image || getEnemyImageFilename(e.persona_name || name, S.game);

    let html = '';
    // Hero Section
    if (isBoss) {
        html += `<div class="boss-hero" style="background:${color}11">
            <img src="${imgUrl}" class="boss-image" alt="" onerror="this.style.display='none'">
            <div class="boss-name" style="color:${color}">${name}</div>
            <div style="font-size:1rem;color:var(--text2);margin-top:4px">${e.arcana||'Shadow'} · Level ${e.level||'?'}${e.episodeAigis ? ' · <span style="color:#38BDF8;font-weight:700">Episode Aigis</span>' : ''}</div>
            <div class="boss-stats-grid">
                <div class="boss-stat-box"><div class="boss-stat-val">${enemyHp(e)}</div><div class="boss-stat-label">HP</div></div>
                <div class="boss-stat-box"><div class="boss-stat-val">${e.sp||'???'}</div><div class="boss-stat-label">SP</div></div>
            </div>
        </div>`;
    } else {
        html += `<div class="section-card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start">
                <div>
                    <div style="font-size:1rem;color:var(--text2)">${e.arcana||'Shadow'}${e.episodeAigis ? ' · <span style="color:#38BDF8;font-weight:700">Episode Aigis</span>' : ''}</div>
                    <div style="font-size:1.125rem;color:var(--text);margin-top:2px">Level ${e.level||'?'}</div>
                </div>
                <div style="text-align:right">
                    <div style="font-size:1.125rem;color:var(--text)">${enemyHp(e)} HP</div>
                    <div style="font-size:.875rem;color:var(--text2)">${e.sp||0} SP</div>
                </div>
            </div>
            <div style="margin-top:16px;text-align:center">
                <img src="${imgUrl}" alt="" style="max-width:100%;max-height:200px;border-radius:8px;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.6))" onerror="this.parentElement.style.display='none'">
            </div>
        </div>`;
    }

    // Negotiation Cheat Sheet for P5/P5R
    if (S.series === 'p5' && !isBoss) {
        if (!S.negoData) ensureNegotiationLoaded().then(data => { if (data && S.detail?.data === e) renderEnemyDetail(name, e, color, containerId); });
        // By the shadow's own name: the same Persona can have another personality under another title
        const personality = negoShadows().find(s => s.name === name)?.personality;
        const matrix = S.negoData?.p5?.personality_matrix?.[personality];

        if (matrix) html += `
        <div class="section-card" style="border-color:${matrix.color}44">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <div class="section-title" style="margin:0">Shadow Negotiation</div>
                <span class="route-step-badge" style="background:${matrix.color}22;color:${matrix.color}">${personality}</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px">
                <div class="nego-row-badge"><span>Best Response [Likes]:</span><span class="nego-badge-best">${matrix.best_type}</span></div>
                <div class="nego-row-badge"><span>Neutral Response [OK]:</span><span class="nego-badge-ok">${matrix.ok_type}</span></div>
                <div class="nego-row-badge"><span>Worst Response [Hates]:</span><span class="nego-badge-bad">${matrix.bad_type}</span></div>
            </div>
            <button class="slot-action-btn" style="width:100%;margin-top:10px;font-size:.82rem" onclick="openNegotiation()"><span>Open Negotiation Guide</span>${CHEVRON_SM_SVG}</button>
        </div>`;
    }

    if (e.version) html += `<div class="desc-box">${e.version}</div>`;
    
    // Stats (Safely handle missing stats object)
    if (e.stats && typeof e.stats === 'object') {
        html += `<div class="section-card"><div class="section-title">Stats</div>`;
        const statLabels = {strength:'Strength', magic:'Magic', endurance:'Endurance', agility:'Agility', luck:'Luck'};
        Object.entries(statLabels).forEach(([key, label]) => {
            if (e.stats[key] != null) {
                html += `<div class="info-row"><div class="info-label">${label}</div><div class="info-val">${e.stats[key]}</div></div>`;
            }
        });
        html += `</div>`;
    }

    // Resistances (In-Game Elemental Affinity Matrix)
    // Left out when only the phases or parts below have any
    if (e.resists && (/[^-]/.test(e.resists) || !(e.phases || e.parts || []).length)) {
        html += `<div class="section-card"><div class="section-title">Elemental Affinities</div>${renderResistStringMatrixHtml(e.resists, elems)}</div>`;
    }

    // Skills
    if (e.skills && e.skills.length) {
        html += `<div class="section-card"><div class="section-title">Skills (${e.skills.length}) <span style="font-size:.72rem;font-weight:400;color:var(--text3);text-transform:none;letter-spacing:0">· Tap a skill to inspect</span></div>`;
        e.skills.forEach(s => {
            html += `<div class="skill-row-wrap" data-skill="${esc(s)}">
                <div class="skill-row skill-row--interactive" onclick="toggleInlineSkillDetail(this.parentElement, '${esc(s)}')">
                    <div class="skill-name">${s}</div>
                    <div class="skill-level" style="color:var(--text3)">Inspect</div>
                </div>
                <div class="skill-expand-box"></div>
            </div>`;
        });
        html += `</div>`;
    }

    // Phases / Parts (Handle both names used in different games)
    const phases = e.phases || e.parts || [];
    if (phases.length) {
        phases.forEach(ph => {
            html += `<div class="section-card">
                <div class="section-title" style="color:${color}">${e.phases ? 'Phase: ' : ''}${ph.name}</div>
                ${ph.hp ? `<div class="info-row"><div class="info-label">HP</div><div class="info-val">${ph.hp}</div></div>` : ''}
                ${ph.sp ? `<div class="info-row"><div class="info-label">SP</div><div class="info-val">${ph.sp}</div></div>` : ''}
                ${ph.resists ? `<div style="margin-top:10px"><div class="section-title" style="font-size:.875rem;opacity:.8">Elemental Affinities</div>${renderResistStringMatrixHtml(ph.resists, elems)}</div>` : ''}
                ${ph.skills && ph.skills.length ? `<div style="margin-top:10px"><div class="section-title" style="font-size:.875rem;opacity:.8">Skills</div>${ph.skills.map(s=>`<div class="skill-row-wrap" data-skill="${esc(s)}"><div class="skill-row skill-row--interactive" style="font-size:.85rem" onclick="toggleInlineSkillDetail(this.parentElement, '${esc(s)}')"><div class="skill-name">${s}</div><div class="skill-level" style="color:var(--text3)">Inspect</div></div><div class="skill-expand-box"></div></div>`).join('')}</div>` : ''}
            </div>`;
        });
    }

    // Location & Drops
    if (e.drops || (e.area && e.area !== 'Unknown') || e.exp > 0) {
        html += `<div class="section-card"><div class="section-title">Location & Drops</div>`;
        if (e.area && e.area !== 'Unknown') html += `<div class="info-row"><div class="info-label">Area</div><div class="info-val">${e.area}</div></div>`;
        if (e.exp > 0) html += `<div class="info-row"><div class="info-label">EXP</div><div class="info-val">${e.exp}</div></div>`;
        if (e.drops) {
            if (e.drops.gem && e.drops.gem !== '-') html += `<div class="info-row"><div class="info-label">Gem</div><div class="info-val">${e.drops.gem}</div></div>`;
            if (e.drops.item && e.drops.item !== '-') html += `<div class="info-row"><div class="info-label">Item</div><div class="info-val">${e.drops.item}</div></div>`;
            if (e.drops.rare && e.drops.rare !== '-') html += `<div class="info-row" style="color:#FFD700"><div class="info-label" style="color:#FF9800">Rare Drop</div><div class="info-val">${e.drops.rare}</div></div>`;
        }
        html += `</div>`;
    }

    el.innerHTML = html || '<div class="empty-state">No details available</div>';
    el.scrollTop = 0;
}

/* ── Affinity Parsers ──────────────────────────────────────────────────────── */
function parsePersonaAffinities(p, gameId) {
    if (p.weak||p.reflects||p.absorbs||p.nullifies) {
        return { weak:p.weak||[], resist:Array.isArray(p.resists)?p.resists:[], null_:p.nullifies||[], repel:p.reflects||[], absorb:p.absorbs||[] };
    }
    const resistStr = typeof p.resists==='string'?p.resists:'';
    if (!resistStr) return {weak:[],resist:[],null_:[],repel:[],absorb:[]};
    const isP3 = p.heart!=null||p.cardlvl!=null||(gameId||'').startsWith('p3');
    const isP5 = p.trait!=null||p.item!=null||(gameId||'').startsWith('p5');
    let elems;
    if (isP3||(resistStr.length===10&&!isP5)) elems=['Slash','Strike','Pierce','Fire','Ice','Elec','Wind','Light','Dark','Almighty'];
    else if (resistStr.length===7) elems=['Phys','Fire','Ice','Elec','Wind','Light','Dark'];
    else if (resistStr.length===8) elems=['Phys','Fire','Ice','Elec','Wind','Light','Dark','Almighty'];
    else elems=['Phys','Gun','Fire','Ice','Elec','Wind','Psy','Nuke','Bless','Curse'];
    const result={weak:[],resist:[],null_:[],repel:[],absorb:[]};
    // Persona data uses 'r' for Repel and 's' for Resist (enemy data uses 'p' and 'r')
    const map={w:'weak',s:'resist',r:'repel',n:'null_','_':'null_',p:'repel',d:'absorb',a:'absorb'};
    resistStr.split('').forEach((c,i)=>{
        if(i>=elems.length) return;
        const key = map[c.toLowerCase()];
        if(key) result[key].push(elems[i]);
    });
    return result;
}
function parseResists(str, elems) {
    // 'R' means Repel while lowercase 'r' means Resist; other uppercase codes are case typos
    const map={w:'Weak',s:'Strong',r:'Resist',n:'Null','_':'Null',p:'Repel',d:'Drain',a:'Drain'};
    return str.split('').map((c,i)=>{
        const r=(c==='R'?'Repel':map[c.toLowerCase()])||'Normal';
        if(r==='Normal'||i>=elems.length) return null;
        const colors={Weak:'#E57373',Null:'#B0BEC5',Drain:'#FFD54F',Repel:'#64B5F6',Resist:'#81C784',Strong:'#81C784'};
        return `<span class="chip" style="background:${colors[r]||'#555'}22;color:${colors[r]||'#aaa'}">${elems[i]}: ${r}</span>`;
    }).filter(Boolean).join(' ')||'No special resistances';
}

function getCanonicalElementsForGame(gameId, pOrStrLen) {
    const g = (gameId || S.game || '').toLowerCase();
    if (g.startsWith('p3')) return ['Slash','Strike','Pierce','Fire','Ice','Elec','Wind','Light','Dark','Almighty'];
    if (g.startsWith('p4')) return pOrStrLen === 7
        ? ['Phys','Fire','Ice','Elec','Wind','Light','Dark']
        : ['Phys','Fire','Ice','Elec','Wind','Light','Dark','Almighty'];
    return ['Phys','Gun','Fire','Ice','Elec','Wind','Psy','Nuke','Bless','Curse'];
}

function renderAffinityMatrixCellsHtml(elems, statusByElem) {
    const colsClass = elems.length <= 8 ? 'cols-8' : 'cols-10';
    const meta = {
        wk:   { code: 'Wk', cls: 'affinity-val--wk',   title: 'Weak' },
        rs:   { code: 'Rs', cls: 'affinity-val--rs',   title: 'Resist' },
        nu:   { code: 'Nu', cls: 'affinity-val--nu',   title: 'Null' },
        rp:   { code: 'Rp', cls: 'affinity-val--rp',   title: 'Repel' },
        dr:   { code: 'Dr', cls: 'affinity-val--dr',   title: 'Drain / Absorb' },
        norm: { code: '-',  cls: 'affinity-val--norm', title: 'Normal' }
    };
    return `<div class="affinity-matrix-grid ${colsClass}">` +
        elems.map(elName => {
            const st = statusByElem[elName.toLowerCase()] || 'norm';
            const m = meta[st] || meta.norm;
            return `<div class="affinity-cell" title="${elName}: ${m.title}">
                <div class="affinity-elem-head">${elName}</div>
                <div class="affinity-val ${m.cls}"><span aria-hidden="true">${m.code}</span><span class="sr-only">${m.title}</span></div>
            </div>`;
        }).join('') +
        `</div>`;
}

function renderPersonaAffinityMatrixHtml(p, gameId) {
    const aff = parsePersonaAffinities(p, gameId);
    const resistStr = typeof p.resists === 'string' ? p.resists : '';
    const elems = getCanonicalElementsForGame(gameId, resistStr.length || 10);
    const statusByElem = {};
    const assign = (list, code) => {
        (list || []).forEach(e => {
            const k = String(e).toLowerCase();
            statusByElem[k] = code;
            if (k === 'electric') statusByElem['elec'] = code;
            if (k === 'physical') statusByElem['phys'] = code;
            if (k === 'nuclear')  statusByElem['nuke'] = code;
            if (k === 'psychic' || k === 'psycho') statusByElem['psy'] = code;
        });
    };
    assign(aff.weak, 'wk');
    assign(aff.resist, 'rs');
    assign(aff.null_, 'nu');
    assign(aff.repel, 'rp');
    assign(aff.absorb, 'dr');
    return renderAffinityMatrixCellsHtml(elems, statusByElem);
}

function renderResistStringMatrixHtml(resistStr, elemsFallback) {
    const str = typeof resistStr === 'string' ? resistStr : '';
    const elems = (Array.isArray(elemsFallback) && elemsFallback.length)
        ? elemsFallback
        : getCanonicalElementsForGame(S.game, str.length);
    const statusByElem = {};
    const codeMap = { w:'wk', s:'rs', r:'rs', n:'nu', '_':'nu', p:'rp', d:'dr', a:'dr' };
    str.split('').forEach((c, i) => {
        if (i >= elems.length) return;
        const st = c === 'R' ? 'rp' : (codeMap[c.toLowerCase()] || 'norm');
        statusByElem[elems[i].toLowerCase()] = st;
    });
    return renderAffinityMatrixCellsHtml(elems, statusByElem);
}

async function toggleInlineSkillDetail(wrapEl, skillName) {
    if (!wrapEl) return;
    if (wrapEl.classList.contains('expanded')) {
        wrapEl.classList.remove('expanded');
        return;
    }
    wrapEl.classList.add('expanded');
    const box = wrapEl.querySelector('.skill-expand-box');
    if (!box) return;
    if (box.dataset.loaded === '1') return;

    box.innerHTML = `<span style="color:var(--text3)">Loading skill details...</span>`;
    const key = `skills_${S.game}`;
    if (!S.rawData[key] && SKILL_PATHS[S.game]) {
        try {
            const r = await fetch(SKILL_PATHS[S.game]);
            if (r.ok) S.rawData[key] = normalizeListData(await r.json(), 'skills');
        } catch (_) {}
    }
    const pool = S.rawData[key] || [];
    const sk = pool.find(s => (s.name || '').toLowerCase() === (skillName || '').toLowerCase());
    box.dataset.loaded = '1';
    if (!sk) {
        box.innerHTML = `<div style="color:var(--text3)">Passive or special skill (${skillName}).</div>`;
        return;
    }
    const elem = sk.element || sk.type || 'Skill';
    const cost = sk.cost ? `<span class="skill-cost-tag">Cost: ${sk.cost}</span>` : '';
    const eff = sk.effect || sk.description || 'No description listed.';
    box.innerHTML = `
        <div class="skill-meta-tags">
            <span class="skill-elem-tag">${elem}</span>
            ${cost}
        </div>
        <div>${eff}</div>
        <div style="margin-top:6px;display:flex;gap:8px">
            <button class="compendium-pill" onclick="event.stopPropagation(); S.listMode='skills'; navigate('skills'); setTimeout(()=>openSkill('${esc(sk.name)}'), 120)">Open in Skills</button>
            <button class="compendium-pill" onclick="event.stopPropagation(); setSkillRoutePreload(null, '${esc(sk.name)}')">Skill Fusion Route</button>
        </div>`;
}

/* ── Settings ──────────────────────────────────────────────────────────────── */
function buildSettingsScreen() {
    document.getElementById('settingsContent').innerHTML = `
    <div class="section-card">
        <div class="setting-row" role="button" tabindex="0" onclick="openHelp()">
            <div class="setting-info">
                <div class="setting-label">Help &amp; questions</div>
                <div class="setting-desc">How to set your day, save ranks, raise stats and more</div>
            </div>
        </div>
    </div>
    <div class="section-card" style="margin-top:12px">
        <div class="section-title">Persona 3 Portable</div>
        <div class="setting-row" role="button" tabindex="0" onclick="setP3PProtagonist('MALE')">
            <div class="setting-info"><div class="setting-label">Male MC</div></div>
            <div class="toggle ${S.settings.p3pProtagonist==='MALE'?'on':''}" id="tog-male"></div>
        </div>
        <div class="setting-row" role="button" tabindex="0" onclick="setP3PProtagonist('FEMC')">
            <div class="setting-info"><div class="setting-label">FeMC</div></div>
            <div class="toggle ${S.settings.p3pProtagonist==='FEMC'?'on':''}" id="tog-femc"></div>
        </div>
    </div>
    <div class="section-card" style="margin-top:12px">
        <div class="section-title">Content Filters</div>
        <div class="setting-row" role="switch" tabindex="0" onclick="toggleSetting('showDlc')">
            <div class="setting-info">
                <div class="setting-label">Show DLC Personas</div>
                <div class="setting-desc">Include DLC personas in lists and fusion</div>
            </div>
            <div class="toggle ${S.settings.showDlc?'on':''}" id="toggle-showDlc"></div>
        </div>
        <div class="setting-row" role="switch" tabindex="0" onclick="toggleSetting('showEpisodeAigis')">
            <div class="setting-info">
                <div class="setting-label">Show Episode Aigis Data</div>
                <div class="setting-desc">Include Episode Aigis personas, enemies, and requests (P3R)</div>
            </div>
            <div class="toggle ${S.settings.showEpisodeAigis?'on':''}" id="toggle-showEpisodeAigis"></div>
        </div>
        <div class="setting-row" role="switch" tabindex="0" onclick="toggleSetting('noSpoilersMode')">
            <div class="setting-info">
                <div class="setting-label">No Spoilers Mode</div>
                <div class="setting-desc">Hides story bosses and links until the in-game date you set on Today. Dialogue answers stay hidden until tapped. Anything you tap to reveal stays revealed.</div>
                <div class="setting-desc" id="spoilerHint" ${spoilerHint() ? '' : 'hidden'}>${spoilerHint()}</div>
            </div>
            <div class="toggle ${S.settings.noSpoilersMode?'on':''}" id="toggle-noSpoilersMode"></div>
        </div>
        ${revealedSpoilers.size ? `<div class="setting-row" role="button" tabindex="0" onclick="clearRevealedSpoilers(); buildSettingsScreen()">
            <div class="setting-info">
                <div class="setting-label">Hide revealed spoilers again</div>
                <div class="setting-desc">${revealedSpoilers.size} spoiler${revealedSpoilers.size === 1 ? '' : 's'} revealed on this device</div>
            </div>
        </div>` : ''}
    </div>
    <div class="section-card" style="margin-top:12px">
        <div class="section-title">Default Games</div>
        <div style="font-size:0.8rem;color:var(--text3);margin-bottom:10px">Tapping a series card on the Home screen opens this game directly. Set to None to choose game each time.</div>
        
        <div style="margin-bottom:8px">
            <div style="font-size:0.75rem;font-weight:700;color:var(--text2);margin-bottom:4px">Persona 3</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="sort-chip ${(!S.settings.defaultGame_p3||S.settings.defaultGame_p3==='none')?'active':''}" onclick="setDefaultGameWeb('p3','none')">None</button>
                <button class="sort-chip ${S.settings.defaultGame_p3==='p3r'?'active':''}" onclick="setDefaultGameWeb('p3','p3r')">P3 Reload</button>
                <button class="sort-chip ${S.settings.defaultGame_p3==='p3p'?'active':''}" onclick="setDefaultGameWeb('p3','p3p')">P3 Portable</button>
                <button class="sort-chip ${S.settings.defaultGame_p3==='p3fes'?'active':''}" onclick="setDefaultGameWeb('p3','p3fes')">P3 FES</button>
            </div>
        </div>

        <div style="margin-bottom:8px">
            <div style="font-size:0.75rem;font-weight:700;color:var(--text2);margin-bottom:4px">Persona 4</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="sort-chip ${(!S.settings.defaultGame_p4||S.settings.defaultGame_p4==='none')?'active':''}" onclick="setDefaultGameWeb('p4','none')">None</button>
                <button class="sort-chip ${S.settings.defaultGame_p4==='p4g'?'active':''}" onclick="setDefaultGameWeb('p4','p4g')">P4 Golden</button>
                <button class="sort-chip ${S.settings.defaultGame_p4==='p4'?'active':''}" onclick="setDefaultGameWeb('p4','p4')">P4 Vanilla</button>
            </div>
        </div>

        <div>
            <div style="font-size:0.75rem;font-weight:700;color:var(--text2);margin-bottom:4px">Persona 5</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="sort-chip ${(!S.settings.defaultGame_p5||S.settings.defaultGame_p5==='none')?'active':''}" onclick="setDefaultGameWeb('p5','none')">None</button>
                <button class="sort-chip ${S.settings.defaultGame_p5==='p5r'?'active':''}" onclick="setDefaultGameWeb('p5','p5r')">P5 Royal</button>
                <button class="sort-chip ${S.settings.defaultGame_p5==='p5'?'active':''}" onclick="setDefaultGameWeb('p5','p5')">P5 Vanilla</button>
            </div>
        </div>
    </div>
    <div class="section-card" style="margin-top:12px">
        <div class="section-title">VelvetHex Live Save Sync (PC)</div>
        <div class="setting-row" onclick="openVhModal()">
            <div class="setting-info">
                <div class="setting-label">Sync Configuration</div>
                <div class="setting-desc" id="settingsVhDesc">${S.velvetHex.connected ? 'Connected to ' + escHtml(S.settings.vhUrl) : 'Disconnected. Tap to pair.'}</div>
            </div>
            <div class="velvethex-status-badge ${S.velvetHex.connected?'connected':'disconnected'}">
                <span class="velvethex-dot"></span>
                <span>${S.velvetHex.connected?'LIVE':'OFF'}</span>
            </div>
        </div>
    </div>
    <div class="section-card" style="margin-top:12px">
        <div class="section-title">Offline use</div>
        <div style="font-size:0.82rem;color:var(--text2);line-height:1.45;margin-bottom:10px">
            Screens you open are saved automatically. Download everything to use the whole app without a connection. On iPhone, add this page to your Home Screen first.
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px">
            <span id="offlineStatus" role="status" style="font-size:0.82rem;color:var(--text)">All data and pictures, about 28 MB</span>
            <button type="button" class="action-btn" id="offlineBtn" onclick="toggleOfflineDownload()" style="padding:8px 12px;background:var(--velvet-3);border:1px solid var(--hairline-strong);border-radius:6px;color:var(--text);font-size:0.82rem;cursor:pointer">Download</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <span id="swStatusLabel" role="status" style="font-size:0.78rem;color:var(--text3)">Checking offline worker...</span>
            <button class="action-btn" onclick="refreshOfflineCache()" style="display:inline-flex;align-items:center;gap:6px;padding:7px 12px;background:var(--velvet-3);border:1px solid var(--hairline-strong);border-radius:6px;color:var(--text);font-size:0.82rem;cursor:pointer">
                <span>Refresh Offline Cache</span>
            </button>
        </div>
    </div>
    <div class="section-card" style="margin-top:12px">
        <div class="section-title">Data &amp; Backup</div>
        <div style="font-size:0.8rem;color:var(--text3);margin-bottom:12px">Export your favorites, registered compendium checklist, recent history, completed requests, social links, and settings to JSON, or restore from a backup. Compatible with the Android app.</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="action-btn" onclick="exportWebBackup()" style="display:inline-flex;align-items:center;gap:6px;padding:8px 14px;background:var(--velvet-3);border:1px solid var(--hairline-strong);border-radius:6px;color:var(--text);font-size:0.85rem;cursor:pointer">
                <span>Export Backup (JSON)</span>
            </button>
            <button class="action-btn" onclick="document.getElementById('webBackupInput').click()" style="display:inline-flex;align-items:center;gap:6px;padding:8px 14px;background:var(--velvet-3);border:1px solid var(--hairline-strong);border-radius:6px;color:var(--text);font-size:0.85rem;cursor:pointer">
                <span>Restore Backup (JSON)</span>
            </button>
            <button class="action-btn" onclick="openCloudSyncDialog()" style="display:inline-flex;align-items:center;gap:6px;padding:8px 14px;background:var(--velvet-3);border:1px solid var(--brass);border-radius:6px;color:var(--brass);font-size:0.85rem;font-weight:600;cursor:pointer">
                <span>Cloud Sync Code</span>
            </button>
            <input type="file" id="webBackupInput" aria-label="Backup file" accept=".json,application/json" style="display:none" onchange="importWebBackup(event)">
        </div>
        <div id="backupStatusMsg" style="font-size:0.8rem;margin-top:8px;color:var(--brass);display:none"></div>
    </div>
    <div class="section-card" style="margin-top:12px">
        <div class="section-title">About &amp; Legal</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div style="font-size:0.82rem;color:var(--text2)">Persona Companion Web v${APP_VERSION} · Offline-first reference tool</div>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
                <a href="privacy.html" style="font-size:0.82rem;font-weight:600;color:var(--brass);text-decoration:none">Privacy Policy</a>
                <a href="https://github.com/Sentovibes/persona-companion-app" target="_blank" rel="noopener" style="font-size:0.82rem;font-weight:600;color:var(--text2);text-decoration:none">GitHub</a>
            </div>
        </div>
    </div>`;
    updateSwStatusLabel();
    showOfflineStatus();
}

/* Common questions. The answers are shared with the Android app; "web" holds the ones that differ here. */
async function openHelp() {
    let dialog = document.getElementById('helpDialog');
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'helpDialog';
        dialog.className = 'pt-dialog';
        dialog.setAttribute('aria-labelledby', 'helpTitle');
        dialog.addEventListener('close', () => { if (typeof A11y !== 'undefined') A11y.closeDialog(dialog); });
        document.body.appendChild(dialog);
    }
    let groups = [];
    try {
        const res = await fetch('./data/guides/faq.json');
        if (res.ok) groups = (await res.json()).groups;
    } catch { /* offline and not saved yet */ }
    dialog.innerHTML = `<div class="pt-body">
        <h2 id="helpTitle" tabindex="-1">Help &amp; questions</h2>
        ${groups.length ? groups.map(g => `<section class="help-group">
            <h3>${escHtml(g.title)}</h3>
            ${g.questions.map(q => `<details>
                <summary>${escHtml(q.q)}</summary>
                ${(q.rows || []).map(([name, text]) => `<p><strong>${escHtml(name)}</strong><br>${escHtml(text)}</p>`).join('')}
                ${(q.web || q.a).map(p => `<p>${escHtml(p)}</p>`).join('')}
            </details>`).join('')}
        </section>`).join('') : '<p>The answers could not be loaded. Check your connection and try again.</p>'}
        <div class="pt-foot"><button type="button" class="btn-quiet" onclick="document.getElementById('helpDialog').close()">Close</button></div>
    </div>`;
    if (typeof A11y !== 'undefined') A11y.openDialog(dialog);
    if (!dialog.open) dialog.showModal();
}

/* P3R has two compendiums: the main story and Episode Aigis */
function isAigisMode() { return PERSONA_PATHS.p3r === P3R_PERSONAS.aigis; }

function setAigisMode(on, rebuild = true) {
    const path = on && S.settings.showEpisodeAigis ? P3R_PERSONAS.aigis : P3R_PERSONAS.main;
    if (path !== PERSONA_PATHS.p3r) {
        PERSONA_PATHS.p3r = path;
        delete S.rawData.personas_p3r;
        clearBuildData('p3r');
        if (S.game === 'p3r') {
            S.fusion = { ...S.fusion, personas: null, game: null, selected: null, recipes: null, forwardSlots: [null, null, null], forwardSource: null, activePickerSlot: null, skillRouteTarget: null, skillRouteSkill: null, skillRouteSkills: [], skillsList: null, treeTarget: null };
            if (S.detail?.type === 'persona') S.detail = null;
        }
        if (S.globalSearch) S.globalSearch.indexedKey = '';
    }
    if (rebuild) {
        try { saveLocal('p3r_aigis', on ? '1' : '0'); } catch (_) {}
        if (S.screen === 'fusion') {
            const placeholder = document.getElementById('fusionDetailPlaceholder'), content = document.getElementById('fusionDetailContent');
            if (placeholder) placeholder.style.display = 'flex';
            if (content) content.style.display = 'none';
            buildFusionScreen();
        } else if (S.screen === 'list') {
            const placeholder = document.getElementById('listDetailPlaceholder'), content = document.getElementById('listDetailContent');
            if (placeholder && content && !S.detail) { placeholder.style.display = 'flex'; content.style.display = 'none'; }
            buildListScreen();
        } else if (S.screen === 'items') {
            resetDetailPanes();
            buildItemsScreen();
        } else if (S.screen === 'guides') {
            if (S.guideTab === 'dungeon') repaintDungeon();
            else document.querySelectorAll('[id^="bossPlan-"]:not([hidden])').forEach(box => renderBossPlan(Number(box.id.slice(9))));
        }
    }
}

function renderEpisodeSwitch(id, show) {
    const el = document.getElementById(id);
    if (!el) return;
    const buttons = show ? episodeButtons() : '';
    el.style.display = buttons ? 'flex' : 'none';
    el.innerHTML = buttons;
}
const episodeButtons = () => S.game === 'p3r' && S.settings.showEpisodeAigis ? [[false, 'Main story'], [true, 'Episode Aigis']].map(([on, label]) =>
        `<button type="button" class="episode-btn" aria-pressed="${isAigisMode() === on}" onclick="setAigisMode(${on})">${label}</button>`).join('') : '';
/* The same switch inside a team plan, which uses the chosen story's Personas. */
const episodeSwitchHtml = () => episodeButtons() && `<div class="episode-switch in-plan" role="group" aria-label="Compendium">${episodeButtons()}</div>`;

function toggleSetting(key) {
    S.settings[key] = !S.settings[key];
    saveLocal('settings', JSON.stringify(S.settings));
    const el = document.getElementById('toggle-'+key);
    if (el) el.classList.toggle('on', S.settings[key]);
    if (key === 'noSpoilersMode') refreshSpoilerHint();
    Object.keys(S.rawData).forEach(k=>{ if(k.startsWith('personas_')) delete S.rawData[k]; });
    clearBuildData();
    if (S.globalSearch) S.globalSearch.indexedKey = '';
    if (key === 'showDlc' || key === 'showEpisodeAigis') S.fusion = { ...S.fusion, personas: null, game: null, selected: null, recipes: null };
    if (key === 'showEpisodeAigis') setAigisMode(localStorage.getItem('p3r_aigis') === '1', false);
}

function setDefaultGameWeb(seriesId, gameId) {
    S.settings['defaultGame_' + seriesId] = gameId;
    saveLocal('settings', JSON.stringify(S.settings));
    buildSettingsScreen();
}

async function ensureGamePersonasLoaded(gameId) {
    const key = `personas_${gameId}`;
    if (S.rawData[key]) return S.rawData[key];
    const path = PERSONA_PATHS[gameId];
    if (!path) return null;
    try {
        const res = await fetch(path);
        if (!res.ok) return null;
        S.rawData[key] = await res.json();
        return S.rawData[key];
    } catch (_) {
        return null;
    }
}

// Older data had wiki leftovers in request names ("04.0Emperor", "Name*", "sic");
// backups made before they were cleaned still carry them.
function legacyRequestName(name) {
    return String(name || '')
        .replace(/\b\d{2}\.0(?=[A-Z])/g, '')
        .replace(/(?:^|[\s\u00a0]+)\[?sic\]?(?=\s|$|[.,;)])/gi, '')
        .replace(/\u00a0/g, ' ')
        .replace(/\s*\*+$/g, '')
        .trim();
}

// P3R and Episode Aigis requests reuse the same ids and some names
function requestKey(gameId, req) {
    return `${gameId}_req_${req.aigis ? 'aigis_' : ''}${req.id || req.name}`;
}
function markAigis(list) {
    return list.map(r => ({ ...r, aigis: true }));
}
function requestsForGame(list, gameId) {
    return gameId === 'p5' ? list.filter(r => !r.royalOnly) : list;
}

async function getGameRequestsPool(gameId) {
    const pool = [];
    const mainKey = `requests_${gameId}_${gameId === 'p3r' ? 'main' : 'all'}`;
    if (!S.rawData[mainKey] && REQUEST_PATHS[gameId]) {
        try {
            const res = await fetch(REQUEST_PATHS[gameId]);
            if (res.ok) S.rawData[mainKey] = requestsForGame(normalizeListData(await res.json(), 'requests'), gameId);
        } catch (_) {}
    }
    if (Array.isArray(S.rawData[mainKey])) pool.push(...S.rawData[mainKey]);

    if (gameId === 'p3r') {
        const aigisKey = 'requests_p3r_aigis';
        if (!S.rawData[aigisKey]) {
            try {
                const res = await fetch('./data/requests/aigis_requests.json');
                if (res.ok) S.rawData[aigisKey] = markAigis(normalizeListData(await res.json(), 'requests'));
            } catch (_) {}
        }
        if (Array.isArray(S.rawData[aigisKey])) pool.push(...S.rawData[aigisKey]);
    }
    return pool;
}

/* A Persona's heart is saved as "game_name", an enemy's as "game_enemy:name": 44 Persona 5 mini-bosses
   share a Persona's name. Enemy hearts from before the marker are moved over by typeOldFavorites. */
const ENEMY_FAV = 'enemy:';
function splitWebFavoriteKey(rawKey) {
    const idx = rawKey.indexOf('_');
    if (idx <= 0) return null;
    const rest = rawKey.slice(idx + 1), enemy = rest.startsWith(ENEMY_FAV);
    return { gameId: rawKey.slice(0, idx), name: enemy ? rest.slice(ENEMY_FAV.length) : rest, enemy };
}
const favKeyFor = (type, name, game = S.game) => `${game}_${type === 'enemy' ? ENEMY_FAV : ''}${name}`;
const isPersonaName = (game, name) => Object.prototype.hasOwnProperty.call(S.rawData[`personas_${game}`] || {}, name);
const oldFavoritesTyped = () => { try { return localStorage.getItem('favs_typed') === '1'; } catch (_) { return false; } };
function isFavorite(type, name, game = S.game) {
    if (S.favorites.has(favKeyFor(type, name, game))) return true;
    // An enemy's heart from before the marker, unless that name is a Persona's
    return type === 'enemy' && !oldFavoritesTyped() && S.favorites.has(`${game}_${name}`) && !isPersonaName(game, name);
}
/* Old enemy hearts get the marker, once, when their game's lists are loaded. A name both lists have stays the Persona's. */
async function typeOldFavorites() {
    if (oldFavoritesTyped()) return;
    const old = [...S.favorites].map(k => [k, splitWebFavoriteKey(k)]).filter(([, p]) => p && !p.enemy && isKnownGame(p.gameId));
    const games = [...new Set(old.map(([, p]) => p.gameId))];
    await Promise.all(games.flatMap(g => [ensureGamePersonasLoaded(g), ensureGameEnemiesLoaded(g)]));
    let changed = false, all = true;
    for (const [key, p] of old) {
        const enemies = S.rawData[`enemies_${p.gameId}`];
        if (!S.rawData[`personas_${p.gameId}`] || !enemies) { all = false; continue; }
        const known = Array.isArray(enemies) ? enemies.some(e => e.name === p.name) : Object.prototype.hasOwnProperty.call(enemies, p.name);
        if (isPersonaName(p.gameId, p.name) || !known || !S.favorites.has(key)) continue;
        S.favorites.delete(key);
        S.favorites.add(favKeyFor('enemy', p.name, p.gameId));
        changed = true;
    }
    if (changed) saveLocal('favs', JSON.stringify([...S.favorites]));
    if (all) saveLocal('favs_typed', '1');
}

// Backup files and stored data are untrusted: keep only plain text for games the app knows
const UNSAFE_TEXT = /[<>"`\\\u0000-\u001f]/;
function isPlainText(v, max = 160) {
    return typeof v === 'string' && v.trim() !== '' && v.length <= max && !UNSAFE_TEXT.test(v);
}
function isKnownGame(id) {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(PERSONA_PATHS, id);
}
function plainTextSet(list) {
    return new Set((Array.isArray(list) ? list : []).filter(v => isPlainText(v)));
}
function cleanRecents(list) {
    return (Array.isArray(list) ? list : [])
        .filter(it => it && isKnownGame(it.gameId) && isPlainText(it.name))
        .map(it => ({ seriesId: inferSeriesForGame(it.gameId), gameId: it.gameId, name: it.name, timestamp: Number(it.timestamp) || Date.now() }));
}
function cleanSettings(raw) {
    const out = {};
    const src = raw && typeof raw === 'object' ? raw : {};
    ['showDlc', 'showEpisodeAigis', 'noSpoilersMode', 'vhAutoSync'].forEach(k => {
        if (typeof src[k] === 'boolean') out[k] = src[k];
    });
    ['p3', 'p4', 'p5'].forEach(id => {
        const v = src['defaultGame_' + id];
        if (v === 'none' || (isKnownGame(v) && v.startsWith(id))) out['defaultGame_' + id] = v;
    });
    if (src.p3pProtagonist === 'MALE' || src.p3pProtagonist === 'FEMC') out.p3pProtagonist = src.p3pProtagonist;
    if (isPlainText(src.vhUrl) && /^https?:\/\//i.test(src.vhUrl)) out.vhUrl = src.vhUrl;
    return out;
}

function parseBackupFavoriteToWebKey(entry) {
    const key = readBackupFavoriteKey(entry);
    return key && isPlainText(key) ? key : null;
}

function readBackupFavoriteKey(entry) {
    if (!entry) return null;
    if (typeof entry === 'string') {
        const clean = entry.trim();
        if (!clean) return null;
        const parts = clean.split('_');
        if (parts.length >= 3 && ['p3', 'p4', 'p5'].includes(parts[0]) && PERSONA_PATHS[parts[1]]) {
            return `${parts[1]}_${parts.slice(2).join('_')}`;
        }
        if (parts.length >= 2 && PERSONA_PATHS[parts[0]]) {
            return clean;
        }
        return null;
    }
    if (typeof entry === 'object') {
        const gameId = entry.gameId;
        const name = entry.personaName || entry.enemyName || entry.name;
        if (isKnownGame(gameId) && typeof name === 'string' && name) return `${gameId}_${name}`;
    }
    return null;
}

async function exportWebBackup() {
    const msg = document.getElementById('backupStatusMsg');
    if (msg) {
        msg.textContent = 'Preparing backup...';
        msg.style.display = 'block';
        A11y.announce(msg.textContent);
    }
    const backupData = await buildWebBackupData();
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    a.download = `persona_companion_backup_${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (msg) {
        msg.textContent = 'Backup exported successfully.';
        msg.style.display = 'block';
        setTimeout(() => { msg.style.display = 'none'; }, 4000);
    }
}

async function buildWebBackupData() {
    const favEntries = Array.from(S.favorites || []);
    const reqEntries = Array.from(S.completedRequests || []);
    const gameIdsToLoad = new Set();

    favEntries.forEach(k => {
        const parsed = splitWebFavoriteKey(k);
        if (parsed) gameIdsToLoad.add(parsed.gameId);
    });
    const reqGamesToLoad = new Set();
    reqEntries.forEach(k => {
        const m = k.match(/^([^_]+)_req_(.+)$/);
        if (m) reqGamesToLoad.add(m[1]);
    });

    await Promise.all([
        ...Array.from(gameIdsToLoad).map(gid => ensureGamePersonasLoaded(gid)),
        ...Array.from(reqGamesToLoad).map(gid => getGameRequestsPool(gid))
    ]);

    const favoritePersonas = [];
    const favoriteEnemies = [];
    favEntries.forEach(k => {
        const parsed = splitWebFavoriteKey(k);
        if (!parsed) return;
        const seriesId = inferSeriesForGame(parsed.gameId);
        const canonicalId = `${seriesId}_${parsed.gameId}_${parsed.name}`;
        const personaMap = S.rawData[`personas_${parsed.gameId}`];
        if (!parsed.enemy && personaMap && Object.prototype.hasOwnProperty.call(personaMap, parsed.name)) {
            favoritePersonas.push(canonicalId);
        } else {
            favoriteEnemies.push(canonicalId);
        }
    });

    const completedRequests = reqEntries.map(k => {
        const m = k.match(/^([^_]+)_req_(.+)$/);
        if (!m) return null;
        const gameId = m[1];
        const reqToken = m[2];
        const pool = [
            ...(S.rawData[`requests_${gameId}_all`] || []),
            ...(S.rawData[`requests_${gameId}_main`] || []),
            ...(S.rawData[`requests_${gameId}_aigis`] || [])
        ];
        const aigis = reqToken.startsWith('aigis_');
        const token = aigis ? reqToken.slice('aigis_'.length) : reqToken;
        const matched = pool.find(r => !!r.aigis === aigis && (String(r.id ?? r.name) === token || r.name === token));
        return {
            gameId,
            name: matched ? matched.name : token,
            isCompleted: true,
            ...(aigis ? { episodeAigis: true } : {})
        };
    }).filter(Boolean);

    const ownedPersonas = Array.from(S.ownedPersonas || []).map(k => {
        const parts = String(k).split('_');
        if (parts.length >= 3 && ['p3','p4','p5'].includes(parts[0])) return k;
        const parsed = splitWebFavoriteKey(k);
        if (!parsed) return null;
        const seriesId = inferSeriesForGame(parsed.gameId);
        return `${seriesId}_${parsed.gameId}_${parsed.name}`;
    }).filter(Boolean);

    const backupData = {
        schemaVersion: 1,
        appVersion: APP_VERSION,
        versionCode: 98,
        exportTimestamp: Date.now(),
        favoritePersonas,
        favoriteEnemies,
        ownedPersonas,
        recentPersonas: (S.recents?.personas || []).slice(0, 50),
        recentEnemies: (S.recents?.enemies || []).slice(0, 50),
        completedRequests,
        pinnedSocialLinks: Array.from(S.pinnedSl || []),
        maxedSocialLinks: Array.from(S.maxedSl || []),
        ...plannerBackupFields(),
        playthroughs: await PlaythroughStore.backup(),
        personaBuilds: cleanPersonaBuilds(savedPersonaBuilds()),
        plannerLevels: skillPlannerLevels(),
        preferences: {
            p3p_protagonist: S.settings.p3pProtagonist || 'MALE',
            no_spoilers_mode: String(!!S.settings.noSpoilersMode),
            default_game_p3: S.settings.defaultGame_p3 || 'none',
            default_game_p4: S.settings.defaultGame_p4 || 'none',
            default_game_p5: S.settings.defaultGame_p5 || 'none',
            show_dlc: String(!!S.settings.showDlc),
            show_episode_aigis: String(!!S.settings.showEpisodeAigis)
        }
    };
    return backupData;
}

function importWebBackup(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const parsed = JSON.parse(e.target.result);
            await applyWebBackupData(parsed);
        } catch (err) {
            alert('Failed to parse backup JSON: ' + err.message);
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

async function applyWebBackupData(parsed) {
            if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON format');
            const slots = await PlaythroughStore.prepareRestore(parsed);
            const data = slots.data;

            let restoredCount = 0;
            if (!S.favorites) S.favorites = new Set();

            [data.favoritePersonas, data.favoriteEnemies].forEach((arr, enemies) => {
                if (!Array.isArray(arr)) return;
                arr.forEach(item => {
                    const key = parseBackupFavoriteToWebKey(item), parsed = key && splitWebFavoriteKey(key);
                    if (!parsed) return;
                    S.favorites.add(enemies && !parsed.enemy ? favKeyFor('enemy', parsed.name, parsed.gameId) : key);
                    restoredCount++;
                });
            });
            saveLocal('favs', JSON.stringify(Array.from(S.favorites)));
            typeOldFavorites();

            if (Array.isArray(data.recentPersonas) || Array.isArray(data.recentEnemies)) {
                const mergeRecent = (existing, incoming) => {
                    const map = new Map();
                    [...(incoming || []), ...(existing || [])].forEach(it => {
                        if (!it || !it.gameId || !it.name) return;
                        const k = `${it.gameId}_${it.name}`;
                        const seriesId = it.seriesId || inferSeriesForGame(it.gameId);
                        const prev = map.get(k);
                        if (!prev || (it.timestamp || 0) > (prev.timestamp || 0)) {
                            map.set(k, { seriesId, gameId: it.gameId, name: it.name, timestamp: it.timestamp || Date.now() });
                        }
                    });
                    return Array.from(map.values())
                        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
                        .slice(0, 50);
                };
                S.recents.personas = mergeRecent(S.recents.personas, cleanRecents(data.recentPersonas));
                S.recents.enemies = mergeRecent(S.recents.enemies, cleanRecents(data.recentEnemies));
                saveLocal('recent_items', JSON.stringify(S.recents));
            }

            if (Array.isArray(data.completedRequests)) {
                if (!S.completedRequests) S.completedRequests = new Set();
                const reqGames = new Set();
                data.completedRequests.forEach(r => { if (r && isKnownGame(r.gameId)) reqGames.add(r.gameId); });
                await Promise.all(Array.from(reqGames).map(gid => getGameRequestsPool(gid)));

                data.completedRequests.forEach(r => {
                    if (!r || !isPlainText(r.name)) return;
                    const gameId = r.gameId || 'p5r';
                    if (!isKnownGame(gameId)) return;
                    const isDone = r.isCompleted !== false;
                    const pool = [
                        ...(S.rawData[`requests_${gameId}_all`] || []),
                        ...(S.rawData[`requests_${gameId}_main`] || []),
                        ...(S.rawData[`requests_${gameId}_aigis`] || [])
                    ];
                    const sameRequest = item => item.name === r.name || String(item.id) === r.name
                        || legacyRequestName(item.name) === legacyRequestName(r.name);
                    const matched = pool.find(item => !!item.aigis === !!r.episodeAigis && sameRequest(item))
                        || (r.episodeAigis === undefined ? pool.find(sameRequest) : undefined);
                    const key = matched
                        ? requestKey(gameId, matched)
                        : (r.name.includes('_req_') ? r.name : `${gameId}_req_${r.name}`);
                    if (isDone) {
                        S.completedRequests.add(key);
                        restoredCount++;
                    } else {
                        S.completedRequests.delete(key);
                    }
                });
                saveLocal('completed_requests', JSON.stringify(Array.from(S.completedRequests)));
            }

            if (Array.isArray(data.ownedPersonas)) {
                if (!S.ownedPersonas) S.ownedPersonas = new Set();
                data.ownedPersonas.forEach(item => {
                    const key = parseBackupFavoriteToWebKey(item);
                    if (key) {
                        S.ownedPersonas.add(key);
                        restoredCount++;
                    }
                });
                saveLocal('owned_personas', JSON.stringify(Array.from(S.ownedPersonas)));
            }

            if (Array.isArray(data.pinnedSocialLinks)) {
                if (!S.pinnedSl) S.pinnedSl = new Set();
                data.pinnedSocialLinks.forEach(k => { if (isPlainText(k)) { S.pinnedSl.add(k); restoredCount++; } });
                saveLocal('pinned_sl', JSON.stringify(Array.from(S.pinnedSl)));
            }
            if (Array.isArray(data.maxedSocialLinks)) {
                if (!S.maxedSl) S.maxedSl = new Set();
                data.maxedSocialLinks.forEach(k => { if (isPlainText(k)) { S.maxedSl.add(k); restoredCount++; } });
                saveLocal('maxed_sl', JSON.stringify(Array.from(S.maxedSl)));
            }

            restoredCount += restorePlannerBackup(data);
            const skippedSlots = slots.finish();
            restoredCount += restorePersonaBuilds(data.personaBuilds);
            restoreSkillPlannerLevels(data.plannerLevels);

            if (data.preferences && typeof data.preferences === 'object') {
                const p = data.preferences;
                const readBool = (v) => (typeof v === 'boolean' ? v : String(v).toLowerCase() === 'true');
                if (p.p3p_protagonist !== undefined) S.settings.p3pProtagonist = String(p.p3p_protagonist).toUpperCase();
                else if (p.p3pProtagonist !== undefined) S.settings.p3pProtagonist = String(p.p3pProtagonist).toUpperCase();

                if (p.no_spoilers_mode !== undefined) S.settings.noSpoilersMode = readBool(p.no_spoilers_mode);
                else if (p.noSpoilersMode !== undefined) S.settings.noSpoilersMode = readBool(p.noSpoilersMode);

                if (p.show_dlc !== undefined) S.settings.showDlc = readBool(p.show_dlc);
                else if (p.showDlc !== undefined) S.settings.showDlc = readBool(p.showDlc);

                if (p.show_episode_aigis !== undefined) S.settings.showEpisodeAigis = readBool(p.show_episode_aigis);
                else if (p.showEpisodeAigis !== undefined) S.settings.showEpisodeAigis = readBool(p.showEpisodeAigis);

                if (p.default_game_p3 !== undefined) S.settings.defaultGame_p3 = p.default_game_p3;
                else if (p.defaultGame_p3 !== undefined) S.settings.defaultGame_p3 = p.defaultGame_p3;

                if (p.default_game_p4 !== undefined) S.settings.defaultGame_p4 = p.default_game_p4;
                else if (p.defaultGame_p4 !== undefined) S.settings.defaultGame_p4 = p.defaultGame_p4;

                if (p.default_game_p5 !== undefined) S.settings.defaultGame_p5 = p.default_game_p5;
                else if (p.defaultGame_p5 !== undefined) S.settings.defaultGame_p5 = p.defaultGame_p5;

                S.settings = { ...DEFAULT_SETTINGS, ...cleanSettings(S.settings) };
                saveLocal('settings', JSON.stringify(S.settings));
                S.slData = null;
                S.globalSearch.indexedKey = '';
            }

            buildSettingsScreen();
            const msg = document.getElementById('backupStatusMsg');
            if (msg) {
                msg.textContent = `Restored ${restoredCount} records successfully.${skippedSlots.length ? ` Not restored because the limit of ${Playthroughs.MAX_SLOTS} playthroughs is reached: ${skippedSlots.join(', ')}.` : ''}`;
                msg.style.display = 'block';
                A11y.announce(msg.textContent);
                setTimeout(() => { msg.style.display = 'none'; }, skippedSlots.length ? 15000 : 4000);
            }
            return restoredCount;
}

/* ── Cloud Sync Code (AI Assistants / Cross-Device Vault) ─────────────────── */
function openCloudSyncDialog() {
    let dialog = document.getElementById('cloudSyncDialog');
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'cloudSyncDialog';
        dialog.className = 'pt-dialog';
        dialog.setAttribute('aria-labelledby', 'cloudSyncTitle');
        dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
        dialog.addEventListener('close', () => { if (typeof A11y !== 'undefined') A11y.closeDialog(dialog); });
        document.body.appendChild(dialog);
    }
    const savedUrl = localStorage.getItem('cloud_sync_url') || 'https://persona-companion-api.sentovibes.workers.dev';
    const savedKey = localStorage.getItem('cloud_sync_key') || '';
    dialog.innerHTML = `<div class="pt-body">
        <h2 id="cloudSyncTitle" tabindex="-1">Cloud Sync Code</h2>
        <div class="hint" style="margin-bottom:10px">Sync your day-by-day playthrough progress with Gemini, ChatGPT, Cursor, and other MCP clients using the same backup format as Android.</div>
        <div style="margin-bottom:10px">
            <label for="cloudSyncUrl" style="display:block;font-size:0.78rem;color:var(--text3);margin-bottom:4px">API Endpoint URL</label>
            <input id="cloudSyncUrl" type="url" value="${escHtml(savedUrl)}" placeholder="https://persona-companion-api.sentovibes.workers.dev" style="width:100%;padding:8px 10px;background:var(--velvet-3);border:1px solid var(--hairline-strong);border-radius:6px;color:var(--text);font-size:0.84rem">
        </div>
        <div style="margin-bottom:10px">
            <label for="cloudSyncKey" style="display:block;font-size:0.78rem;color:var(--text3);margin-bottom:4px">Private Sync Key (pc_...)</label>
            <input id="cloudSyncKey" type="text" value="${escHtml(savedKey)}" placeholder="Leave blank to generate a new key" style="width:100%;padding:8px 10px;background:var(--velvet-3);border:1px solid var(--hairline-strong);border-radius:6px;color:var(--text);font-size:0.84rem;font-family:monospace">
        </div>
        <div id="cloudSyncStatus" style="font-size:0.8rem;min-height:1.2em;color:var(--brass);margin-bottom:10px"></div>
        <div class="pt-foot" style="flex-wrap:wrap;gap:8px">
            <button type="button" class="btn-quiet" onclick="cloudSyncAction('create')">New Key &amp; Push</button>
            <button type="button" class="btn-quiet" onclick="cloudSyncAction('push')">Push</button>
            <button type="button" class="btn-primary" onclick="cloudSyncAction('pull')">Pull</button>
            <button type="button" class="btn-quiet" onclick="cloudSyncAction('delete')">Delete cloud data</button>
            <button type="button" class="btn-quiet" onclick="document.getElementById('cloudSyncDialog').close()">Close</button>
        </div>
    </div>`;
    if (typeof A11y !== 'undefined') A11y.openDialog(dialog);
    if (!dialog.open) dialog.showModal();
}

const SYNCED_SETTINGS = ['preferences', 'personaBuilds', 'plannerLevels'];

/**
 * The backup without settings that are the same as at the last push or pull with this key, so a browser that was
 * away for a while does not undo what was changed on another device. The vault keeps its own value for anything
 * left out. The P3P protagonist always goes along, because it tells the vault whose Social Links these are.
 */
function withoutUnchangedSettings(backup, last) {
    const out = { ...backup };
    for (const group of SYNCED_SETTINGS) {
        if (!out[group] || !last?.[group]) continue;
        out[group] = Object.fromEntries(Object.entries(out[group])
            .filter(([k, v]) => k === 'p3p_protagonist' || JSON.stringify(v) !== JSON.stringify(last[group][k])));
    }
    return out;
}

function rememberSyncedSettings(key, backup) {
    saveLocal('cloud_sync_settings', JSON.stringify({ key, ...Object.fromEntries(SYNCED_SETTINGS.map(g => [g, backup[g] || {}])) }));
}

function lastSyncedSettings(key) {
    try {
        const last = JSON.parse(localStorage.getItem('cloud_sync_settings') || 'null');
        return last && last.key === key ? last : null;
    } catch { return null; }
}

/* What this browser and the cloud agreed on last time (SyncTicks), saved with the key it belongs to. */
function agreedTicks(key) {
    try {
        const last = JSON.parse(localStorage.getItem('cloud_sync_ticks') || 'null');
        return last && last.key === key ? last.agreed : null;
    } catch { return null; }
}

function rememberAgreedTicks(key, agreed) {
    // Without this memory the next sync only adds, which is safe. An old one could take back the wrong ticks.
    try { localStorage.setItem('cloud_sync_ticks', JSON.stringify({ key, agreed })); }
    catch { localStorage.removeItem('cloud_sync_ticks'); }
}

/* The backup to sync. Request ticks and hearts are named after lists that are loaded on demand. Without those lists
   every name would look different, as if the ticks had been removed, so the sync stops instead. */
async function cloudBackup() {
    const slots = Playthroughs.GAMES.flatMap(g => PlaythroughStore.record(g).slots).flatMap(s => s.progress ? s.progress.requestKeys : []);
    const requests = [...(S.completedRequests || []), ...slots];
    const hearts = [...(S.favorites || [])].map(splitWebFavoriteKey).filter(Boolean).map(f => f.gameId);
    const missing = [
        ...await Promise.all([...new Set(requests.filter(k => k.includes('_req_')).map(k => k.split('_')[0]))].map(async g => {
            const pool = await getGameRequestsPool(g);
            return !pool.length || (requests.some(k => k.startsWith(`${g}_req_aigis_`)) && !pool.some(r => r.aigis));
        })),
        ...await Promise.all([...new Set(hearts)].filter(g => PERSONA_PATHS[g]).map(async g => !await ensureGamePersonasLoaded(g)))
    ];
    if (missing.some(Boolean)) throw new Error('some game lists could not be loaded. Check your connection and try again.');
    return buildWebBackupData();
}

async function fetchVault(base, key) {
    const res = await fetch(`${base}/api/v1/vault/backup`, { method: 'GET', headers: { 'x-vault-key': key } });
    const data = await res.json();
    if (!res.ok || !data.backup) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
}

/* After sending: remembers what the cloud took. If it can't be read, the last memory stays. */
async function agreeAfterPush(base, key, mine) {
    try {
        const { backup } = await fetchVault(base, key);
        rememberAgreedTicks(key, SyncTicks.agree(backup, agreedTicks(key), mine, mine));
    } catch { /* tried again with the next sync */ }
}

/* Merges the cloud's backup in, and takes out what another device un-ticked. */
async function mergeVault(key, vault) {
    const agreed = agreedTicks(key), now = await cloudBackup();
    const dropped = SyncTicks.dropped(agreed, vault, now), clean = SyncTicks.incoming(vault, agreed, null, now);
    await PlaythroughStore.settle(clean, dropped);
    Object.keys(dropped.favoritePersonas || {}).forEach(k => S.favorites.delete(k));
    Object.keys(dropped.favoriteEnemies || {}).map(splitWebFavoriteKey).filter(Boolean).forEach(f => {
        S.favorites.delete(favKeyFor('enemy', f.name, f.gameId));
        if (!isPersonaName(f.gameId, f.name)) S.favorites.delete(`${f.gameId}_${f.name}`);
    });
    const count = await applyWebBackupData(clean), after = await cloudBackup();
    rememberAgreedTicks(key, SyncTicks.agree(vault, agreed, null, after));
    rememberSyncedSettings(key, after);
    return count;
}

async function cloudSyncAction(mode) {
    const urlInput = document.getElementById('cloudSyncUrl');
    const keyInput = document.getElementById('cloudSyncKey');
    const status = document.getElementById('cloudSyncStatus');
    const base = (urlInput?.value || '').trim().replace(/\/+$/, '');
    let key = (keyInput?.value || '').trim();
    if (!base) { if (status) status.textContent = 'Enter an API Endpoint URL first.'; return; }
    saveLocal('cloud_sync_url', base);
    if (key) saveLocal('cloud_sync_key', key);

    const setStatus = text => { if (status) status.textContent = text; if (typeof A11y !== 'undefined') A11y.announce(text); };

    try {
        if (mode === 'create') {
            setStatus('Creating Cloud Vault and uploading backup...');
            const backup = await cloudBackup();
            const res = await fetch(`${base}/api/v1/vault`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ backup })
            });
            const data = await res.json();
            if (!res.ok || !data.syncKey) throw new Error(data.error || `HTTP ${res.status}`);
            key = data.syncKey;
            if (keyInput) keyInput.value = key;
            saveLocal('cloud_sync_key', key);
            rememberSyncedSettings(key, backup);
            await agreeAfterPush(base, key, backup);
            setStatus(`Created Vault! Save your key: ${key}`);
        } else if (mode === 'push') {
            if (!key) { setStatus('Paste your pc_... Sync Key or click "New Key & Push".'); return; }
            setStatus('Pushing local progress to Cloud Vault...');
            const backup = await cloudBackup();
            const res = await fetch(`${base}/api/v1/vault/backup`, {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'x-vault-key': key },
                body: JSON.stringify({ backup: withoutUnchangedSettings(SyncTicks.outgoing(backup, agreedTicks(key)), lastSyncedSettings(key)) })
            });
            const data = await res.json();
            if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
            rememberSyncedSettings(key, backup);
            await agreeAfterPush(base, key, backup);
            const leftOut = (data.skippedPlaythroughs || []).map(s => s.name).join(', ');
            setStatus(`Synced to Cloud Vault (v${data.version || 1}).${leftOut ? ` The cloud is full for some games, so these playthroughs were not stored: ${leftOut}.` : ''}`);
        } else if (mode === 'delete') {
            if (!key) { setStatus('Paste the pc_... Sync Key of the vault to delete.'); return; }
            if (!confirm('Erase this cloud vault for good? The key stops working everywhere. Progress saved in this browser is not touched.')) return;
            setStatus('Deleting cloud vault...');
            const res = await fetch(`${base}/api/v1/vault`, { method: 'DELETE', headers: { 'x-vault-key': key } });
            const data = await res.json();
            if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
            localStorage.removeItem('cloud_sync_key');
            localStorage.removeItem('cloud_sync_settings');
            localStorage.removeItem('cloud_sync_ticks');
            if (keyInput) keyInput.value = '';
            setStatus('Cloud vault deleted. Progress in this browser is unchanged.');
        } else if (mode === 'pull') {
            if (!key) { setStatus('Paste your pc_... Sync Key first.'); return; }
            setStatus('Pulling progress from Cloud Vault...');
            const data = await fetchVault(base, key);
            const count = await mergeVault(key, data.backup);
            setStatus(`Pulled & merged ${count} records from Cloud Vault (v${data.version || 1}).`);
        }
    } catch (err) {
        setStatus(`Sync failed: ${err.message}`);
    }
}


/* ── Misc ──────────────────────────────────────────────────────────────────── */
function setSort(opt, color) { S.sort=opt; if (S.listFilters) S.listFilters.personas.stat = null; buildListScreen(); }
function setEnemyTab(t) { S.enemyTab=t; buildListScreen(); }
function setEnemySort(opt) {
    if (S.enemySort === opt) S.enemySortDir = -S.enemySortDir;
    else { S.enemySort = opt; S.enemySortDir = 1; }
    buildListScreen();
}
function toggleFavOnly() { S.favOnly = !S.favOnly; buildListScreen(); }
function toggleAigisOnly() { S.aigisOnly = !S.aigisOnly; buildListScreen(); }

function onSearch(val) {
    S.query=val;
    document.getElementById('searchClear').style.display=val?'block':'none';
    const series=SERIES.find(s=>s.id===S.series);
    debounceSearch(()=>renderList(S.rawData[`${S.listMode}_${S.game}`]||{}, series?.color||'#2196F3'));
}
function clearSearch() { document.getElementById('searchInput').value=''; onSearch(''); }

function toggleFavorite() {
    if (!S.detail) return;
    const { type, name } = S.detail, id = favKeyFor(type, name);
    const c=SERIES.find(s=>s.id===S.series)?.color||'#f00';
    const wasFav = isFavorite(type, name);
    // An enemy's old heart has no marker
    if (wasFav) { if (!S.favorites.delete(id)) S.favorites.delete(`${S.game}_${name}`); } else { S.favorites.add(id); }
    const nowFav = !wasFav;
    const heartFilled = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
    const heartEmpty = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z"/></svg>`;
    ['favBtn','favBtnPhone'].forEach(btnId => {
        const btn = document.getElementById(btnId);
        if (btn) { btn.innerHTML = nowFav ? heartFilled : heartEmpty; btn.style.color = nowFav ? c : ''; }
    });
    saveLocal('favs', JSON.stringify([...S.favorites]));
    // Refresh row hearts if the list is visible (tablet two-pane)
    if (document.getElementById('screen-list')?.classList.contains('active')) {
        renderList(S.rawData[`${S.listMode}_${S.game}`]||{}, c);
    }
}
function shareDetail() {
    if (!S.detail) return;
    const { type, name } = S.detail;
    const url = `${location.origin}${location.pathname}#${S.game}/${type === 'enemy' ? 'enemies' : 'personas'}/${encodeURIComponent(name)}`;
    const text = `${name} (${getGameMeta(S.game).title})`;
    if (navigator.share) navigator.share({ title: name, text, url }).catch(() => {});
    else navigator.clipboard?.writeText(text + '\n' + url).then(() => alert('Link copied'));
}
function showLoading() { document.getElementById('listContent').innerHTML=`<div class="loading-wrap"><div class="spinner"></div><div>Loading…</div></div>`; }
function showEmpty(msg) { document.getElementById('listContent').innerHTML=`<div class="empty-state">${msg}</div>`; }
// For text inside a quoted JS string in an inline handler: escape for JS first, then for HTML
function esc(s) {
    return String(s ?? '')
        .replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[\r\n]+/g, ' ')
        .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ── Fusion Calculator ─────────────────────────────────────────────────────── */
const FUSION_CHART_PATHS = {
    p3fes:'./data/fusion-charts/p3-fusion-chart.json',      p3p:'./data/fusion-charts/p3p-fusion-chart.json',
    p3r:'./data/fusion-charts/p3r-fusion-chart.json',        p4:'./data/fusion-charts/p4-base-fusion-chart.json',
    p4g:'./data/fusion-charts/p4-fusion-chart.json',         p5:'./data/fusion-charts/p5-base-fusion-chart.json',
    p5r:'./data/fusion-charts/p5-fusion-chart.json'
};
const SPECIAL_PATHS = {
    p3fes:'./data/special-fusions/p3-special.json', p3p:'./data/special-fusions/p3-special.json',
    p3r:'./data/special-fusions/p3r-special.json',  p4:'./data/special-fusions/p4-special.json',
    p4g:'./data/special-fusions/p4-special.json',   p5:'./data/special-fusions/p5-special.json',
    p5r:'./data/special-fusions/p5r-special.json'
};
// P3R/P5/P5R use a triangular matrix; all others are square
const IS_TRIANGULAR = { p3r:true, p5:true, p5r:true };
const GEM_CHART_PATHS = { p5:'./data/fusion-charts/p5-gem-chart.json', p5r:'./data/fusion-charts/p5r-gem-chart.json' };

/* Loads the open game's compendium, fusion chart and special fusions into S.fusion. */
async function ensureFusionData(onLoading, onError) {
    if (!S.fusion.personas || S.fusion.game !== S.game) {
        // Deep links can switch game without selectGame(), so never reuse another game's data
        const gameId = S.game;
        const personaPath = PERSONA_PATHS[gameId];
        if (onLoading) onLoading();
        try {
            // Load personas
            const pRes = await fetch(PERSONA_PATHS[S.game]);
            if (!pRes.ok) throw new Error('Failed to load personas');
            const allPersonas = await pRes.json();

            // Filter DLC / EpisodeAigis
            const personaMap = {};
            Object.entries(allPersonas).forEach(([name, p]) => {
                if (!S.settings.showDlc && isDlcPersona(S.game, name, p)) return;
                if (!S.settings.showEpisodeAigis && p.episodeAigis) return;
                personaMap[name] = { ...p, name };
            });

            // Load fusion chart
            const cRes = await fetch(FUSION_CHART_PATHS[S.game]);
            if (!cRes.ok) throw new Error('Failed to load fusion chart');
            const chart = await cRes.json();

            // Load special fusions
            let specialData = {};
            try {
                const sRes = await fetch(SPECIAL_PATHS[S.game]);
                if (sRes.ok) specialData = await sRes.json();
            } catch(e) {}
            let gemChart = null;
            if (GEM_CHART_PATHS[S.game]) {
                const gRes = await fetch(GEM_CHART_PATHS[S.game]);
                if (!gRes.ok) throw new Error('Failed to load treasure demon chart');
                gemChart = await gRes.json();
            }
            if (S.game !== gameId || PERSONA_PATHS[gameId] !== personaPath) return false;
            Object.assign(S.fusion, indexFusionData(personaMap, specialData, chart, gemChart), { game: gameId, tree: null, recipes: null, skillsList: null });
            if (!personaMap[S.fusion.skillRouteTarget]) S.fusion.skillRouteTarget = null;
            S.fusion.personas = Object.keys(personaMap).sort((a,b)=>a.localeCompare(b));
            S.fusion.mode = 'reverse';
            S.fusion.selected = null;
            S.fusion.forwardSlots = [null, null, null];
            S.fusion.forwardSource = null;
            S.fusion.forwardSubTab = 'chamber';
        } catch(e) {
            if (onError) onError(e);
            return false;
        }
    }
    return true;

}

async function buildFusionScreen() {
    renderEpisodeSwitch('fusionEpisodes', true);
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    const el     = document.getElementById('fusionContent');

    const ready = await ensureFusionData(
        () => { el.innerHTML = `<div class="loading-wrap"><div class="spinner"></div><div>Loading fusion data…</div></div>`; },
        e => { el.innerHTML = `<div class="empty-state">Failed to load: ${e.message}</div>`; });
    if (!ready) return;

    updateFusionTabUI();
    const searchWrap = document.querySelector('#screen-fusion .pane-list > .search-wrap');
    if (searchWrap) {
        searchWrap.style.display = (S.fusion.mode === 'reverse' || S.fusion.mode === 'tree') ? 'flex' : 'none';
    }
    const placeholder = document.getElementById('fusionDetailPlaceholder');
    const detailContent = document.getElementById('fusionDetailContent');
    detailContent?.classList.remove('is-list');

    if (S.fusion.mode === 'forward') {
        if (placeholder) placeholder.style.display = 'none';
        if (detailContent) detailContent.style.display = 'none';
        renderForwardFusionScreen(color);
    } else if (S.fusion.mode === 'skillRoute') {
        if (placeholder) placeholder.style.display = 'none';
        if (detailContent) detailContent.style.display = 'none';
        renderSkillRouteScreen(color);
    } else if (S.fusion.mode === 'tree') {
        renderFusionTree();
    } else {
        if (S.fusion.selected) {
            if (isTablet()) {
                showFusionDetailPane(color);
            } else {
                renderFusionResults(color);
            }
        } else {
            if (placeholder) placeholder.style.display = '';
            if (detailContent) detailContent.style.display = 'none';
            renderFusionPersonaList(color);
        }
    }
}

function updateFusionTabUI() {
    const revBtn = document.getElementById('fusionTabReverse');
    const fwdBtn = document.getElementById('fusionTabForward');
    const routeBtn = document.getElementById('fusionTabSkillRoute');
    if (revBtn) revBtn.classList.toggle('active', S.fusion.mode === 'reverse');
    if (fwdBtn) fwdBtn.classList.toggle('active', S.fusion.mode === 'forward');
    if (routeBtn) routeBtn.classList.toggle('active', S.fusion.mode === 'skillRoute');
    document.getElementById('fusionTabTree')?.classList.toggle('active', S.fusion.mode === 'tree');
}

function setFusionMode(mode) {
    S.fusion.mode = mode;
    S.fusion.adding = false;
    document.getElementById('fusionDetailContent')?.classList.remove('is-list');
    updateFusionTabUI();
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    const searchWrap = document.querySelector('#screen-fusion .pane-list > .search-wrap');
    if (searchWrap) {
        searchWrap.style.display = (mode === 'reverse' || mode === 'tree') ? 'flex' : 'none';
    }
    const placeholder = document.getElementById('fusionDetailPlaceholder');
    const detailContent = document.getElementById('fusionDetailContent');
    if (mode === 'forward') {
        renderForwardFusionScreen(color);
    } else if (mode === 'skillRoute') {
        renderSkillRouteScreen(color);
    } else if (S.fusion.mode === 'tree') {
        renderFusionTree();
    } else {
        if (S.fusion.selected) {
            if (isTablet()) {
                showFusionDetailPane(color);
            } else {
                renderFusionResults(color);
            }
        } else {
            if (placeholder) placeholder.style.display = '';
            if (detailContent) detailContent.style.display = 'none';
            renderFusionPersonaList(color);
        }
    }
    syncHash();
}

/* ── Reverse Fusion (How to craft target Persona) ────────────────────────── */
function renderFusionPersonaList(color) {
    const el = document.getElementById('fusionContent');
    const q  = foldText(S.fusion.query || '');
    document.getElementById('fusionSearch').value = S.fusion.query || '';
    document.getElementById('fusionSearchClear').style.display = q ? 'block' : 'none';

    let items = S.fusion.personas || [];
    if (q) items = items.filter(name => {
        const p = S.fusion.personaMap[name];
        return textMatch(q, name, p.arcana || p.race);
    });

    if (!items.length) { el.innerHTML = `<div class="empty-state">No personas found</div>`; return; }

    const listed = S.fusion.mode === 'tree' && !isTablet() ? readFusionList().targets.length : 0;
    el.innerHTML = `<div class="fusion-hint">${S.fusion.mode === 'tree' ? 'Tap the Personas you want. You get one list of what to buy and fuse, in order.' : 'Select a persona to see fusion recipes'}</div>` +
        (listed ? `<button type="button" class="btn-quiet list-back" onclick="showFusionList()">Back to your list (${listed})</button>` : '') +
        items.map(name => {
            const p = S.fusion.personaMap[name];
            const level = p.level??p.lvl??'?';
            const arcana = p.arcana||p.race||'Unknown';
            const imgUrl = getPersonaImageFilename(name);
            return `<div class="row-card fusion-picker-card" onclick="selectFusionPersona('${esc(name)}')">
                <div class="persona-avatar-box" style="width:40px;height:40px">
                    <img src="${imgUrl}" class="persona-avatar-img" alt="" loading="lazy"
                         onload="this.classList.add('loaded')"
                         onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'">
                    <div class="persona-avatar-fallback" style="display:none;background:${color}22;color:${color}">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/></svg>
                    </div>
                </div>
                <div class="level-badge" style="background:${color}22;color:${color}">${level}</div>
                <div class="row-main">
                    <div class="row-name">${name}</div>
                    <div class="row-sub">${arcana}</div>
                </div>
                <div class="row-chevron" style="color:${color}">${CHEVRON_SVG}</div>
            </div>`;
        }).join('');
}

// Games with triangle (3-persona) fusion — P3/P4 games
const TRIANGLE_GAMES = new Set(['p3fes','p3p','p4','p4g']);

function selectFusionPersona(name) {
    const p = S.fusion.personaMap?.[name];
    if (!p) return;
    if (S.fusion.mode === 'tree') { S.fusion.tree = null; addToFusionList(name); return; }
    S.fusion.selected = { name, data: p };
    S.fusion.recipes  = calcFusionRecipes(name);
    S.fusion.isTriangle = false;
    if (!S.fusion.recipes.length && TRIANGLE_GAMES.has(S.game)) {
        S.fusion.recipes = calcTriangleRecipes(name);
        S.fusion.isTriangle = S.fusion.recipes.length > 0;
    }
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    if (isTablet()) {
        showFusionDetailPane(color);
    } else {
        renderFusionResults(color);
        syncHash();
    }
}

function toggleFusionOwnedOnly() {
    S.fusion.ownedOnly = !S.fusion.ownedOnly;
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    if (isTablet()) showFusionDetailPane(color);
    else renderFusionResults(color);
}

function renderFusionRecipesListHtml(recipes, color, isPane) {
    if (!recipes || !recipes.length) {
        return `<div class="empty-state" style="${isPane?'':'margin-top:24px'}">No recipes exist for this persona${!S.settings.showDlc?' (DLC personas are also hidden)':''}</div>`;
    }
    const ownedOnly = !!S.fusion.ownedOnly;
    const filtered = ownedOnly
        ? recipes.filter(combo => combo.every(ing => isPersonaOwned(S.game, ing.name)))
        : recipes;

    const filterHeaderHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:${isPane?'8px 0 6px':'8px 16px 6px'}">
            <div class="fusion-count" style="padding:0">${filtered.length}${ownedOnly ? ` of ${recipes.length}` : ''} recipe${filtered.length!==1?'s':''} found${S.fusion.isTriangle?' · triangle fusion (3 personas)':''} · cheapest first</div>
            <button class="compendium-pill ${ownedOnly?'active':''}" onclick="toggleFusionOwnedOnly()">Owned Ingredients Only</button>
        </div>`;

    if (!filtered.length) {
        return filterHeaderHtml + `<div class="empty-state">No recipes match Owned Ingredients Only. Register more personas in the Compendium or turn off the filter.</div>`;
    }

    return filterHeaderHtml + filtered.map((combo, idx) => {
        const cost = getRecipeTotalCost(combo);
        const isCheapest = idx === 0;
        const cheapestBadge = isCheapest ? `<div style="font-size:10px;font-weight:bold;color:#4CAF50;margin-bottom:4px;width:100%">Cheapest option</div>` : '';
        const costHtml = `<div class="fusion-cost" style="display:flex;justify-content:flex-end;width:100%;margin-top:6px;font-size:11px;font-weight:bold;color:${isCheapest?'#4CAF50':'#FFD700'}">Total Cost: ¥ ${cost.toLocaleString()}</div>`;
        const marginStyle = isPane ? 'margin:0 0 8px;' : '';
        if (combo.length === 2) {
            return `<div class="fusion-recipe-card" style="${marginStyle}flex-direction:column;align-items:stretch;${isCheapest?'border-color:rgba(76,175,80,0.6);':''}">
                ${cheapestBadge}
                <div style="display:flex;align-items:center;width:100%">
                    ${combo.map((ing, i) => {
                        const ingOwned = isPersonaOwned(S.game, ing.name);
                        return `
                        ${i>0?`<div class="fusion-plus" style="color:${color}">+</div>`:''}
                        <div class="fusion-ingredient" onclick="selectFusionPersona('${esc(ing.name)}')">
                            <div class="fusion-ing-avatar-box">
                                <img src="${getPersonaImageFilename(ing.name)}" class="fusion-ing-avatar-img" alt="" loading="lazy" onerror="this.parentElement.style.display='none'">
                            </div>
                            <div style="min-width:0">
                                <div class="fusion-ing-name" style="color:${color};display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                                    <span>${ing.name}</span>
                                    ${ingOwned ? `<span class="owned-badge">Owned</span>` : ''}
                                </div>
                                <div class="fusion-ing-sub">${ing.data.arcana||ing.data.race||'Unknown'} · Lv. ${ing.data.level??ing.data.lvl??'?'}</div>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
                ${costHtml}
            </div>`;
        } else {
            return `<div class="fusion-recipe-card fusion-recipe-card--vertical" style="${marginStyle}${isCheapest?'border-color:rgba(76,175,80,0.6);':''}">
                ${cheapestBadge}
                ${combo.map((ing, i) => {
                    const ingOwned = isPersonaOwned(S.game, ing.name);
                    return `
                    ${i>0?`<div class="fusion-plus-v" style="color:${color}">+</div>`:''}
                    <div class="fusion-ingredient-v" onclick="selectFusionPersona('${esc(ing.name)}')">
                        <div class="fusion-ing-avatar-box" style="display:inline-flex;vertical-align:middle;margin-right:6px">
                            <img src="${getPersonaImageFilename(ing.name)}" class="fusion-ing-avatar-img" alt="" loading="lazy" onerror="this.parentElement.style.display='none'">
                        </div>
                        <div style="display:inline-block;vertical-align:middle">
                            <div class="fusion-ing-name" style="color:${color};display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                                <span>${ing.name}</span>
                                ${ingOwned ? `<span class="owned-badge">Owned</span>` : ''}
                            </div>
                            <div class="fusion-ing-sub">${ing.data.arcana||ing.data.race||'Unknown'} · Lv. ${ing.data.level??ing.data.lvl??'?'}</div>
                        </div>
                    </div>`;
                }).join('')}
                ${costHtml}
            </div>`;
        }
    }).join('');
}

function showFusionDetailPane(color) {
    const { selected, recipes } = S.fusion;
    if (!selected) return;
    document.getElementById('fusionDetailPlaceholder').style.display = 'none';
    const paneContent = document.getElementById('fusionDetailContent');
    paneContent.style.display = 'flex';
    document.getElementById('fusionDetailTitle').textContent = selected.name;

    const p = selected.data;
    const level = p.level??p.lvl??'?';
    const arcana = p.arcana||p.race||'Unknown';
    const el = document.getElementById('fusionRecipeContent');
    const selectedImg = getPersonaImageFilename(selected.name);

    let html = `<div class="fusion-selected-card" style="border-color:${color};margin:0">
        <div class="fusion-ing-avatar-box">
            <img src="${selectedImg}" class="fusion-ing-avatar-img" alt="" loading="lazy" onerror="this.parentElement.style.display='none'">
        </div>
        <div class="fusion-selected-info">
            <div class="fusion-selected-name">${selected.name}</div>
            <div class="fusion-selected-sub" style="color:${color}">${arcana} · Lv. ${level}</div>
        </div>
        <button class="compendium-pill" onclick="selectTreeTarget('${esc(selected.name)}')">Tree</button>
        <button class="compendium-pill" onclick="jumpToPersona('${esc(selected.name)}')">Persona Details</button>
    </div>`;

    if (p.unlock) {
        html += `<div class="unlock-box" style="margin:8px 0">
            <div class="unlock-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="#FFD700"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg></div>
            <div><div class="unlock-label">How to Unlock</div><div class="unlock-text">${p.unlock}</div></div>
        </div>`;
    }

    html += renderFusionRecipesListHtml(recipes, color, true);
    el.innerHTML = html;
    el.scrollTop = 0;
    A11y.paneOpened('fusionDetailTitle');
}

function renderFusionResults(color) {
    const el = document.getElementById('fusionContent');
    const { selected, recipes } = S.fusion;
    if (!selected) return;

    const p = selected.data;
    const level = p.level??p.lvl??'?';
    const arcana = p.arcana||p.race||'Unknown';
    const selectedImg = getPersonaImageFilename(selected.name);

    let html = `<div class="fusion-selected-card" style="border-color:${color}">
        <div class="fusion-ing-avatar-box">
            <img src="${selectedImg}" class="fusion-ing-avatar-img" alt="" loading="lazy" onerror="this.parentElement.style.display='none'">
        </div>
        <div class="fusion-selected-info">
            <div class="fusion-selected-name">${selected.name}</div>
            <div class="fusion-selected-sub" style="color:${color}">${arcana} · Lv. ${level}</div>
        </div>
        <button class="compendium-pill" onclick="selectTreeTarget('${esc(selected.name)}')">Tree</button>
        <button class="compendium-pill" onclick="jumpToPersona('${esc(selected.name)}')">Details</button>
        <button class="icon-btn" onclick="clearFusionSelection()" title="Clear" aria-label="Clear"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
    </div>`;

    if (p.unlock) {
        html += `<div class="unlock-box">
            <div class="unlock-icon"><svg viewBox="0 0 24 24" width="20" height="20" fill="#FFD700"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg></div>
            <div><div class="unlock-label">How to Unlock</div><div class="unlock-text">${p.unlock}</div></div>
        </div>`;
    }

    html += renderFusionRecipesListHtml(recipes, color, false);
    el.innerHTML = html;
    el.scrollTop = 0;
}

function clearFusionSelection() {
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    if (S.fusion.mode === 'tree') {
        if (S.fusion.tree?.target) clearTreeTarget();
        return;
    }
    if (S.fusion.mode === 'forward') {
        clearForwardSlots();
        return;
    }
    if (S.fusion.mode === 'skillRoute') {
        clearSkillRouteTarget();
        clearSkillRouteSkills();
        return;
    }
    S.fusion.selected = null;
    S.fusion.recipes  = null;
    if (isTablet()) {
        clearFusionSelectionPane();
    } else {
        renderFusionPersonaList(color);
        syncHash();
    }
}

function clearFusionSelectionPane() {
    S.fusion.selected = null;
    S.fusion.recipes  = null;
    document.getElementById('fusionDetailPlaceholder').style.display = '';
    document.getElementById('fusionDetailContent').style.display = 'none';
    const series = SERIES.find(s=>s.id===S.series);
    renderFusionPersonaList(series?.color||'#2196F3');
}

function onFusionSearch(val) {
    S.fusion.query = val;
    document.getElementById('fusionSearchClear').style.display = val?'block':'none';
    // Typing goes back to the list to search it
    if (S.fusion.mode !== 'tree' && S.fusion.selected && !isTablet()) { S.fusion.selected = null; S.fusion.recipes = null; syncHash(); }
    const series = SERIES.find(s=>s.id===S.series);
    debounceSearch(() => S.fusion.mode === 'tree' && !val ? renderFusionTree() : renderFusionPersonaList(series?.color||'#2196F3'));
}
function clearFusionSearch() { document.getElementById('fusionSearch').value=''; onFusionSearch(''); }

/* Mirrors fusion/FusionCalculator.kt. Change both together.
   Forward rules are the single source of truth: reverse lookups are built by fusing every
   pair, so a recipe list can never contradict the forward calculator. */
const fusionLevel  = p => p.level ?? p.lvl ?? 0;
const fusionArcana = p => p.arcana || p.race || '';

function indexFusionData(personaMap, specialData, chart, gemChart) {
    // Treasure demons are listed with no recipe: they can be ingredients but never results
    const gemNames = new Set(Object.keys(specialData).filter(n => !specialData[n].length));
    const byArcana = {}, resultsByArcana = {};
    for (const [name, data] of Object.entries(personaMap)) {
        if (gemNames.has(name)) continue;
        (byArcana[fusionArcana(data)] ||= []).push({ name, data });
    }
    for (const [arcana, list] of Object.entries(byArcana)) {
        list.sort((a, b) => fusionLevel(a.data) - fusionLevel(b.data));
        resultsByArcana[arcana] = list.filter(p => !specialData[p.name]);
    }
    const specialByIngredients = {};
    for (const [result, recipes] of Object.entries(specialData)) {
        for (const recipe of recipes) specialByIngredients[[...recipe].sort().join('|')] = result;
    }
    const raceOrder = Object.fromEntries(chart.races.map((r, i) => [r, i]));
    return { personaMap, specialData, chart, gemChart, gemNames, byArcana, resultsByArcana, specialByIngredients, raceOrder, recipesByResult: null };
}

function fusionChartCell(row, col) {
    const cell = S.fusion.chart.table[row]?.[col];
    return cell && cell !== '-' ? cell : null;
}

// Two-way chart: upper half of square charts, the only half of triangular ones
function getResultArcanaWeb(arc1, arc2) {
    if (arc1 === arc2) return arc1;
    const i = S.fusion.raceOrder[arc1], j = S.fusion.raceOrder[arc2];
    if (i === undefined || j === undefined) return null;
    const low = Math.min(i, j), high = Math.max(i, j);
    return IS_TRIANGULAR[S.game] ? fusionChartCell(high, low) : fusionChartCell(low, high);
}

// Three-way chart: lower half of square charts, diagonal included
function getTripleArcanaWeb(arc1, arc2) {
    if (IS_TRIANGULAR[S.game]) return null;
    const i = S.fusion.raceOrder[arc1], j = S.fusion.raceOrder[arc2];
    if (i === undefined || j === undefined) return null;
    return fusionChartCell(Math.max(i, j), Math.min(i, j));
}

function findSpecialFusionWeb(names) {
    if (new Set(names).size !== names.length) return null;
    const result = S.fusion.specialByIngredients[[...names].sort().join('|')];
    return result && S.fusion.personaMap[result] ? result : null;
}

// A treasure demon moves the other persona up or down by ranks within its own arcana
function fuseWithGemWeb(gemName, otherName) {
    const { gemChart, personaMap, resultsByArcana } = S.fusion;
    if (!gemChart) return null;
    const other = { name: otherName, data: personaMap[otherName] };
    const arcana = fusionArcana(other.data);
    const offset = gemChart.table[gemChart.races.indexOf(arcana)]?.[gemChart.gems.indexOf(gemName)];
    if (!offset) return null;
    let ladder = resultsByArcana[arcana] || [];
    // A special-recipe persona is not a result, so slot it into the ladder by level
    if (!ladder.some(p => p.name === otherName)) {
        ladder = [...ladder, other].sort((a, b) => fusionLevel(a.data) - fusionLevel(b.data));
    }
    return ladder[ladder.findIndex(p => p.name === otherName) + offset]?.name || null;
}

// Past the top of an arcana the result is its highest persona, unless that is an ingredient
function topResult(arcana, name1, name2) {
    const top = (S.fusion.resultsByArcana[arcana] || []).slice(-1)[0];
    return top && top.name !== name1 && top.name !== name2 ? top : null;
}

function fusePairWeb(name1, name2) {
    const { personaMap, gemNames, resultsByArcana } = S.fusion;
    const p1 = personaMap[name1], p2 = personaMap[name2];
    if (!p1 || !p2 || name1 === name2) return null;
    const special = findSpecialFusionWeb([name1, name2]);
    if (special) return special;
    if (gemNames.has(name1) !== gemNames.has(name2)) {
        return gemNames.has(name1) ? fuseWithGemWeb(name1, name2) : fuseWithGemWeb(name2, name1);
    }
    const arc1 = fusionArcana(p1), arc2 = fusionArcana(p2);
    const arcana = getResultArcanaWeb(arc1, arc2);
    if (!arcana) return null;
    const level = Math.floor((fusionLevel(p1) + fusionLevel(p2)) / 2) + 1;
    const pool = (resultsByArcana[arcana] || []).filter(p => p.name !== name1 && p.name !== name2);
    // Same arcana ranks down from the target level, different arcanas rank up to it
    const match = arc1 === arc2
        ? pool.filter(p => fusionLevel(p.data) <= level).pop()
        : pool.find(p => fusionLevel(p.data) >= level) || topResult(arcana, name1, name2);
    return match?.name || null;
}

function calcFusionRecipes(targetName) {
    const { personaMap, specialData } = S.fusion;
    if (!personaMap[targetName]) return [];
    const entry = name => ({ name, data: personaMap[name] });
    if (specialData[targetName]) {
        return specialData[targetName].filter(combo => combo.every(n => personaMap[n])).map(combo => combo.map(entry));
    }
    if (!S.fusion.recipesByResult) {
        const index = {}, names = Object.keys(personaMap);
        for (let i = 0; i < names.length; i++) {
            for (let j = i + 1; j < names.length; j++) {
                const result = fusePairWeb(names[i], names[j]);
                if (result && !specialData[result]) (index[result] ||= []).push([names[i], names[j]]);
            }
        }
        S.fusion.recipesByResult = index;
    }
    return (S.fusion.recipesByResult[targetName] || [])
        .map(pair => pair.map(entry))
        .sort((a, b) => getRecipeTotalCost(a) - getRecipeTotalCost(b));
}

function estimatePersonaCost(lvl) {
    const l = Number(lvl) || 1;
    return 27 * l * l + 120 * l + 2000;
}

function getRecipeTotalCost(combo) {
    if (combo && combo.totalCost) return combo.totalCost;
    if (!Array.isArray(combo)) return 0;
    return combo.reduce((sum, ing) => {
        const lvl = ing.data?.level ?? ing.data?.lvl ?? 1;
        return sum + estimatePersonaCost(lvl);
    }, 0);
}

// Highest level is the third ingredient, ties go to the earlier arcana
function compareTripleOrder(a, b) {
    const order = p => S.fusion.raceOrder[fusionArcana(p.data)] ?? 999;
    return fusionLevel(b.data) - fusionLevel(a.data) || order(a) - order(b);
}

function tripleResultWeb(arcana, names, levelSum) {
    const level = Math.floor(levelSum / 3) + 5;
    return (S.fusion.resultsByArcana[arcana] || []).find(p => fusionLevel(p.data) >= level && !names.includes(p.name))?.name || null;
}

function fuseTriangleWeb(names) {
    if (new Set(names).size !== 3) return null;
    const [third, first, second] = names.map(name => ({ name, data: S.fusion.personaMap[name] })).sort(compareTripleOrder);
    const middle = getResultArcanaWeb(fusionArcana(first.data), fusionArcana(second.data));
    const arcana = middle && getTripleArcanaWeb(middle, fusionArcana(third.data));
    if (!arcana) return null;
    return tripleResultWeb(arcana, names, fusionLevel(third.data) + fusionLevel(first.data) + fusionLevel(second.data));
}

function calcTriangleRecipes(targetName) {
    const { personaMap, specialData, gemNames } = S.fusion;
    const target = personaMap[targetName];
    if (!target || specialData[targetName] || IS_TRIANGULAR[S.game]) return [];
    const targetArcana = fusionArcana(target);
    const recipes = [];

    // Sorted so the third ingredient always comes first
    const pool = Object.keys(personaMap)
        .filter(name => name !== targetName && !gemNames.has(name))
        .map(name => ({ name, data: personaMap[name] }))
        .sort(compareTripleOrder)
        .map(p => ({ ...p, arcana: fusionArcana(p.data), level: fusionLevel(p.data) }));

    for (let i = 0; i < pool.length; i++) {
        const third = pool[i];
        for (let j = i + 1; j < pool.length; j++) {
            const first = pool[j];
            for (let k = j + 1; k < pool.length; k++) {
                const second = pool[k];
                const middle = getResultArcanaWeb(first.arcana, second.arcana);
                if (!middle || getTripleArcanaWeb(middle, third.arcana) !== targetArcana) continue;
                const names = [second.name, first.name, third.name];
                if (tripleResultWeb(targetArcana, names, third.level + first.level + second.level) !== targetName) continue;
                recipes.push({ names, cost: estimatePersonaCost(third.level) + estimatePersonaCost(first.level) + estimatePersonaCost(second.level) });
            }
        }
    }

    return recipes.sort((a, b) => a.cost - b.cost).slice(0, 100).map(({ names, cost }) => {
        const combo = names.map(name => ({ name, data: personaMap[name] }));
        combo.totalCost = cost;
        return combo;
    });
}

/* ── Forward Fusion Functions (Combine Ingredients & Explore Outputs) ────── */
function calcForwardFusionWeb(names) {
    const validNames = (names || []).filter(Boolean);
    const { personaMap, specialData } = S.fusion;
    if (!personaMap || validNames.length < 2 || validNames.some(n => !personaMap[n])) return null;
    const result = validNames.length === 2
        ? fusePairWeb(validNames[0], validNames[1])
        : findSpecialFusionWeb(validNames) || fuseTriangleWeb(validNames);
    return result ? { name: result, data: personaMap[result], isSpecial: !!specialData[result] } : null;
}

function calcForwardFusionsFromWeb(sourceName) {
    const { personas, personaMap } = S.fusion;
    if (!sourceName || !personaMap[sourceName]) return [];
    const results = [];
    const seen = new Set();
    for (const otherName of personas) {
        if (otherName === sourceName) continue;
        const outcome = calcForwardFusionWeb([sourceName, otherName]);
        if (outcome && outcome.data) {
            const key = `${otherName}=>${outcome.name}`;
            if (!seen.has(key)) {
                seen.add(key);
                results.push({ other: { name: otherName, data: personaMap[otherName] }, result: outcome, isSpecial: outcome.isSpecial });
            }
        }
    }
    return results.sort((a, b) => (a.result.data.level ?? 0) - (b.result.data.level ?? 0));
}

function setForwardSubTab(subTab) {
    S.fusion.forwardSubTab = subTab;
    const series = SERIES.find(s=>s.id===S.series);
    renderForwardFusionScreen(series?.color||'#2196F3');
}

function renderForwardFusionScreen(color) {
    const el = document.getElementById('fusionContent');
    const { forwardSubTab, forwardSlots, forwardSource, forwardQuery } = S.fusion;
    const isDesk = isTablet();

    let leftHtml = `
    <div class="fusion-subtab-bar">
        <button class="fusion-subtab-btn ${forwardSubTab==='chamber'?'active':''}" onclick="setForwardSubTab('chamber')">
            <span>Combine Ingredients</span>
        </button>
        <button class="fusion-subtab-btn ${forwardSubTab==='fromPersona'?'active':''}" onclick="setForwardSubTab('fromPersona')">
            <span>By Base Persona</span>
        </button>
    </div>`;

    if (forwardSubTab === 'chamber') {
        const slot0 = forwardSlots[0], slot1 = forwardSlots[1], slot2 = forwardSlots[2];
        const result = calcForwardFusionWeb(forwardSlots);

        leftHtml += `
        <div class="forward-chamber-wrap">
            <div style="display:flex;justify-content:space-between;align-items:center">
                <div style="font-weight:700;font-size:1rem;color:var(--text)">Ingredient Slots:</div>
                <div style="display:flex;gap:6px">
                    <button class="slot-action-btn" onclick="swapForwardIngredients()" ${(!slot0&&!slot1)?'disabled style="opacity:.4;cursor:not-allowed"':''}>Swap</button>
                    <button class="slot-action-btn" onclick="clearForwardSlots()" ${(!slot0&&!slot1&&!slot2)?'disabled style="opacity:.4;cursor:not-allowed"':''}>Clear All</button>
                </div>
            </div>

            <!-- Slot 1 -->
            ${renderForwardSlotCard(0, slot0, '1st Ingredient (Required)', color)}

            <!-- Slot 2 -->
            ${renderForwardSlotCard(1, slot1, '2nd Ingredient (Required)', color)}

            <!-- Slot 3 -->
            ${renderForwardSlotCard(2, slot2, TRIANGLE_GAMES.has(S.game) ? '3rd Ingredient (Optional / Triangle)' : '3rd Ingredient (Special Recipes Only)', color)}

            ${!isDesk ? `
                <div style="font-weight:700;font-size:1rem;color:var(--text);margin-top:12px">Fused Persona Result:</div>
                ${renderForwardResultBox(result, color)}
            ` : ''}
        </div>`;

        if (isDesk) {
            const placeholder = document.getElementById('fusionDetailPlaceholder');
            const detailContent = document.getElementById('fusionDetailContent');
            if (placeholder) placeholder.style.display = 'none';
            if (detailContent) detailContent.style.display = 'flex';
            document.getElementById('fusionDetailTitle').textContent = 'Fused Persona Result';
            document.getElementById('fusionRecipeContent').innerHTML = renderForwardResultBox(result, color);
        }
    } else {
        // From Persona sub-tab
        const sourceData = forwardSource ? S.fusion.personaMap[forwardSource] : null;
        leftHtml += `
        <div class="forward-chamber-wrap">
            <div style="font-weight:700;font-size:1rem;color:var(--text)">Base Persona to Fuse:</div>
            ${sourceData ? `
                <div class="forward-slot-card" style="border-color:${color}">
                    <div onclick="openForwardPicker('source')" style="flex:1;cursor:pointer">
                        <div style="font-weight:700;font-size:1.05rem;color:var(--text)">${sourceData.name || forwardSource}</div>
                        <div style="font-size:.85rem;color:${color}">${sourceData.arcana||sourceData.race||''} · Lv. ${sourceData.level??sourceData.lvl??'?'}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px">
                        <button class="slot-action-btn" onclick="openForwardPicker('source')">Change</button>
                        <button class="slot-clear-btn" onclick="clearForwardSource()" title="Remove" aria-label="Remove ${escHtml(forwardSource)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
                    </div>
                </div>
            ` : `
                <div class="forward-slot-card forward-slot-empty" onclick="openForwardPicker('source')">
                    <div style="display:flex;align-items:center;gap:10px">
                        <div class="slot-num-badge">+</div>
                        <div>
                            <div style="font-weight:700;color:${color}">+ Select Base Persona</div>
                            <div style="font-size:.8rem;color:var(--text2)">Explore all Personas you can fuse with this base</div>
                        </div>
                    </div>
                    <div class="slot-add-chip" style="background:${color}22;color:${color}">Select +</div>
                </div>
            `}
            <div class="search-wrap" style="margin-top:8px">
                <input id="forwardSearchInput" class="search-input" type="text" placeholder="Filter outputs or partner persona..." value="${escHtml(forwardQuery||'')}" oninput="onForwardQuery(this.value)">
            </div>
            ${!isDesk ? `
                <div id="forwardOutputCount" class="fusion-count"></div>
                <div id="forwardOutputList" style="display:flex;flex-direction:column;gap:8px"></div>
            ` : ''}
        </div>`;

        if (isDesk) {
            const placeholder = document.getElementById('fusionDetailPlaceholder');
            const detailContent = document.getElementById('fusionDetailContent');
            if (placeholder) placeholder.style.display = 'none';
            if (detailContent) detailContent.style.display = 'flex';
            document.getElementById('fusionDetailTitle').textContent = forwardSource ? `Possible Fusions with ${forwardSource}` : 'Forward Fusions';
            document.getElementById('fusionRecipeContent').innerHTML = renderForwardOutputListHtml(color);
        }
    }

    el.innerHTML = leftHtml;
    el.scrollTop = 0;

    if (!isDesk && forwardSubTab === 'fromPersona' && forwardSource && S.fusion.personaMap[forwardSource]) {
        renderForwardOutputList(color);
    }
}

function renderForwardOutputListHtml(color) {
    if (!S.fusion.forwardSource) {
        return `<div class="empty-state" style="padding:24px;border:1px dashed var(--hairline-soft);border-radius:var(--r-lg)">Select a base Persona on the left to explore all possible forward combinations</div>`;
    }
    const allRecipes = calcForwardFusionsFromWeb(S.fusion.forwardSource);
    const q = foldText(S.fusion.forwardQuery || '');
    const filtered = q ? allRecipes.filter(r =>
        textMatch(q, r.result.name, r.result.data.arcana, r.other.name)
    ) : allRecipes;

    if (!filtered.length) {
        return `<div class="empty-state">No fusions match filter</div>`;
    }

    return `
        <div class="fusion-count" style="padding:4px 0 8px">${filtered.length} possible fusion${filtered.length!==1?'s':''} with ${S.fusion.forwardSource}</div>
        <div style="display:flex;flex-direction:column;gap:8px">
            ${filtered.map(r => `
                <div class="fusion-recipe-card" style="margin:0;cursor:pointer" onclick="selectPersona('${esc(r.result.name)}')">
                    <div style="flex:1">
                        <div style="font-size:.82rem;color:var(--text2)">+ ${r.other.name} (${r.other.data.arcana||''} Lv.${r.other.data.level??'?'})</div>
                        <div style="font-weight:700;font-size:1rem;color:var(--text);margin-top:2px">
                            = ${r.result.name}
                            ${r.isSpecial ? `<span class="badge" style="background:#FFD70022;color:#FFD700;font-size:.7rem;margin-left:4px">Special</span>` : ''}
                        </div>
                        <div style="font-size:.82rem;color:${color}">${r.result.data.arcana||''} · Lv. ${r.result.data.level??'?'}</div>
                    </div>
                    <div class="row-chevron" style="color:var(--text2)">${CHEVRON_SVG}</div>
                </div>
            `).join('')}
        </div>`;
}

function renderForwardOutputList(color) {
    const listEl = document.getElementById('forwardOutputList');
    const countEl = document.getElementById('forwardOutputCount');
    if (!listEl) return;
    const allRecipes = calcForwardFusionsFromWeb(S.fusion.forwardSource);
    const q = foldText(S.fusion.forwardQuery || '');
    const filtered = q ? allRecipes.filter(r =>
        textMatch(q, r.result.name, r.result.data.arcana, r.other.name)
    ) : allRecipes;

    if (countEl) {
        countEl.textContent = `${filtered.length} possible fusion${filtered.length!==1?'s':''} found`;
    }

    if (!filtered.length) {
        listEl.innerHTML = `<div class="empty-state">No fusions match filter</div>`;
        return;
    }

    listEl.innerHTML = filtered.map(r => `
        <div class="fusion-recipe-card" style="margin:0;cursor:pointer" onclick="selectPersona('${esc(r.result.name)}')">
            <div style="flex:1">
                <div style="font-size:.82rem;color:var(--text2)">+ ${r.other.name} (${r.other.data.arcana||''} Lv.${r.other.data.level??'?'})</div>
                <div style="font-weight:700;font-size:1rem;color:var(--text);margin-top:2px">
                    = ${r.result.name}
                    ${r.isSpecial ? `<span class="badge" style="background:#FFD70022;color:#FFD700;font-size:.7rem;margin-left:4px">Special</span>` : ''}
                </div>
                <div style="font-size:.82rem;color:${color}">${r.result.data.arcana||''} · Lv. ${r.result.data.level??'?'}</div>
            </div>
            <div class="row-chevron" style="color:var(--text2)">${CHEVRON_SVG}</div>
        </div>
    `).join('');
}

function renderForwardSlotCard(slotIndex, personaName, label, color) {
    const p = personaName ? S.fusion.personaMap[personaName] : null;
    if (!p) {
        return `
        <div class="forward-slot-card forward-slot-empty" onclick="openForwardPicker(${slotIndex})">
            <div style="display:flex;align-items:center;gap:10px">
                <div class="slot-num-badge">${slotIndex + 1}</div>
                <div>
                    <div style="font-weight:700;font-size:.95rem;color:${color}">+ ${label}</div>
                    <div style="font-size:.78rem;color:var(--text3)">Click here to choose a Persona</div>
                </div>
            </div>
            <div class="slot-add-chip" style="background:${color}22;color:${color}">Select +</div>
        </div>`;
    }
    return `
    <div class="forward-slot-card" style="border-color:${color}">
        <div onclick="openForwardPicker(${slotIndex})" style="flex:1;cursor:pointer">
            <div style="font-size:.72rem;color:var(--text3);text-transform:uppercase;font-weight:700">Ingredient ${slotIndex + 1}</div>
            <div style="font-weight:700;font-size:1.05rem;color:var(--text);margin-top:1px">${personaName}</div>
            <div style="font-size:.82rem;color:${color}">${p.arcana||p.race||''} · Lv. ${p.level??p.lvl??'?'}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
            <button class="slot-action-btn" onclick="openForwardPicker(${slotIndex})">Change</button>
            <button class="slot-clear-btn" onclick="clearForwardSlot(${slotIndex})" title="Remove" aria-label="Remove ${escHtml(personaName)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
        </div>
    </div>`;
}

function renderForwardResultBox(result, color) {
    const activeCount = S.fusion.forwardSlots.filter(Boolean).length;
    if (activeCount === 0) {
        return `<div class="empty-state" style="padding:24px;border:1px dashed var(--hairline-soft);border-radius:var(--r-lg)">Select at least 2 ingredients on the left to fuse and view the complete compendium entry</div>`;
    }
    if (activeCount === 1) {
        return `<div class="empty-state" style="padding:24px;border:1px dashed var(--brass);color:var(--brass);border-radius:var(--r-lg);font-weight:600">1 ingredient selected. Click Slot 2 on the left to complete the fusion!</div>`;
    }
    if (!result || !result.data) {
        return `<div class="empty-state" style="padding:24px;border:1px solid #ff525244;color:#ff5252;border-radius:var(--r-lg);font-weight:700">No Valid Fusion Combination for these ingredients</div>`;
    }

    const p = result.data;
    const level = p.level ?? p.lvl ?? '?';
    const estCost = Math.round((Number(level || 1) * Number(level || 1) * 27) + 2000);

    let html = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;padding:8px 12px;background:var(--raised);border-radius:var(--r-md);border:1px solid ${color}44">
        <div>
            <span style="font-size:.8rem;color:var(--text2);font-weight:600">Fused Persona:</span>
            <strong style="margin-left:6px;color:${color}">${result.name}</strong>
            ${result.isSpecial ? `<span class="badge" style="background:#FFD70022;color:#FFD700;font-size:.7rem;margin-left:6px">Special Fusion</span>` : ''}
        </div>
        <div style="font-size:.85rem;font-weight:700;color:var(--brass)">Est. Cost: ¥ ${estCost.toLocaleString()}</div>
    </div>`;

    html += renderPersonaDetailHtml(result.name, p, color);
    return html;
}

function openForwardPicker(slot) {
    S.fusion.activePickerSlot = slot;
    renderPersonaPickerModal();
}

function closePersonaPicker() {
    const modal = document.getElementById('personaPickerModal');
    if (!modal) return;
    modal.remove();
    A11y.closeDialog(modal);
}

function selectPersonaFromPicker(name) {
    if (S.fusion.activePickerSlot === 'source') {
        S.fusion.forwardSource = name;
        S.fusion.forwardSubTab = 'fromPersona';
    } else if (S.fusion.activePickerSlot === 'skillRouteTarget') {
        S.fusion.skillRouteTarget = name;
    } else {
        const slotIdx = parseInt(S.fusion.activePickerSlot, 10);
        if (!isNaN(slotIdx) && slotIdx >= 0 && slotIdx <= 2) {
            S.fusion.forwardSlots[slotIdx] = name;
            S.fusion.forwardSubTab = 'chamber';
        }
    }
    closePersonaPicker();
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    if (S.fusion.mode === 'skillRoute') {
        renderSkillRouteScreen(color);
    } else {
        renderForwardFusionScreen(color);
    }
}

function clearForwardSlot(slotIdx) {
    S.fusion.forwardSlots[slotIdx] = null;
    const series = SERIES.find(s=>s.id===S.series);
    renderForwardFusionScreen(series?.color||'#2196F3');
}

function clearForwardSlots() {
    S.fusion.forwardSlots = [null, null, null];
    const series = SERIES.find(s=>s.id===S.series);
    renderForwardFusionScreen(series?.color||'#2196F3');
}

function clearForwardSource() {
    S.fusion.forwardSource = null;
    const series = SERIES.find(s=>s.id===S.series);
    renderForwardFusionScreen(series?.color||'#2196F3');
}

function swapForwardIngredients() {
    const temp = S.fusion.forwardSlots[0];
    S.fusion.forwardSlots[0] = S.fusion.forwardSlots[1];
    S.fusion.forwardSlots[1] = temp;
    const series = SERIES.find(s=>s.id===S.series);
    renderForwardFusionScreen(series?.color||'#2196F3');
}

function onForwardQuery(val) {
    S.fusion.forwardQuery = val;
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    debounceSearch(() => {
        if (isTablet()) {
            const recipeContent = document.getElementById('fusionRecipeContent');
            if (recipeContent) recipeContent.innerHTML = renderForwardOutputListHtml(color);
        } else {
            renderForwardOutputList(color);
        }
    });
}

function openSkillRouteTargetPicker() {
    S.fusion.activePickerSlot = 'skillRouteTarget';
    renderPersonaPickerModal();
}

function clearSkillRouteTarget() {
    S.fusion.skillRouteTarget = null;
    const series = SERIES.find(s=>s.id===S.series);
    renderSkillRouteScreen(series?.color||'#2196F3');
}

function openSkillRouteSkillPicker() {
    renderSkillPickerModal();
}

function clearSkillRouteSkills() {
    S.fusion.skillRouteSkills = [];
    S.fusion.skillRouteSkill = null;
    const series = SERIES.find(s=>s.id===S.series);
    renderSkillRouteScreen(series?.color||'#2196F3');
}

function removeSkillRouteSkill(skillName) {
    S.fusion.skillRouteSkills = (S.fusion.skillRouteSkills || []).filter(s => s !== skillName);
    if (S.fusion.skillRouteSkill === skillName) {
        S.fusion.skillRouteSkill = S.fusion.skillRouteSkills[0] || null;
    }
    const series = SERIES.find(s=>s.id===S.series);
    renderSkillRouteScreen(series?.color||'#2196F3');
}

function selectSkillFromPicker(skillName) {
    if (!S.fusion.skillRouteSkills) S.fusion.skillRouteSkills = [];
    if (!S.fusion.skillRouteSkills.includes(skillName)) {
        S.fusion.skillRouteSkills.push(skillName);
    }
    S.fusion.skillRouteSkill = skillName;
    closeSkillPicker();
    const series = SERIES.find(s=>s.id===S.series);
    renderSkillRouteScreen(series?.color||'#2196F3');
}

function setSkillRoutePreload(targetName, skillName) {
    if (targetName) S.fusion.skillRouteTarget = targetName;
    if (skillName) {
        S.fusion.skillRouteSkills = [skillName];
        S.fusion.skillRouteSkill = skillName;
    }
    S.fusion.mode = 'skillRoute';
    navigate('fusion');
}

async function ensureSkillsLoaded() {
    const key = `skills_${S.game}`;
    if (!S.rawData[key]) {
        try {
            const r = await fetch(SKILL_PATHS[S.game]);
            if (r.ok) {
                const raw = await r.json();
                S.rawData[key] = normalizeListData(raw, 'skills');
            }
        } catch(e) {}
    }
    return S.rawData[key] || [];
}

function renderPersonaPickerModal() {
    closePersonaPicker();
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';

    const modal = document.createElement('div');
    modal.id = 'personaPickerModal';
    modal.className = 'picker-modal-backdrop';
    modal.innerHTML = `
        <div class="picker-modal-sheet" role="dialog" aria-modal="true" aria-labelledby="personaPickerTitle">
            <div class="picker-modal-header">
                <div id="personaPickerTitle" role="heading" aria-level="2" style="font-weight:700;font-size:1.1rem;color:var(--text)">Select Persona</div>
                <button class="icon-btn" onclick="closePersonaPicker()" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
            </div>
            <div style="padding:10px 16px 0">
                <div class="search-wrap">
                    <svg class="search-icon-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 14z"/></svg>
                    <input id="pickerModalSearch" class="search-input" type="text" placeholder="Search by name or arcana..." oninput="onPickerModalFilter(this.value)">
                </div>
            </div>
            <div id="pickerModalList" class="list-content" style="flex:1;overflow-y:auto;padding:8px 16px">
                ${renderPickerModalItems('', color)}
            </div>
        </div>
    `;
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closePersonaPicker();
    });
    document.body.appendChild(modal);
    A11y.openDialog(modal, closePersonaPicker, document.getElementById('pickerModalSearch'));
}

function renderPickerModalItems(query, color) {
    const q = foldText(query || '');
    const personas = S.fusion.personas || [];
    const filtered = q ? personas.filter(name => {
        const p = S.fusion.personaMap[name];
        return textMatch(q, name, p.arcana || p.race);
    }) : personas;

    if (!filtered.length) return `<div class="empty-state">No personas match search</div>`;

    return filtered.map(name => {
        const p = S.fusion.personaMap[name];
        const level = p.level ?? p.lvl ?? '?';
        const arcana = p.arcana || p.race || 'Unknown';
        return `
        <div class="row-card" onclick="selectPersonaFromPicker('${esc(name)}')">
            <div class="level-badge" style="background:${color}22;color:${color}">${level}</div>
            <div class="row-main">
                <div class="row-name">${name}</div>
                <div class="row-sub">${arcana}</div>
            </div>
            <div class="row-hint" style="color:${color}">+</div>
        </div>`;
    }).join('');
}

function onPickerModalFilter(val) {
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    const listEl = document.getElementById('pickerModalList');
    if (listEl) listEl.innerHTML = renderPickerModalItems(val, color);
}

/* ── Skill Modal Picker ────────────────────────────────────────────────────── */
async function renderSkillPickerModal() {
    closeSkillPicker();
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    await ensureSkillsLoaded();

    const modal = document.createElement('div');
    modal.id = 'skillPickerModal';
    modal.className = 'picker-modal-backdrop';
    modal.innerHTML = `
        <div class="picker-modal-sheet" role="dialog" aria-modal="true" aria-labelledby="skillPickerTitle">
            <div class="picker-modal-header">
                <div id="skillPickerTitle" role="heading" aria-level="2" style="font-weight:700;font-size:1.1rem;color:var(--text)">Select Desired Skill</div>
                <button class="icon-btn" onclick="closeSkillPicker()" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
            </div>
            <div style="padding:10px 16px 0">
                <div class="search-wrap">
                    <svg class="search-icon-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 14z"/></svg>
                    <input id="skillPickerModalSearch" class="search-input" type="text" placeholder="Search skills by name, element, effect..." oninput="onSkillPickerModalFilter(this.value)">
                </div>
            </div>
            <div id="skillPickerModalList" class="list-content" style="flex:1;overflow-y:auto;padding:8px 16px">
                ${renderSkillPickerModalItems('', color)}
            </div>
        </div>
    `;
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeSkillPicker();
    });
    document.body.appendChild(modal);
    A11y.openDialog(modal, closeSkillPicker, document.getElementById('skillPickerModalSearch'));
}

function closeSkillPicker() {
    const modal = document.getElementById('skillPickerModal');
    if (!modal) return;
    modal.remove();
    A11y.closeDialog(modal);
}

function renderSkillPickerModalItems(query, color) {
    const q = foldText(query || '');
    const skills = S.rawData[`skills_${S.game}`] || [];
    const filtered = q ? skills.filter(sk =>
        textMatch(q, sk.name, sk.element || sk.type, sk.effect)
    ) : skills;

    if (!filtered.length) return `<div class="empty-state">No skills match search</div>`;

    return filtered.map(sk => `
        <div class="row-card" onclick="selectSkillFromPicker('${esc(sk.name)}')">
            <div class="row-main">
                <div class="row-name" style="font-weight:700">${sk.name}</div>
                <div class="row-sub">${sk.effect || sk.element || ''}</div>
            </div>
            <div class="row-hint" style="color:#FFD700;font-size:.8rem">${sk.cost || sk.element || '+'}</div>
        </div>
    `).join('');
}

function onSkillPickerModalFilter(val) {
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    const listEl = document.getElementById('skillPickerModalList');
    if (listEl) listEl.innerHTML = renderSkillPickerModalItems(val, color);
}

async function renderSkillRouteScreen(color) {
    const el = document.getElementById('fusionContent');
    const { skillRouteTarget, skillRouteSkills, personaMap } = S.fusion;
    const skills = skillRouteSkills || [];
    const isDesk = isTablet();

    const targetData = skillRouteTarget ? personaMap[skillRouteTarget] : null;
    await ensureSkillsLoaded();

    const popularSkills = ['Arms Master', 'Spell Master', 'Victory Cry', 'Debilitate', 'Megidolaon', 'Ali Dance', 'Drain Phys', 'Charge', 'Concentrate', 'Heat Riser', 'Enduring Soul', 'Insta-Heal']
        .filter(sk => Object.values(personaMap).some(p => p.skills?.[sk] !== undefined));

    let leftHtml = `
    <div class="skill-route-container">
        <div class="route-selector-grid">
            <!-- Target Persona Card -->
            <div>
                <div style="font-size:.75rem;font-weight:700;color:var(--text3);text-transform:uppercase;margin-bottom:4px">Target Persona</div>
                ${targetData ? `
                    <div class="forward-slot-card" style="border-color:${color};margin:0">
                        <div onclick="openSkillRouteTargetPicker()" style="flex:1;cursor:pointer">
                            <div style="font-weight:700;font-size:1.05rem;color:var(--text)">${skillRouteTarget}</div>
                            <div style="font-size:.82rem;color:${color}">${targetData.arcana||targetData.race||''} · Lv. ${targetData.level??targetData.lvl??'?'}</div>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px">
                            <button class="slot-action-btn" onclick="openSkillRouteTargetPicker()">Change</button>
                            <button class="slot-clear-btn" onclick="clearSkillRouteTarget()" title="Remove" aria-label="Remove ${escHtml(skillRouteTarget)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
                        </div>
                    </div>
                ` : `
                    <div class="forward-slot-card forward-slot-empty" onclick="openSkillRouteTargetPicker()" style="margin:0">
                        <div style="display:flex;align-items:center;gap:10px">
                            <div class="slot-num-badge">+</div>
                            <div>
                                <div style="font-weight:700;font-size:.92rem;color:${color}">+ Select Target Persona</div>
                                <div style="font-size:.78rem;color:var(--text3)">Persona to craft with desired skills</div>
                            </div>
                        </div>
                        <div class="slot-add-chip" style="background:${color}22;color:${color}">Select +</div>
                    </div>
                `}
            </div>

            <!-- Desired Skills Card (Supports Multiple Skills!) -->
            <div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                    <div style="font-size:.75rem;font-weight:700;color:var(--text3);text-transform:uppercase">
                        Desired Skills ${skills.length ? `(${skills.length})` : ''}
                    </div>
                    ${skills.length ? `<button class="inline-btn" style="font-size:.75rem;color:#EF5350" onclick="clearSkillRouteSkills()">Clear All</button>` : ''}
                </div>
                ${skills.length ? `
                    <div class="forward-slot-card" style="border-color:#FFD700;margin:0;flex-direction:column;align-items:stretch;gap:8px">
                        <div class="selected-skills-wrap">
                            ${skills.map(sk => `
                                <div class="skill-pill-chip">
                                    <span>${sk}</span>
                                    <button class="skill-pill-chip-del" onclick="removeSkillRouteSkill('${esc(sk)}')" title="Remove skill" aria-label="Remove ${escHtml(sk)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
                                </div>
                            `).join('')}
                        </div>
                        <div style="display:flex;justify-content:flex-end">
                            <button class="slot-action-btn" style="padding:4px 10px;font-size:.8rem;color:#FFD700" onclick="openSkillRouteSkillPicker()">+ Add Another Skill</button>
                        </div>
                    </div>
                ` : `
                    <div class="forward-slot-card forward-slot-empty" onclick="openSkillRouteSkillPicker()" style="margin:0">
                        <div style="display:flex;align-items:center;gap:10px">
                            <div class="slot-num-badge" style="color:#FFD700;border-color:#FFD700">+</div>
                            <div>
                                <div style="font-weight:700;font-size:.92rem;color:#FFD700">+ Select Desired Skill(s)</div>
                                <div style="font-size:.78rem;color:var(--text3)">Add one or more skills to inherit</div>
                            </div>
                        </div>
                        <div class="slot-add-chip" style="background:#FFD70022;color:#FFD700">Add +</div>
                    </div>
                `}
            </div>
        </div>

        ${renderSkillPlannerControls()}

        <!-- Quick Popular Skills Pill Row -->
        <div style="margin-top:14px">
            <div style="font-size:.82rem;font-weight:700;color:var(--text2);margin-bottom:6px">Quick-Add Skills:</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
                ${popularSkills.map(skName => `
                    <button class="slot-action-btn" style="padding:5px 10px;font-size:.8rem;${skills.includes(skName)?'border-color:#FFD700;color:#FFD700':''}" onclick="selectSkillFromPicker('${esc(skName)}')">
                        ${skills.includes(skName) ? '[Selected] ' : '+ '}${skName}
                    </button>
                `).join('')}
            </div>
        </div>

        ${!isDesk ? `
            <div id="skillRouteResults" style="margin-top:16px">
                ${renderSkillRouteResultsHtml(skillRouteTarget, skills, color)}
            </div>
        ` : ''}
    </div>`;

    if (isDesk) {
        const placeholder = document.getElementById('fusionDetailPlaceholder');
        const detailContent = document.getElementById('fusionDetailContent');
        if (placeholder) placeholder.style.display = 'none';
        if (detailContent) detailContent.style.display = 'flex';
        document.getElementById('fusionDetailTitle').textContent = skillRouteTarget ? `Skill Routes for ${skillRouteTarget}` : 'Skill Routes';
        document.getElementById('fusionRecipeContent').innerHTML = renderSkillRouteResultsHtml(skillRouteTarget, skills, color);
    }

    el.innerHTML = leftHtml;
    el.scrollTop = 0;
}

/* ── Shadow Negotiation & Shuffle Time Guide ──────────────────────────────── */
function openNegotiation() {
    navigate('negotiation');
}

async function ensureNegotiationLoaded() {
    if (!S.negoData) {
        try {
            const r = await fetch('./data/negotiation/negotiation_data.json');
            if (r.ok) {
                S.negoData = await r.json();
            }
        } catch(e) {
            console.error('Failed to load negotiation data', e);
        }
    }
    return S.negoData;
}

function onNegoQuery(val) {
    S.negoQuery = val;
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    debounceSearch(() => renderNegotiationLookupList(color));
}

function setNegoFilter(filter) {
    S.negoFilter = filter;
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    // Update active class on sort chips
    document.querySelectorAll('#screen-negotiation .sort-chip').forEach(btn => {
        const isMatch = btn.textContent.trim().toLowerCase().includes(filter.toLowerCase()) ||
            (filter === 'all' && btn.textContent.trim().includes('All'));
        btn.classList.toggle('active', isMatch);
        btn.style.color = isMatch ? color : '';
        btn.style.background = isMatch ? `${color}22` : '';
    });
    renderNegotiationLookupList(color);
}

async function buildNegotiationScreen() {
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    const isP5 = S.series === 'p5';
    const isP3 = S.series === 'p3';
    const isP4 = S.series === 'p4';

    await ensureNegotiationLoaded();

    const titleEl = document.getElementById('negotiationScreenTitle');
    const tabBar = document.getElementById('negotiationTabBar');

    if (titleEl) {
        titleEl.textContent = isP5 ? 'Shadow Negotiation Guide' : (isP3 ? 'Persona 3: Shuffle Time & Major Arcana' : 'Persona 4 Golden: Shuffle Time & Sweep Guide');
    }

    if (tabBar) {
        if (isP5) {
            tabBar.innerHTML = `
                <button class="fusion-tab-pill ${(!S.negoTab || S.negoTab==='matrix')?'active':''}" id="negoTabMatrix" onclick="setNegoTab('matrix')">Cheat Sheet</button>
                <button class="fusion-tab-pill ${S.negoTab==='lookup'?'active':''}" id="negoTabLookup" onclick="setNegoTab('lookup')">Shadow Lookup</button>
                <button class="fusion-tab-pill ${S.negoTab==='perks'?'active':''}" id="negoTabPerks" onclick="setNegoTab('perks')">Confidant Perks</button>
            `;
            if (!S.negoTab || S.negoTab.startsWith('p3_') || S.negoTab.startsWith('p4_')) S.negoTab = 'matrix';
        } else if (isP3) {
            tabBar.innerHTML = `
                <button class="fusion-tab-pill ${(!S.negoTab || S.negoTab==='p3_major')?'active':''}" id="negoTabP3Major" onclick="setNegoTab('p3_major')">Major Arcana</button>
                <button class="fusion-tab-pill ${S.negoTab==='p3_minor'?'active':''}" id="negoTabP3Minor" onclick="setNegoTab('p3_minor')">Minor Arcana / Suits</button>
                <button class="fusion-tab-pill ${S.negoTab==='p3_ranks'?'active':''}" id="negoTabP3Ranks" onclick="setNegoTab('p3_ranks')">Card Ranks & EXP</button>
                <button class="fusion-tab-pill ${S.negoTab==='p3_floors'?'active':''}" id="negoTabP3Floors" onclick="setNegoTab('p3_floors')">Floor Personas</button>
                <button class="fusion-tab-pill ${S.negoTab==='p3_mech'?'active':''}" id="negoTabP3Mech" onclick="setNegoTab('p3_mech')">Mechanics & Tips</button>
            `;
            if (!S.negoTab || !S.negoTab.startsWith('p3_')) S.negoTab = 'p3_major';
        } else {
            tabBar.innerHTML = `
                <button class="fusion-tab-pill ${(!S.negoTab || S.negoTab==='p4_sweep')?'active':''}" id="negoTabP4Sweep" onclick="setNegoTab('p4_sweep')">Sweep Bonus Guide</button>
                <button class="fusion-tab-pill ${S.negoTab==='p4_arcana'?'active':''}" id="negoTabP4Arcana" onclick="setNegoTab('p4_arcana')">Arcana Cards</button>
                <button class="fusion-tab-pill ${S.negoTab==='p4_minor'?'active':''}" id="negoTabP4Minor" onclick="setNegoTab('p4_minor')">Minor Arcana</button>
                <button class="fusion-tab-pill ${S.negoTab==='p4_ranks'?'active':''}" id="negoTabP4Ranks" onclick="setNegoTab('p4_ranks')">Card Ranks & EXP</button>
                <button class="fusion-tab-pill ${S.negoTab==='p4_floors'?'active':''}" id="negoTabP4Floors" onclick="setNegoTab('p4_floors')">Dungeon Personas</button>
            `;
            if (!S.negoTab || !S.negoTab.startsWith('p4_')) S.negoTab = 'p4_sweep';
        }
    }

    const classic = CLASSIC_SHUFFLE[S.game];
    if (classic) {
        if (titleEl) titleEl.textContent = 'Shuffle Time';
        if (tabBar) tabBar.innerHTML = '';
        S.negoTab = null;
        const el = document.getElementById('negotiationContent');
        if (el) el.innerHTML = renderClassicShuffle(S.negoData?.[classic] || {});
        return;
    }

    renderNegotiationContent(color);
}

/* FES, Portable and the original P4 have the older card game, with its own notes. */
const CLASSIC_SHUFFLE = { p3fes: 'p3_classic', p3p: 'p3_classic', p4: 'p4_classic' };

function renderClassicShuffle(data) {
    const section = (title, rows) => rows.length ? `<div class="section-card"><div class="section-title">${title}</div>
        <div class="guide-two-col-grid" style="font-size:.85rem;color:var(--text2);line-height:1.5">${rows.map(([name, text]) => `
            <div class="row-card" style="flex-direction:column;align-items:flex-start;gap:4px;margin:0"><strong style="color:var(--text);font-size:.95rem">${escHtml(name)}</strong><div>${escHtml(text)}</div></div>`).join('')}</div></div>` : '';
    return `<div class="guide-wide-layout">
        ${section('How it works', (data.mechanics || []).map(m => [m.title, m.desc]))}
        ${section('Cards', [...(data.minor_arcana || []).map(c => [c.suit, c.effect]), ...(data.card_types || []).map(c => [c.card, c.effect])])}
    </div>`;
}

function setNegoTab(tab) {
    S.negoTab = tab;
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';

    // Update active tab buttons
    document.querySelectorAll('#negotiationTabBar .fusion-tab-pill').forEach(btn => {
        btn.classList.remove('active');
    });

    const activeMap = {
        matrix: 'negoTabMatrix',
        lookup: 'negoTabLookup',
        perks: 'negoTabPerks',
        p3_major: 'negoTabP3Major',
        p3_minor: 'negoTabP3Minor',
        p3_ranks: 'negoTabP3Ranks',
        p3_floors: 'negoTabP3Floors',
        p3_mech: 'negoTabP3Mech',
        p4_sweep: 'negoTabP4Sweep',
        p4_arcana: 'negoTabP4Arcana',
        p4_minor: 'negoTabP4Minor',
        p4_ranks: 'negoTabP4Ranks',
        p4_floors: 'negoTabP4Floors'
    };
    if (activeMap[tab]) {
        document.getElementById(activeMap[tab])?.classList.add('active');
    }

    renderNegotiationContent(color);
}

function renderNegotiationContent(color) {
    const el = document.getElementById('negotiationContent');
    if (!el) return;

    const gameData = S.series === 'p3' ? S.negoData?.p3 : S.negoData?.p4;

    if (S.negoTab === 'matrix') {
        el.innerHTML = renderNegotiationMatrix(color);
    } else if (S.negoTab === 'lookup') {
        el.innerHTML = renderNegotiationLookup(color);
        renderNegotiationLookupList(color);
    } else if (S.negoTab === 'perks') {
        el.innerHTML = renderP5NegotiationPerks(color);
    } else if (S.negoTab === 'p3_major') {
        el.innerHTML = renderP3MajorArcanaGuide(color);
    } else if (S.negoTab === 'p3_minor') {
        el.innerHTML = renderP3MinorArcanaGuide(color);
    } else if (S.negoTab === 'p3_ranks' || S.negoTab === 'p4_ranks') {
        renderMinorArcanaRanks(el, gameData, color);
    } else if (S.negoTab === 'p3_floors' || S.negoTab === 'p4_floors') {
        renderFloorPersonas(el, gameData, color);
    } else if (S.negoTab === 'p3_mech') {
        el.innerHTML = renderP3MechanicsGuide(color);
    } else if (S.negoTab === 'p4_sweep') {
        el.innerHTML = renderP4SweepGuide(color);
    } else if (S.negoTab === 'p4_arcana') {
        el.innerHTML = renderP4ArcanaGuide(color);
    } else if (S.negoTab === 'p4_minor') {
        el.innerHTML = renderP4MinorArcanaGuide(color);
    }
    el.scrollTop = 0;
}

/* ── P5 / P5R Negotiation Renderers ────────────────────────────────────────── */
function renderNegotiationMatrix(color) {
    return `
    <div class="guide-wide-layout">
        <!-- Quick Rules Card -->
        <div class="route-banner" style="border-color:${color}">
            <div class="route-banner-icon" style="color:${color};font-weight:800">[Guide]</div>
            <div>
                <div class="route-banner-title">How Shadow Negotiation Works (P5 / P5R)</div>
                <div class="route-banner-desc">
                    Knock down all enemies with weaknesses or critical hits to trigger a <strong>Hold Up</strong>.
                    Check the Shadow's personality in the top-left to choose responses they like.
                    You need <strong>2 successful responses</strong> (or 1 with Sun Confidant) to recruit the Persona!
                </div>
            </div>
        </div>

        <!-- 2x2 Matrix of Personalities -->
        <div class="nego-matrix-grid">
            ${Object.entries(S.negoData?.p5?.personality_matrix || {}).map(([name, m]) => `
            <div class="nego-card" style="border-color:${m.color}">
                <div class="nego-card-header"><span class="nego-personality-title" style="color:${m.color}">${escHtml(name)}</span></div>
                <div style="font-size:.82rem;color:var(--text2);line-height:1.4">${escHtml(m.description)}</div>
                <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">
                    <div class="nego-row-badge"><span>Best [Likes]:</span><span class="nego-badge-best">${escHtml(m.best_type)}</span></div>
                    <div class="nego-row-badge"><span>Neutral [OK]:</span><span class="nego-badge-ok">${escHtml(m.ok_type)}</span></div>
                    <div class="nego-row-badge"><span>Worst [Hates]:</span><span class="nego-badge-bad">${escHtml(m.bad_type)}</span></div>
                </div>
            </div>`).join('')}
        </div>
    </div>`;
}

function renderNegotiationLookup(color) {
    return `
    <div class="guide-wide-layout">
        <div class="search-wrap">
            <svg class="search-icon-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 14z"/></svg>
            <input id="negoSearchInput" class="search-input" type="text" placeholder="Search Shadow by name, Persona, or Arcana..." oninput="onNegoQuery(this.value)">
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${['all', 'Upbeat', 'Timid', 'Gloomy', 'Irritable'].map(p => `
                <button class="sort-chip ${((S.negoFilter||'all')===p)?'active':''}"
                        style="${((S.negoFilter||'all')===p)?`color:${color};background:${color}22`:''}"
                        onclick="setNegoFilter('${p}')">
                    ${p === 'all' ? 'All Personalities' : p}
                </button>
            `).join('')}
        </div>

        <div id="negoShadowList" class="guide-two-col-grid"></div>
    </div>`;
}

function renderNegotiationLookupList(color) {
    const listEl = document.getElementById('negoShadowList');
    if (!listEl) return;

    const data = negoShadows();
    const q = foldText(S.negoQuery || '');
    const filter = S.negoFilter || 'all';

    let items = data;
    if (filter !== 'all') {
        items = items.filter(s => s.personality === filter);
    }
    if (q) {
        items = items.filter(s =>
            textMatch(q, s.name, s.persona_name, s.arcana) || textMatch(q, s.persona_name)
        );
    }

    if (!items.length) {
        listEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1">No matching Shadows found</div>`;
        return;
    }

    const pColorMap = {
        'Upbeat': '#FFB74D',
        'Timid': '#81C784',
        'Gloomy': '#64B5F6',
        'Irritable': '#E57373'
    };

    const bestMap = {
        'Upbeat': 'Funny',
        'Timid': 'Kind',
        'Gloomy': 'Vague',
        'Irritable': 'Serious'
    };

    listEl.innerHTML = items.map(s => {
        const pColor = pColorMap[s.personality] || color;
        const bestResp = bestMap[s.personality] || 'Serious';
        return `
        <div class="row-card" style="border-color:${pColor};margin:0">
            <div class="level-badge" style="background:${color}22;color:${color}">${s.level}</div>
            <div class="row-main">
                <div class="row-name">${s.name} ${s.persona_name !== s.name ? `<span style="font-size:.85rem;color:var(--text3)">(${s.persona_name})</span>` : ''}</div>
                <div class="row-sub">${s.arcana} · ${s.area}</div>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px">
                <span class="route-step-badge" style="background:${pColor}22;color:${pColor}">${s.personality}</span>
                <span style="font-size:.75rem;color:#81C784;font-weight:700">Best: ${bestResp}</span>
            </div>
        </div>`;
    }).join('');
}

function renderP5NegotiationPerks(color) {
    const perks = S.negoData?.p5?.sun_confidant_perks || [];
    const mechanics = S.negoData?.p5?.mechanics || [];
    return `
    <div class="guide-wide-layout">
        <div class="route-banner" style="border-color:#FFD700">
            <div class="route-banner-icon" style="color:#FFD700;font-weight:800">[Sun]</div>
            <div>
                <div class="route-banner-title" style="color:#FFD700">Toranosuke Yoshida (Sun Confidant) Negotiation Perks</div>
                <div class="route-banner-desc">
                    Ranking up the Sun Confidant (The Politician at Shibuya Station Square on Sunday/Tuesday/Thursday/Saturday nights) drastically improves negotiations.
                </div>
            </div>
        </div>

        <div class="guide-two-col-grid">
            <div class="section-card">
                <div class="section-title">Sun Confidant Negotiation Abilities</div>
                <div style="display:flex;flex-direction:column;gap:10px">
                    ${perks.map(p => `
                        <div class="row-card" style="border-color:#FFD700;margin:0">
                            <div class="level-badge" style="background:#FFD70022;color:#FFD700">Rank ${p.rank}</div>
                            <div class="row-main">
                                <div class="row-name" style="color:#FFD700">${p.name}</div>
                                <div class="row-sub" style="color:var(--text)">${p.effect}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>

            <!-- Advanced Negotiation Mechanics -->
            <div class="section-card">
                <div class="section-title">Essential Negotiation Mechanics</div>
                <div style="display:flex;flex-direction:column;gap:12px;font-size:.85rem;color:var(--text2);line-height:1.5">
                    ${mechanics.map(m => `
                        <div>
                            <strong style="color:var(--text)">${m.title}:</strong>
                            <div style="margin-top:2px">${m.desc}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    </div>`;
}

/* ── Persona 3 / Persona 3 Reload Renderers ────────────────────────────────── */
function renderP3MajorArcanaGuide(color) {
    const cards = S.negoData?.p3?.major_arcana || [];
    return `
    <div class="guide-wide-layout">
        <div class="route-banner" style="border-color:${color}">
            <div class="route-banner-icon" style="color:${color};font-weight:800">[Deck]</div>
            <div>
                <div class="route-banner-title">Persona 3: Major Arcana Deck & Arcana Burst</div>
                <div class="route-banner-desc">
                    Major Arcana cards are special Tarot cards drawn during Shuffle Time.
                    Collecting Major Arcana cards permanently upgrades your entire Tartarus exploration run until you return to the entrance!
                </div>
            </div>
        </div>

        <div class="section-card">
            <div class="section-title">Major Arcana Deck</div>
            <div class="arcana-table-grid">
                ${cards.map(c => `
                    <div class="arcana-card">
                        <div class="arcana-card-num">${c.num}</div>
                        <div class="arcana-card-name">${c.name}</div>
                        <div class="arcana-card-effect">${c.effect}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    </div>`;
}

function renderP3MinorArcanaGuide(color) {
    const suits = S.negoData?.p3?.minor_arcana || [];
    return `
    <div class="guide-wide-layout">
        <div class="route-banner" style="border-color:${color}">
            <div class="route-banner-icon" style="color:${color};font-weight:800">[Suits]</div>
            <div>
                <div class="route-banner-title">Minor Arcana / Suit Cards</div>
                <div class="route-banner-desc">
                    Each card suit in Shuffle Time represents a distinct type of instant exploration bonus.
                </div>
            </div>
        </div>

        <div class="section-card">
            <div class="section-title">Card Suits & Rewards</div>
            <div class="guide-two-col-grid">
                ${suits.map(s => `
                    <div class="row-card" style="border-color:${color};margin:0">
                        <div class="row-main">
                            <div class="row-name" style="color:${color}">${s.suit}: ${s.title}</div>
                            <div class="row-sub" style="color:var(--text)">${s.desc}</div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    </div>`;
}

function renderP3MechanicsGuide(color) {
    const mechs = S.negoData?.p3?.mechanics || [];
    return `
    <div class="guide-wide-layout">
        <div class="section-card">
            <div class="section-title">Shuffle Time Exploration Strategy</div>
            <div class="guide-two-col-grid" style="font-size:.85rem;color:var(--text2);line-height:1.5">
                ${mechs.map(m => `
                    <div class="row-card" style="flex-direction:column;align-items:flex-start;gap:4px;margin:0">
                        <strong style="color:var(--text);font-size:.95rem">${m.title}</strong>
                        <div>${m.desc}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    </div>`;
}

/* ── Persona 4 / Persona 4 Golden Renderers ────────────────────────────────── */
function renderP4SweepGuide(color) {
    const sweep = S.negoData?.p4?.sweep_guide || [];
    return `
    <div class="guide-wide-layout">
        <div class="route-banner" style="border-color:#FFD700">
            <div class="route-banner-icon" style="color:#FFD700;font-weight:800">[Sweep]</div>
            <div>
                <div class="route-banner-title" style="color:#FFD700">Persona 4 Golden: All-Clear Sweep Bonus</div>
                <div class="route-banner-desc">
                    Drawing all cards displayed during a Shuffle Time triggers the legendary <strong>Sweep Bonus</strong>!
                </div>
            </div>
        </div>

        <div class="section-card">
            <div class="section-title">Sweep Bonus Rules & Rewards</div>
            <div class="guide-two-col-grid" style="font-size:.85rem;color:var(--text2);line-height:1.5">
                ${sweep.map(s => `
                    <div class="row-card" style="flex-direction:column;align-items:flex-start;gap:4px;margin:0">
                        <strong style="color:#FFD700;font-size:.95rem">${s.title}</strong>
                        <div style="white-space:pre-line">${s.desc}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    </div>`;
}

function renderP4ArcanaGuide(color) {
    const cards = S.negoData?.p4?.major_arcana || [];
    return `
    <div class="guide-wide-layout">
        <div class="section-card">
            <div class="section-title">Arcana Cards & Effects (P4G)</div>
            <div class="arcana-table-grid">
                ${cards.map(c => `
                    <div class="arcana-card">
                        <div class="arcana-card-name" style="color:#FFD700">${c.name}</div>
                        <div class="arcana-card-effect">${c.effect}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    </div>`;
}

function renderP4MinorArcanaGuide(color) {
    const suits = S.negoData?.p4?.minor_arcana || [];
    return `
    <div class="guide-wide-layout">
        <div class="section-card">
            <div class="section-title">Minor Arcana Suits (P4G)</div>
            <div class="guide-two-col-grid">
                ${suits.map(s => `
                    <div class="row-card" style="border-color:${color};margin:0">
                        <div class="row-main">
                            <div class="row-name" style="color:${color}">${s.suit}: ${s.title}</div>
                            <div class="row-sub" style="color:var(--text)">${s.desc}</div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    </div>`;
}

/* ── Items ─────────────────────────────────────────────────────────────────── */
async function buildItemsScreen() {
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    renderEpisodeSwitch('itemEpisodes', true);
    document.getElementById('itemSearch').value = S.itemQuery;
    document.getElementById('itemSearchClear').style.display = S.itemQuery ? 'block' : 'none';
    
    // Check if we need to load data
    const game = S.game, key = `items_${game}`;
    if (!S.rawData[key]) {
        showLoadingItem();
        try {
            const r = await fetch(ITEM_PATHS[S.game]);
            if (!r.ok) throw new Error(r.statusText);
            const raw = await r.json();
            S.rawData[key] = normalizeListData(raw, 'items');
        } catch(e) { if (S.game === game) showEmptyItem('Failed to load: '+e.message); return; }
    }
    if (S.game !== game) return; // another game was opened while this one loaded
    if (S.game === 'p3r' && isAigisMode() && !S.rawData.items_p3r_aigis) {
        try {
            const r = await fetch(AIGIS_ITEM_PATH);
            if (!r.ok) throw new Error(r.statusText);
            S.rawData.items_p3r_aigis = normalizeListData(await r.json(), 'items').map(it => ({ ...it, episodeAigis: true }));
        } catch (_) { S.rawData.items_p3r_aigis = []; }
        if (S.game !== game) return;
    }
    renderItems(S.rawData[key], color);
}

/* P3R items for the chosen story: Episode Aigis trades replace the main-story items of the same name */
const AIGIS_ITEM_PATH = './data/items/p3r_aigis_items.json';
function storyItems(gameId, items) {
    if (gameId !== 'p3r') return items;
    return Shops.forStory(items.concat(S.rawData.items_p3r_aigis || []), isAigisMode());
}

function renderItems(data, color) {
    data = storyItems(S.game, data);
    const q = foldText(S.itemQuery);
    const el = document.getElementById('itemContent');
    const searchBox = document.getElementById('itemSearch');
    if (searchBox) searchBox.placeholder = S.itemView === 'shops' && hasShopGuide() ? 'Search shop items...' : 'Search items...';
    if (S.itemView === 'shops' && hasShopGuide()) {
        el.innerHTML = itemViewToggleHtml(color) + renderShopGuideHtml(data, color);
        return;
    }
    let items = data.filter(it => textMatch(q, it.name, it.category, it.effect, it.description, it.location));
    items = ItemFilters.apply(items, itemFilter());

    if (!items.length) { el.innerHTML = itemViewToggleHtml(color) + `<div class="empty-state">No items found</div>`; return; }

    // Group by category
    const grouped = {};
    items.forEach(it => {
        const cat = it.category || 'Other';
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(it);
    });

    const countLine = (q || ItemFilters.active(itemFilter())) ? `<div class="result-count">${items.length} of ${data.length} shown</div>` : '';
    el.innerHTML = itemViewToggleHtml(color) + countLine + sortItemCategories(Object.keys(grouped)).map(cat => `
        <div class="arcana-header">
            <div class="arcana-bar" style="background:${color}"></div>
            <div class="arcana-label" style="color:${color}">${escHtml(cat)} <span class="header-count">(${grouped[cat].length})</span></div>
        </div>
        ${grouped[cat].map(it => `
            <div class="row-card" onclick="openItem('${esc(it.name)}', '${esc(it.category||'')}')">
                <div class="row-main">
                    <div class="row-name">${escHtml(it.name)}</div>
                    <div class="row-sub">${escHtml(it.effect || it.description || '')}</div>
                </div>
                ${priceHint(it) ? `<div class="row-right"><div class="row-hp" style="font-size:.75rem">${escHtml(priceHint(it))}</div></div>` : ''}
                <div class="row-chevron" style="color:${color}">${CHEVRON_SVG}</div>
            </div>`).join('')}
    `).join('');
}

/* Compact price hint for list rows — first segment of whatever price format the game uses */
function priceHint(it) {
    const p = (it.price || '').toString().trim();
    if (!p) return '';
    const first = p.split(/\||\s\/\s/)[0].trim();
    return first.length > 14 ? first.slice(0, 13) + '…' : first;
}

function openItem(name, category) {
    const list = storyItems(S.game, S.rawData[`items_${S.game}`] || []);
    // Skill cards and gear can share a name, so match the category when it is known
    const it = list.find(i => i.name === name && (!category || i.category === category))
        || list.find(i => i.name === name);
    if (!it) return;
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    
    document.getElementById('itemDetailPlaceholder').style.display = 'none';
    document.getElementById('itemDetailContentWrap').style.display = 'flex';
    document.getElementById('itemDetailTitle').textContent = it.name;
    openMobilePane('itemDetailPane');
    
    let html = `
        <div class="section-card">
            <div class="section-title" style="color:${color}">${escHtml(it.category || 'Item')}</div>
            ${it.effect ? `<div class="info-row"><div class="info-label">Effect</div><div class="info-val">${escHtml(it.effect)}</div></div>` : (!it.description ? `<div class="info-row"><div class="info-label">Effect</div><div class="info-val">No effect listed</div></div>` : '')}
            ${it.description && it.description !== it.effect ? `<div class="info-row"><div class="info-label">Description</div><div class="info-val">${escHtml(it.description)}</div></div>` : ''}
            ${it.attack ? `<div class="info-row"><div class="info-label">Attack</div><div class="info-val">${escHtml(it.attack)}</div></div>` : ''}
            ${it.accuracy ? `<div class="info-row"><div class="info-label">Accuracy</div><div class="info-val">${escHtml(it.accuracy)}${/^\d+$/.test(it.accuracy) ? '%' : ''}</div></div>` : ''}
            ${it.price ? `<div class="info-row"><div class="info-label">Price</div><div class="info-val">${escHtml(it.price)}</div></div>` : ''}
            ${it.sellPrice ? `<div class="info-row"><div class="info-label">Sell Price</div><div class="info-val">${escHtml(it.sellPrice)}</div></div>` : ''}
        </div>
    ` + skillCardHtml(it, color) + (itemLocationLines(it.location).length ? `
        <div class="section-card">
            <div class="section-title" style="color:${color}">How to get it</div>
            ${itemLocationLines(it.location).map(line => `<div class="info-row"><div class="info-val">${escHtml(line)}</div></div>`).join('')}
        </div>` : '') + materialUsesHtml(it.name, color);
    document.getElementById('itemDetailContent').innerHTML = html;
    A11y.paneOpened('itemDetailTitle');
}

function onItemSearch(val) { S.itemQuery=val; document.getElementById('itemSearchClear').style.display=val?'block':'none'; debounceSearch(()=>buildItemsScreen()); }
function clearItemSearch() { document.getElementById('itemSearch').value=''; onItemSearch(''); }
function showLoadingItem() { document.getElementById('itemContent').innerHTML=`<div class="loading-wrap"><div class="spinner"></div><div>Loading…</div></div>`; }
function showEmptyItem(msg) { document.getElementById('itemContent').innerHTML=`<div class="empty-state">${msg}</div>`; }

/* ── Skills ────────────────────────────────────────────────────────────────── */
async function buildSkillsScreen() {
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    document.getElementById('skillSearch').value = S.skillQuery;
    document.getElementById('skillSearchClear').style.display = S.skillQuery ? 'block' : 'none';
    
    const game = S.game, key = `skills_${game}`;
    if (!S.rawData[key]) {
        showLoadingSkill();
        try {
            const r = await fetch(SKILL_PATHS[S.game]);
            if (!r.ok) throw new Error(r.statusText);
            const raw = await r.json();
            S.rawData[key] = normalizeListData(raw, 'skills');
        } catch(e) { if (S.game === game) showEmptySkill('Failed to load: '+e.message); return; }
    }
    if (S.game !== game) return; // another game was opened while this one loaded
    renderSkills(S.rawData[key], color);
}

function renderSkills(data, color) {
    const q = foldText(S.skillQuery);
    const el = document.getElementById('skillContent');
    let items = data.filter(sk => textMatch(q, sk.name, sk.element || sk.type, sk.effect));
    
    if (!items.length) { el.innerHTML = `<div class="empty-state">No skills found</div>`; return; }

    const grouped = {};
    items.forEach(sk => {
        const cat = sk.element || sk.type || 'Other';
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(sk);
    });

    const countLine = q ? `<div class="result-count">${items.length} of ${data.length} shown</div>` : '';
    el.innerHTML = countLine + Object.keys(grouped).sort().map(cat => `
        <div class="arcana-header">
            <div class="arcana-bar" style="background:${color}"></div>
            <div class="arcana-label" style="color:${color}">${cat} <span class="header-count">(${grouped[cat].length})</span></div>
        </div>
        ${grouped[cat].map(sk => `
            <div class="row-card" onclick="openSkill('${esc(sk.name)}')">
                <div class="row-main">
                    <div class="row-name">${sk.name}</div>
                    <div class="row-sub">${sk.effect || ''}</div>
                </div>
                <div class="row-hint">${sk.cost || ''}</div>
            </div>`).join('')}
    `).join('');
}

function openSkill(name) {
    const key = `skills_${S.game}`;
    const sk = S.rawData[key].find(s => s.name === name);
    if (!sk) return;
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';

    document.getElementById('skillDetailPlaceholder').style.display = 'none';
    document.getElementById('skillDetailContentWrap').style.display = 'flex';
    document.getElementById('skillDetailTitle').textContent = sk.name;
    openMobilePane('skillDetailPane');

    let html = `
        <div class="section-card">
            <div class="section-title" style="color:${color}">${sk.element || sk.type || 'Skill'}</div>
            <div class="info-row"><div class="info-label">Effect</div><div class="info-val">${sk.effect || sk.description || 'No effect listed'}</div></div>
            ${sk.description && sk.description !== sk.effect ? `<div class="info-row"><div class="info-label">Description</div><div class="info-val">${sk.description}</div></div>` : ''}
            ${sk.target && sk.target !== '-' ? `<div class="info-row"><div class="info-label">Target</div><div class="info-val">${sk.target}</div></div>` : ''}
            ${sk.cost ? `<div class="info-row"><div class="info-label">Cost</div><div class="info-val">${sk.cost}</div></div>` : ''}
            ${sk.power ? `<div class="info-row"><div class="info-label">Power</div><div class="info-val">${sk.power}</div></div>` : ''}
            ${sk.accuracy ? `<div class="info-row"><div class="info-label">Accuracy</div><div class="info-val">${sk.accuracy}%</div></div>` : ''}
            ${sk.rank ? `<div class="info-row"><div class="info-label">Rank</div><div class="info-val">Rank ${sk.rank}</div></div>` : ''}
            ${sk.note ? `<div class="info-row"><div class="info-label">Note</div><div class="info-val">${sk.note}</div></div>` : ''}
            <div style="margin-top:12px">
                <button class="slot-action-btn" style="width:100%;padding:10px 14px;font-size:.85rem;font-weight:700;color:${color}" onclick="setSkillRoutePreload(null, '${esc(sk.name)}')">
                    <span>Transfer to Persona (Find Fusion Route)</span>${CHEVRON_SM_SVG}
                </button>
            </div>
        </div>
    `;
    html += `<div class="section-card" id="skillLearnedBy"><div class="section-title">Learned by</div><div class="loading-wrap" style="padding:12px"><div class="spinner" style="width:22px;height:22px"></div></div></div>`;
    document.getElementById('skillDetailContent').innerHTML = html;
    A11y.paneOpened('skillDetailTitle');
    renderSkillLearnedBy(sk.name, color);
}

/* Cross-reference: which personas learn this skill, and at what level */
async function renderSkillLearnedBy(skillName, color) {
    const box = document.getElementById('skillLearnedBy');
    if (!box) return;
    const key = `personas_${S.game}`;
    if (!S.rawData[key]) {
        try {
            const r = await fetch(PERSONA_PATHS[S.game]);
            if (!r.ok) throw new Error(r.statusText);
            S.rawData[key] = await r.json();
        } catch(e) { box.style.display = 'none'; return; }
    }
    const data = S.rawData[key];
    const entries = Array.isArray(data) ? data.map(p=>[p.name,p]) : Object.entries(data);
    const learners = [];
    entries.forEach(([pname, p]) => {
        if (!p || !p.skills) return;
        const lvl = p.skills[skillName];
        if (lvl === undefined) return;
        learners.push({ name: pname, plevel: p.level ?? p.lvl ?? 0, at: lvl });
    });
    if (!learners.length) { box.style.display = 'none'; return; }
    learners.sort((a,b)=>a.plevel-b.plevel);
    const label = l => l.at < 1 ? 'Innate' : l.at >= 100 ? 'Special' : `Lv. ${Math.floor(l.at)}`;
    box.innerHTML = `<div class="section-title">Learned by <span class="header-count">(${learners.length})</span></div>` +
        learners.map(l => `
        <div class="skill-row" style="cursor:pointer" onclick="jumpToPersona('${esc(l.name)}')">
            <div class="skill-name">${l.name} <span style="color:var(--text3);font-size:.8em">Lv. ${l.plevel}</span></div>
            <div class="skill-level" style="color:${l.at<1?color:'var(--text2)'}">${label(l)}</div>
        </div>`).join('');
}

function jumpToPersona(name) {
    S.listMode = 'personas';
    navigate('list');
    // open once the persona data is guaranteed loaded by the list build
    const tryOpen = (attempts) => {
        if (S.rawData[`personas_${S.game}`]) { openPersona(name); return; }
        if (attempts > 0) setTimeout(()=>tryOpen(attempts-1), 200);
    };
    tryOpen(15);
}

function onSkillSearch(val) { S.skillQuery=val; document.getElementById('skillSearchClear').style.display=val?'block':'none'; debounceSearch(()=>buildSkillsScreen()); }
function clearSkillSearch() { document.getElementById('skillSearch').value=''; onSkillSearch(''); }
function showLoadingSkill() { document.getElementById('skillContent').innerHTML=`<div class="loading-wrap"><div class="spinner"></div><div>Loading…</div></div>`; }
function showEmptySkill(msg) { document.getElementById('skillContent').innerHTML=`<div class="empty-state">${msg}</div>`; }

/* ── Requests ──────────────────────────────────────────────────────────────── */
async function buildRequestsScreen() {
    const series = SERIES.find(s=>s.id===S.series);
    const color  = series?.color||'#2196F3';
    document.getElementById('requestSearch').value = S.requestQuery;
    document.getElementById('requestSearchClear').style.display = S.requestQuery ? 'block' : 'none';
    
    if (S.game === 'p3r') {
        if (!S.p3rRequestMode || !S.settings.showEpisodeAigis) S.p3rRequestMode = 'main';
    }
    const reqPath = (S.game === 'p3r' && S.p3rRequestMode === 'aigis') 
        ? './data/requests/aigis_requests.json' 
        : REQUEST_PATHS[S.game];
    const game = S.game, mode = S.game === 'p3r' ? S.p3rRequestMode : 'all', key = `requests_${game}_${mode}`;
    const current = () => S.game === game && (game !== 'p3r' || S.p3rRequestMode === mode);
    if (!S.rawData[key]) {
        showLoadingRequest();
        try {
            const r = await fetch(reqPath);
            if (!r.ok) throw new Error(r.statusText);
            const raw = await r.json();
            const list = normalizeListData(raw, 'requests');
            S.rawData[key] = mode === 'aigis' ? markAigis(list) : requestsForGame(list, game);
        } catch(e) { if (current()) showEmptyRequest('Failed to load: '+e.message); return; }
    }
    if (!current()) return; // another game or story was opened while this one loaded
    renderRequests(S.rawData[key], color);
}

function setP3rRequestMode(mode) {
    S.p3rRequestMode = mode;
    buildRequestsScreen();
}

function renderRequests(data, color) {
    const q = foldText(S.requestQuery);
    const el = document.getElementById('requestContent');
    const doneCount = data.filter(req => S.completedRequests.has(requestKey(S.game, req))).length;
    const pct = data.length ? Math.round(doneCount / data.length * 100) : 0;
    const toggleHtml = S.game === 'p3r' && S.settings.showEpisodeAigis ? `
        <div class="sort-bar" style="margin-bottom:10px">
            <button class="sort-chip ${S.p3rRequestMode !== 'aigis' ? 'active' : ''}"
                    style="${S.p3rRequestMode !== 'aigis' ? `color:${color};border-color:${color}` : ''}"
                    onclick="setP3rRequestMode('main')">Elizabeth (101)</button>
            <button class="sort-chip ${S.p3rRequestMode === 'aigis' ? 'active' : ''}"
                    style="${S.p3rRequestMode === 'aigis' ? `color:${color};border-color:${color}` : ''}"
                    onclick="setP3rRequestMode('aigis')">Episode Aigis (59)</button>
        </div>` : '';
    const progressHtml = `
        <div class="req-progress-wrap">
            <div class="req-progress-top">
                <span>${doneCount} / ${data.length} completed</span>
                <button class="sort-chip ${S.hideCompletedReq?'active':''}" style="flex:0 0 auto;padding:4px 10px;font-size:.75rem;${S.hideCompletedReq?`color:${color};background:${color}22`:''}"
                        onclick="toggleHideCompleted()">Hide done</button>
            </div>
            <div class="req-progress-bar"><div class="req-progress-fill" style="width:${pct}%;background:${color}"></div></div>
        </div>`;
    // The name, the reward, and who or what it is about
    const searched = req => [req.name, req.reward, req.giver, req.quest_giver, req.target, req.target_name, req.target_enemy, req.remarks, req.location];
    let items = q ? data.filter(req => textMatch(q, req.name, ...searched(req).filter(v => typeof v === 'string'))) : data;
    if (S.hideCompletedReq) items = items.filter(req => !S.completedRequests.has(requestKey(S.game, req)));

    if (!items.length) { el.innerHTML = toggleHtml + progressHtml + `<div class="empty-state">${S.hideCompletedReq?'All matching requests are completed':'No requests found'}</div>`; return; }

    el.innerHTML = toggleHtml + progressHtml + items.map(req => {
        const id = requestKey(S.game, req);
        const isDone = S.completedRequests.has(id);
        return `
            <div class="row-card ${isDone?'completed':''}" onclick="openRequest('${esc(req.name)}')" style="${isDone?'background:var(--bg2)':''}">
                <div class="row-main">
                    <div class="row-name" style="${isDone?'text-decoration:line-through;color:var(--text3)':''}">${req.name}</div>
                    <div class="row-sub">${req.reward || '-'}</div>
                </div>
                ${isDone?`<div style="color:#4CAF50"><span class="sr-only">Completed</span><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/></svg></div>`:''}
            </div>`;
    }).join('');
}

function jumpToEnemy(name) {
    S.listMode = 'enemies';
    S.query = '';
    navigate('list');
    const tryOpen = attempts => {
        const data = S.rawData[`enemies_${S.game}`];
        if (data) {
            const e = data.find(it => it.name === name);
            if (!e) return;
            S.enemyTab = e.isBoss ? 'main_bosses' : e.isMiniBoss ? 'mini_bosses' : 'enemies';
            buildListScreen();
            openEnemy(name, e.area);
            return;
        }
        if (attempts > 0) setTimeout(() => tryOpen(attempts - 1), 200);
    };
    tryOpen(15);
}

function openRequest(name) {
    const key = `requests_${S.game}_${S.game === 'p3r' ? (S.p3rRequestMode || 'main') : 'all'}`;
    const req = (S.rawData[key] || S.rawData[`requests_${S.game}`] || []).find(r => r.name === name);
    if (!req) return;
    S.currentRequest = req;
    const series = SERIES.find(s=>s.id===S.series);
    const color = series?.color||'#2196F3';
    
    document.getElementById('requestDetailPlaceholder').style.display = 'none';
    document.getElementById('requestDetailContentWrap').style.display = 'flex';
    document.getElementById('requestDetailTitle').textContent = req.name;
    openMobilePane('requestDetailPane');
    
    const id = requestKey(S.game, req);
    const isDone = S.completedRequests.has(id);
    document.getElementById('requestCompleteBtn').style.color = isDone ? '#4CAF50' : '';
    
    const desc = req.details || req.remarks || req.description || req.notes || '';
    
    let html = `
        <div class="section-card">
            <div class="section-title" style="color:${color}">${req.available || 'Request'}</div>
            <div class="info-row"><div class="info-label">Reward</div><div class="info-val" style="font-weight:700">${req.reward || '-'}</div></div>
            ${req.category ? `<div class="info-row"><div class="info-label">Category</div><div class="info-val">${req.category}${req.subcategory ? ` (${req.subcategory})` : ''}</div></div>` : ''}
            ${req.deadline ? `<div class="info-row"><div class="info-label">Deadline</div><div class="info-val">${req.deadline}</div></div>` : ''}
            ${req.giver || req.quest_giver ? `<div class="info-row"><div class="info-label">Giver</div><div class="info-val">${req.giver || req.quest_giver}</div></div>` : ''}
            ${req.target ? `<div class="info-row"><div class="info-label">Target</div><div class="info-val">${req.target}</div></div>` : ''}
            ${(req.target_enemy || '').split('|').filter(Boolean).map(n => `<div class="info-row"><div class="info-label">Enemy data</div><button class="info-val info-link" onclick="jumpToEnemy('${esc(n)}')">${n}</button></div>`).join('')}
            ${req.demon_form ? `<div class="info-row"><div class="info-label">Demon Form</div><div class="info-val">${req.demon_form}</div></div>` : ''}
            ${req.location ? `<div class="info-row"><div class="info-label">Location</div><div class="info-val">${req.location}</div></div>` : ''}
            ${req.difficulty ? `<div class="info-row"><div class="info-label">Difficulty</div><div class="info-val">${req.difficulty}</div></div>` : ''}
            ${req.weakness ? `<div class="info-row"><div class="info-label">Weakness</div><div class="info-val" style="color:#81C784;font-weight:700">${req.weakness}</div></div>` : ''}
            ${req.confusable ? `<div class="info-row"><div class="info-label">Confusable (Money Farm)</div><div class="info-val" style="color:#FFD700;font-weight:700">${req.confusable}</div></div>` : ''}
            ${desc ? `<div class="desc-box" style="margin-top:12px;white-space:pre-line">${desc}</div>` : ''}
        </div>
    `;
    document.getElementById('requestDetailContent').innerHTML = html;
    A11y.paneOpened('requestDetailTitle');
}

function toggleRequestComplete() {
    if (!S.currentRequest) return;
    const req = S.currentRequest;
    const id = requestKey(S.game, req);
    if (S.completedRequests.has(id)) {
        S.completedRequests.delete(id);
    } else {
        S.completedRequests.add(id);
    }
    saveLocal('completed_requests', JSON.stringify([...S.completedRequests]));
    openRequest(req.name);
    buildRequestsScreen(); // refresh list
}

function toggleHideCompleted() { S.hideCompletedReq = !S.hideCompletedReq; buildRequestsScreen(); }
function onRequestSearch(val) { S.requestQuery=val; document.getElementById('requestSearchClear').style.display=val?'block':'none'; debounceSearch(()=>buildRequestsScreen()); }
function clearRequestSearch() { document.getElementById('requestSearch').value=''; onRequestSearch(''); }
function showLoadingRequest() { document.getElementById('requestContent').innerHTML=`<div class="loading-wrap"><div class="spinner"></div><div>Loading…</div></div>`; }
function showEmptyRequest(msg) { document.getElementById('requestContent').innerHTML=`<div class="empty-state">${msg}</div>`; }

/* ══════════════════════════════════════════════════════════════════════════════
   GUIDES & WALKTHROUGHS
   ══════════════════════════════════════════════════════════════════════════════ */
async function buildGuidesScreen() {
    const series = SERIES.find(s=>s.id===S.series);
    const game = series?.games.find(g=>g.id===S.game);
    const color = series?.color || '#2196F3';
    
    document.getElementById('guidesScreenTitle').textContent = `${game?.title || 'Game'} Guides`;
    
    // Update subtab pills
    ['boss','dungeon','quest','day','party'].forEach(tab => {
        const btn = document.getElementById('guideTab' + tab.charAt(0).toUpperCase() + tab.slice(1));
        if (btn) btn.classList.toggle('active', S.guideTab === tab);
    });

    const container = document.getElementById('guidesContent');
    container.innerHTML = `<div class="loading-wrap"><div class="spinner"></div><div>Loading guides…</div></div>`;

    if (S.guideTab === 'boss') {
        await renderBossGuides(container, color);
    } else if (S.guideTab === 'quest') {
        await renderQuestGuides(container, color);
    } else if (S.guideTab === 'day') {
        await renderDayGuides(container, color);
    } else if (S.guideTab === 'party') {
        await renderPartyGuide(container, color);
    } else if (S.guideTab === 'dungeon') {
        await renderDungeonGuides(container, color);
    }
}

/* ── Party members (mirrors Android PartyScreen) ───────────────────────────── */
async function loadTeammates() {
    if (!S.guidesData.party) {
        const r = await fetch('./data/guides/teammates.json');
        if (!r.ok) throw new Error(r.statusText);
        S.guidesData.party = await r.json();
    }
    return S.guidesData.party;
}

async function renderPartyGuide(container, color) {
    const gameId = S.game;
    try {
        await loadTeammates();
    } catch (e) {
        container.innerHTML = `<div class="empty-state">Failed to load the party guide: ${escHtml(e.message)}</div>`;
        return;
    }
    await ensureSkillsLoaded();
    if (S.game !== gameId || S.guideTab !== 'party') return;
    const guide = S.guidesData.party[gameId] || {};
    if (await renderPartyFight(container, color, guide)) return;
    const elements = {};
    (S.rawData[`skills_${gameId}`] || []).forEach(s => { if (s?.name && !elements[s.name]) elements[s.name] = s.element || ''; });
    const members = guide.members || [];
    const shown = members.filter(m => !hidesTeammate(gameId, m));
    const hidden = members.length - shown.length;
    const learn = s => {
        if (!s) return '';
        const lv = Number(s.level);
        if (s.how && s.how !== 'level') return lv >= 1 ? `Lv ${Math.floor(lv)} · ${s.how}` : s.how;
        return !(lv >= 1) ? 'Innate' : `Lv ${Math.floor(lv)}`;
    };
    const skillRow = (name, s, i) => `<li class="party-skill">${i ? `<span class="party-n">${i}</span>` : ''}<span class="party-skill-name">${escHtml(name)}${elements[name] ? ` <span class="boss-plan-lvl">${escHtml(elements[name])}</span>` : ''}</span><span class="party-learn">${escHtml(learn(s))}</span></li>`;
    const card = m => {
        const learnset = Object.fromEntries((m.skills || []).map(s => [s.name, s]));
        const keep = m.build?.keep || [];
        const line = [m.weak?.length ? `Weak: ${m.weak.join(', ')}` : '', m.resists?.length ? `Resists: ${m.resists.join(', ')}` : ''].filter(Boolean).join(' · ');
        return `<details class="section-card party-card">
            <summary><strong>${escHtml(m.name)}</strong>${m.role ? `<span class="party-role">${escHtml(m.role)}</span>` : ''}${line ? `<span class="party-role">${escHtml(line)}</span>` : ''}</summary>
            ${(m.personas || []).length ? `<div class="boss-section-label" style="color:${color}">Personas</div><ul class="party-list">${m.personas.map(p => `<li>${escHtml(p.name)}${p.how ? ` <span class="party-role">${escHtml(p.how)}</span>` : ''}</li>`).join('')}</ul>` : ''}
            ${keep.length ? `<div class="boss-section-label" style="color:${color}">Suggested ${keep.length} skills</div><ol class="party-list">${keep.map((k, i) => skillRow(k, learnset[k], i + 1)).join('')}</ol>` : ''}
            ${m.build?.why ? `<p class="party-note">${escHtml(m.build.why)}</p>` : ''}
            ${(m.build?.forget || []).length ? `<div class="boss-section-label" style="color:${color}">Forget when asked</div><p class="party-text">${escHtml(m.build.forget.join(', '))}</p>` : ''}
            ${(m.tips || []).length ? `<div class="boss-section-label" style="color:${color}">Tips</div><ul class="party-tips">${m.tips.map(t => `<li>${escHtml(t)}</li>`).join('')}</ul>` : ''}
            ${m.notes ? `<p class="party-note">${escHtml(m.notes)}</p>` : ''}
            ${(m.skills || []).length ? `<details class="party-all"><summary>All ${m.skills.length} skills it learns</summary><ul class="party-list">${m.skills.map(s => skillRow(s.name, s)).join('')}</ul></details>` : ''}
        </details>`;
    };
    const boosts = guide.boosts || [];
    container.innerHTML = `
        ${await partyFightPickerHtml(gameId, color)}
        ${boosts.length || guide.notes ? `<div class="section-card"><div class="section-title">Making the party stronger</div>
            ${boosts.map(b => `<div class="party-boost"><strong style="color:${color}">${escHtml(b.name)}</strong>${b.effect ? `<p class="party-text">${escHtml(b.effect)}</p>` : ''}${b.how ? `<p class="party-note">${escHtml(b.how)}</p>` : ''}</div>`).join('')}
            ${guide.notes ? `<p class="party-note">${escHtml(guide.notes)}</p>` : ''}</div>` : ''}
        ${shown.map(card).join('') || '<div class="empty-state">No party guide for this game yet.</div>'}
        ${hidden ? `<p class="party-note">${hidden} more join${hidden === 1 ? 's' : ''} later. No Spoilers Mode hides them until your saved day gets there.</p>` : ''}`;
}

function setGuideTab(tab) {
    S.guideTab = tab;
    buildGuidesScreen();
    syncHash();
}

/* ── Boss Prep Guides ──────────────────────────────────────────────────────── */
async function renderBossGuides(container, color) {
    if (!S.guidesData.boss) {
        try {
            const r = await fetch('./data/guides/boss_guides.json');
            if (!r.ok) throw new Error(r.statusText);
            S.guidesData.boss = await r.json();
        } catch (e) {
            if (S.guideTab !== 'boss') return;
            container.innerHTML = `<div class="empty-state">Failed to load boss guides: ${e.message}</div>`;
            return;
        }
    }

    if (S.guideTab !== 'boss') return; // another tab was opened while this one loaded
    const gameEntry = S.guidesData.boss.find(g => g.gameId === S.game);
    const bosses = gameEntry?.bosses || [];

    if (!bosses.length) {
        container.innerHTML = `<div class="empty-state">No boss preparation guides available for ${S.game}.</div>`;
        return;
    }

    const q = foldText(S.guideQuery || '');
    const filtered = bosses.filter(b => {
        return textMatch(q, b.name, b.location, b.strategy);
    });

    let html = `
        <div class="guide-wide-layout">
            <div class="search-wrap" style="margin-bottom:12px">
                <svg class="search-icon-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
                <input class="search-input" type="text" placeholder="Search boss name, tactics, location..." value="${escHtml(S.guideQuery || '')}" oninput="onGuideSearch(this.value)">
                ${S.guideQuery ? `<button class="search-clear" onclick="clearGuideSearch()" style="display:block">&#x2715;</button>` : ''}
            </div>

            <div class="boss-list-wrap">
                ${filtered.length ? filtered.map((b, idx) => {
                    if (hidesBossGuide(S.game, b.name) && !isRevealed(S.game, 'guide|' + b.name)) {
                        return `
                        <div class="boss-card" role="button" tabindex="0" style="cursor:pointer" onclick="revealBossGuide('${esc(b.name)}')">
                            <div class="boss-name" style="color:#E57373">Concealed Boss (Spoiler)</div>
                            <div class="boss-location">Tap to reveal this guide</div>
                        </div>`;
                    }
                    const weaknesses = Array.isArray(b.weaknesses) ? b.weaknesses.join(', ') : (b.weaknesses || 'None');
                    const resistances = b.resistances || (Array.isArray(b.resists) ? b.resists.join(', ') : '') || 'None';
                    const phases = b.phases || [];
                    const isWeakNone = weaknesses.toLowerCase().includes('none') || weaknesses === '-';
                    const isResNone = resistances.toLowerCase().includes('none') || resistances === '-';
                    
                    return `
                        <div class="boss-card">
                            <div class="boss-header">
                                <div class="boss-title-wrap">
                                    <div class="boss-name">${b.name}</div>
                                    <div class="boss-location">${b.location || b.dungeon || 'Story Encounter'}</div>
                                </div>
                                ${b.level ? `<div class="boss-lvl-badge" style="color:${color}">Lv. ${b.level}</div>` : ''}
                            </div>

                            <div class="boss-affinity-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:4px 0">
                                <div class="boss-section-block">
                                    <div class="boss-section-label" style="color:#81C784">Weaknesses</div>
                                    <div class="boss-section-val" style="font-weight:700;color:${isWeakNone ? 'var(--text3)' : '#81C784'}">${weaknesses}</div>
                                </div>
                                <div class="boss-section-block">
                                    <div class="boss-section-label" style="color:#FFB74D">Resistances</div>
                                    <div class="boss-section-val" style="font-weight:700;color:${isResNone ? 'var(--text3)' : '#FFB74D'}">${resistances}</div>
                                </div>
                            </div>

                            <button type="button" class="boss-plan-btn" id="bossPlanBtn-${idx}" aria-expanded="false" aria-controls="bossPlan-${idx}" style="border-color:${color};color:${color}" onclick="toggleBossPlan(${idx})">Plan my team</button>
                            <div class="boss-plan" id="bossPlan-${idx}" hidden></div>

                            ${b.party ? `
                                <div class="boss-section-block">
                                    <div class="boss-section-label" style="color:${color}">Recommended Party</div>
                                    <div class="boss-section-val">${b.party}</div>
                                </div>
                            ` : ''}

                            ${phases.length ? `
                                <div class="boss-phase-list">
                                    ${phases.map((ph, idx) => `
                                        <div class="boss-phase-item">
                                            <div class="boss-phase-name" style="color:${color}">${ph.phase_name || `Phase ${idx+1}`}</div>
                                            <div>${ph.strategy || ph.description || ''}</div>
                                        </div>
                                    `).join('')}
                                </div>
                            ` : ''}

                            <div class="boss-strategy-box">
                                <div class="boss-strategy-title">Fight Walkthrough & Strategy</div>
                                <div class="boss-strategy-text">${b.strategy || b.tactics || 'Buff party defense and exploit elemental weaknesses.'}</div>
                            </div>

                            ${b.buildPrep || b.prep ? `
                                <div class="boss-section-block" style="border-color:${color};margin-top:2px">
                                    <div class="boss-section-label" style="color:${color}">Build & Equipment Prep</div>
                                    ${renderBossPrep(b, color)}
                                </div>
                            ` : ''}
                        </div>
                    `;
                }).join('') : `<div class="empty-state">No matching bosses found</div>`}
            </div>
        </div>
    `;

    container.innerHTML = html;
    window._bossPlanList = filtered;
    filtered.forEach((b, idx) => { if (bossPlanOpen.has(bossPlanKey(b))) renderBossPlan(idx); });
}

/* Researched prep checklist, or the older one-line text when a boss has none. */
const BOSS_PREP_SECTIONS = [['bring', 'Bring'], ['equip', 'Equip'], ['skills', 'Skills to have'], ['personas', 'Personas worth having'], ['tips', 'Tips']];
function renderBossPrep(b, color) {
    const prep = b.prep || {};
    const sections = BOSS_PREP_SECTIONS
        .map(([key, title]) => [title, (prep[key] || []).filter(x => String(x).trim())])
        .filter(([, items]) => items.length);
    const level = prep.recommendedLevel
        ? `<div class="boss-prep-level">Aim for level ${prep.recommendedLevel}${b.level ? ` (boss is level ${b.level})` : ''}</div>` : '';
    if (!sections.length) return `${level}<div class="boss-section-val">${escHtml(b.buildPrep || '')}</div>`;
    return level + sections.map(([title, items]) => `
        <div class="boss-prep-title" style="color:${color}">${title}</div>
        <ul class="boss-prep-list">${items.map(i => `<li>${escHtml(i)}</li>`).join('')}</ul>`).join('');
}

/* ── Boss Team Planner ─────────────────────────────────────────────────────── */
/* Ranks Personas against a boss like the Android planner and the AI boss helper:
   hit its weakness, guard against what it casts, avoid elements it blocks. */
function bossPersonaAffinities(p, gameId) {
    const a = parsePersonaAffinities(p, gameId), out = {};
    const put = (list, label) => (list || []).forEach(e => { out[String(e).trim().toLowerCase()] = label; });
    put(a.weak, 'Wk'); put(a.resist, 'Rs'); put(a.null_, 'Nu'); put(a.repel, 'Rp'); put(a.absorb, 'Dr');
    return out;
}

function planBossTeam(gameId, fight, personaMap, skillEl, levelCap, limit = 3) {
    const { weaknesses, attacks: attackList, blocked } = fight;
    const attacks = new Set(attackList);
    const hasBlocked = Object.keys(blocked).length > 0;
    const cap = Math.min(99, Math.max(1, levelCap));

    const out = [];
    for (const [name, p] of Object.entries(personaMap)) {
        const level = fusionLevel(p);
        if (!level || level > cap) continue;
        const aff = bossPersonaAffinities(p, gameId);
        if ([...attacks].some(a => aff[a.toLowerCase()] === 'Wk')) continue;
        const learned = Object.entries(p.skills || {}).filter(([, at]) => Number(at) <= Math.max(cap, level)).map(([n]) => n);
        const vals = Object.values(aff);
        let score = vals.filter(v => BOSS_IMMUNE.has(v)).length * 4 - vals.filter(v => v === 'Wk').length * 3;
        const hits = [];
        for (const weak of weaknesses) {
            const sk = learned.find(n => (bossNormalizeElement(gameId, skillEl[n]) || '').toLowerCase() === weak.toLowerCase());
            if (sk) hits.push(`${sk} (${weak})`);
        }
        score += hits.length * 12;
        const guards = [...attacks].filter(atk => {
            const v = aff[atk.toLowerCase()];
            if (BOSS_IMMUNE.has(v)) { score += 8; return true; }
            if (v === 'Rs') { score += 4; return true; }
            return false;
        });
        if (hasBlocked) {
            let usable = 0, hard = 0, resisted = 0;
            for (const sk of learned) {
                const e = bossNormalizeElement(gameId, skillEl[sk]);
                if (!e) continue;
                const b = blocked[e];
                if (b === 'Rp' || b === 'Dr') { score -= 7; hard++; }
                else if (b === 'Nu') { score -= 5; hard++; }
                else if (b === 'Rs') { score -= 1; resisted++; }
                else usable++;
            }
            score += Math.min(usable, 3) * 5;
            if (!usable && hard) score -= 25; else if (!usable && resisted) score -= 15;
        }
        out.push({ name, level, owned: isPersonaOwned(gameId, name), score, hits, guards });
    }
    out.sort((a, b) => b.score - a.score || b.level - a.level);
    const toFuse = [];
    for (const c of out) {
        if (c.owned || toFuse.length >= limit) continue;
        // Only recipes the player can make now: every ingredient at or under their level
        const recipe = calcFusionRecipes(c.name).find(r => r.every(ing => fusionLevel(ing.data || {}) <= cap));
        if (!recipe) continue;
        toFuse.push({ ...c, recipe: recipe.map(r => r.name), cost: getRecipeTotalCost(recipe) });
    }
    return { weaknesses, attacks: [...attacks], cap, yours: out.filter(c => c.owned).slice(0, limit), toFuse };
}

function bossPlanRow(gameId, c, fuse) {
    return `
        <button class="boss-plan-row" type="button" onclick="jumpToPersona('${esc(c.name)}')">
            <span class="boss-plan-name">${escHtml(c.name)} <span class="boss-plan-lvl">Lv. ${c.level}</span></span>
            ${c.hits.length ? `<span class="boss-plan-detail">Hits: ${escHtml(c.hits.join(', '))}</span>` : ''}
            ${c.guards.length ? `<span class="boss-plan-detail">Guards: ${escHtml(c.guards.join(', '))}</span>` : ''}
            ${fuse ? `<span class="boss-plan-detail">Fuse: ${c.recipe.map(n => escHtml(n) + (isPersonaOwned(gameId, n) ? ' (owned)' : '')).join(' + ')} · about ¥${Math.round(c.cost).toLocaleString()}</span>` : ''}
        </button>`;
}

async function bossSkillElements(gameId) {
    const key = `bossSkillEl_${gameId}`;
    if (S.rawData[key]) return S.rawData[key];
    const map = {};
    try {
        const r = await fetch(SKILL_PATHS[gameId]);
        if (r.ok) {
            normalizeListData(await r.json(), 'skills').forEach(sk => { if (sk && sk.name) map[sk.name] = sk.element || sk.type || ''; });
        }
    } catch (_) {}
    return (S.rawData[key] = map);
}

function toggleBossPlan(idx) {
    const key = bossPlanKey((window._bossPlanList || [])[idx]);
    if (bossPlanOpen.has(key)) bossPlanOpen.delete(key); else bossPlanOpen.add(key);
    renderBossPlan(idx);
}

function setBossPlanLevel(idx, value) {
    setSkillPlannerLevel(value);
    renderBossPlan(idx);
}

function stepBossPlanLevel(idx, delta) {
    const input = document.getElementById(`bossPlanLevel-${idx}`);
    const n = Math.min(99, Math.max(1, (Number(input?.value) || 1) + delta));
    setBossPlanLevel(idx, n);
}

async function renderBossPlan(idx) {
    const box = document.getElementById(`bossPlan-${idx}`);
    const btn = document.getElementById(`bossPlanBtn-${idx}`);
    const gameId = S.game;
    const boss = (window._bossPlanList || [])[idx];
    const open = !!boss && bossPlanOpen.has(bossPlanKey(boss));
    if (btn) { btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'Hide team plan' : 'Plan my team'; }
    if (!box) return;
    if (!open) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    const color = SERIES.find(s => s.id === S.series)?.color || '#2196F3';
    if (!box.innerHTML) box.innerHTML = `<div class="loading-wrap"><div class="spinner"></div><div>Planning your team…</div></div>`;

    const ready = await ensureFusionData(null, e => { box.innerHTML = `<div class="empty-state">Failed to load: ${escHtml(e.message)}</div>`; });
    const [enemies, skillEl] = await Promise.all([ensureGameEnemiesLoaded(gameId), bossSkillElements(gameId)]);
    if (!ready || S.game !== gameId || !bossPlanOpen.has(bossPlanKey(boss))) return;

    const enemy = bossMatchEnemy(boss.name, normalizeListData(enemies || [], 'enemies'));
    const bossLevel = Number(boss.level || enemy?.level) || 0;
    const saved = skillPlannerLevel(gameId);
    const level = saved || bossLevel || 99;
    const plan = planBossTeam(gameId, bossFight(gameId, boss, enemy, skillEl), S.fusion.personaMap, skillEl, level);

    const check = !bossLevel || !saved ? ''
        : saved < bossLevel - 3 ? `<div class="boss-plan-note" style="color:#E57373">You're ${bossLevel - saved} levels under this boss. Grind or fuse stronger Personas first.</div>`
        : saved > bossLevel + 5 ? `<div class="boss-plan-note" style="color:#81C784">You're over-levelled for this fight.</div>`
        : `<div class="boss-plan-note">Your level is about right for this fight.</div>`;

    box.innerHTML = `
        ${episodeSwitchHtml()}
        <div class="boss-plan-level">
            <label for="bossPlanLevel-${idx}">Your level</label>
            <button type="button" class="boss-plan-step" aria-label="Lower level" onclick="stepBossPlanLevel(${idx}, -1)">−</button>
            <input id="bossPlanLevel-${idx}" name="bossPlanLevel" aria-label="Your level" type="number" inputmode="numeric" min="1" max="99" value="${level}" onchange="setBossPlanLevel(${idx}, this.value)">
            <button type="button" class="boss-plan-step" aria-label="Raise level" onclick="stepBossPlanLevel(${idx}, 1)">+</button>
        </div>
        ${check}
        <div class="boss-plan-line"><strong style="color:#81C784">Hit:</strong> ${plan.weaknesses.length ? escHtml(plan.weaknesses.join(', ')) : 'No known weakness. Use your strongest attacks.'}</div>
        ${plan.attacks.length ? `<div class="boss-plan-line"><strong style="color:#FFB74D">Guard against:</strong> ${escHtml(plan.attacks.join(', '))}</div>` : ''}
        <div class="boss-section-label" style="color:${color};margin-top:8px">Your Personas</div>
        ${plan.yours.length ? plan.yours.map(c => bossPlanRow(gameId, c, false)).join('') : `<div class="boss-plan-empty">None of your registered Personas fit yet. Mark Personas you own in the compendium.</div>`}
        <div class="boss-section-label" style="color:${color};margin-top:8px">Fuse next</div>
        ${plan.toFuse.length ? plan.toFuse.map(c => bossPlanRow(gameId, c, true)).join('') : `<div class="boss-plan-empty">Nothing better to fuse at this level.</div>`}
    `;
}

function onGuideSearch(val) {
    S.guideQuery = val;
    debounceSearch(() => buildGuidesScreen());
}

function clearGuideSearch() {
    S.guideQuery = '';
    buildGuidesScreen();
}

function setGuideBossFilter(filter) {
    S.guideBossFilter = filter;
    buildGuidesScreen();
}

/* ── Side-Quests & Velvet Requests ────────────────────────────────────────── */
async function renderQuestGuides(container, color) {
    if (!S.guidesData.quest) {
        try {
            const r = await fetch('./data/guides/quest_guides.json');
            if (!r.ok) throw new Error(r.statusText);
            S.guidesData.quest = await r.json();
        } catch (e) {
            if (S.guideTab !== 'quest') return;
            container.innerHTML = `<div class="empty-state">Failed to load quest guides: ${e.message}</div>`;
            return;
        }
    }

    if (S.guideTab !== 'quest') return; // another tab was opened while this one loaded
    // Filter relevant game entries
    let gameEntries = S.guidesData.quest.filter(g => g.gameId === S.game);
    
    // For P3P: handle Theodore vs Elizabeth toggle
    let isP3P = S.game === 'p3p';
    let p3pGiver = S.settings.p3pProtagonist === 'FEMC' ? 'Theodore' : 'Elizabeth';

    if (isP3P) {
        gameEntries = gameEntries.filter(g => g.giver.toLowerCase().includes(p3pGiver.toLowerCase()));
    }

    // Unique givers for filter chips (e.g. Margaret, The Fox, Inaba Residents)
    const availableGivers = [...new Set(gameEntries.map(g => g.giver))];
    if (!S.guideGiverFilter || (!availableGivers.includes(S.guideGiverFilter) && S.guideGiverFilter !== 'all')) {
        S.guideGiverFilter = 'all';
    }

    let activeEntries = gameEntries;
    if (S.guideGiverFilter !== 'all') {
        activeEntries = gameEntries.filter(g => g.giver === S.guideGiverFilter);
    }

    const allQuests = [];
    activeEntries.forEach(g => {
        (g.quests || []).forEach(q => {
            allQuests.push({ ...q, giverName: g.giver });
        });
    });

    if (!allQuests.length) {
        container.innerHTML = `<div class="empty-state">No side-quest guides available for ${S.game}.</div>`;
        return;
    }

    const doneCount = allQuests.filter(isQuestDone).length;
    const pct = Math.round((doneCount / allQuests.length) * 100);

    const query = foldText(S.guideQuery || '');
    let filtered = allQuests.filter(q => {
        return textMatch(query, q.name || q.title, q.requirement || q.target || q.description, q.reward, q.walkthrough);
    });

    let html = `
        <div class="guide-wide-layout">
            ${isP3P ? `
                <div class="sort-bar" style="margin-bottom:8px">
                    <button class="sort-chip ${S.settings.p3pProtagonist !== 'FEMC' ? 'active' : ''}"
                            style="${S.settings.p3pProtagonist !== 'FEMC' ? `color:${color};border-color:${color}` : ''}"
                            onclick="setP3PProtagonist('MALE')">
                        Male MC (Elizabeth)
                    </button>
                    <button class="sort-chip ${S.settings.p3pProtagonist === 'FEMC' ? 'active' : ''}"
                            style="${S.settings.p3pProtagonist === 'FEMC' ? `color:${color};border-color:${color}` : ''}"
                            onclick="setP3PProtagonist('FEMC')">
                        Female MC (Theodore)
                    </button>
                </div>
            ` : (availableGivers.length > 1 ? `
                <div class="sort-bar" style="margin-bottom:8px">
                    <button class="sort-chip ${S.guideGiverFilter === 'all' ? 'active' : ''}"
                            style="${S.guideGiverFilter === 'all' ? `color:${color};border-color:${color}` : ''}"
                            onclick="setGuideGiverFilter('all')">
                        All (${gameEntries.reduce((sum, g) => sum + (g.quests?.length || 0), 0)})
                    </button>
                    ${availableGivers.map(gv => {
                        const count = gameEntries.find(g => g.giver === gv)?.quests?.length || 0;
                        return `
                        <button class="sort-chip ${S.guideGiverFilter === gv ? 'active' : ''}"
                                style="${S.guideGiverFilter === gv ? `color:${color};border-color:${color}` : ''}"
                                onclick="setGuideGiverFilter('${esc(gv)}')">
                            ${gv} (${count})
                        </button>`;
                    }).join('')}
                </div>
            ` : '')}

            <div class="req-progress-wrap" style="margin-bottom:10px">
                <div class="req-progress-top">
                    <span>${doneCount} / ${allQuests.length} completed (${pct}%)</span>
                </div>
                <div class="req-progress-bar"><div class="req-progress-fill" style="width:${pct}%;background:${color}"></div></div>
            </div>

            <div class="search-wrap" style="margin-bottom:12px">
                <svg class="search-icon-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
                <input class="search-input" type="text" placeholder="Search quest, reward, target..." value="${escHtml(S.guideQuery || '')}" oninput="onGuideSearch(this.value)">
                ${S.guideQuery ? `<button class="search-clear" onclick="clearGuideSearch()" style="display:block">&#x2715;</button>` : ''}
            </div>

            <div class="quest-list-wrap">
                ${filtered.length ? filtered.map(q => {
                    const isDone = isQuestDone(q);
                    const qNum = q.id || q.number;
                    return `
                        <div class="quest-card ${isDone ? 'completed' : ''}">
                            <div class="quest-card-header">
                                <div class="quest-title-wrap">
                                    <input type="checkbox" class="quest-chk" aria-label="Done, ${escHtml(q.title || q.name)}" ${isDone ? 'checked' : ''} onchange="toggleQuestDone('${esc(q.giverName)}', '${esc(String(questId(q)))}')">
                                    <div>
                                        <div class="quest-name" style="${isDone ? 'text-decoration:line-through;color:var(--text3)' : ''}">
                                            ${qNum ? `<span style="color:${color};margin-right:4px">#${qNum}</span> ` : ''}${q.title || q.name}
                                        </div>
                                        <div style="font-size:.78rem;color:var(--text2)">${q.giverName || q.giver || 'Velvet Room'} ${q.deadline ? `• Deadline: ${q.deadline}` : ''}</div>
                                    </div>
                                </div>
                                ${q.available ? `<div class="boss-lvl-badge">${q.available}</div>` : ''}
                            </div>

                            ${q.requirement ? `
                                <div class="quest-req-box">
                                    <span style="font-size:.75rem;font-weight:700;color:var(--text2);text-transform:uppercase">Requirement</span>
                                    <span>${q.requirement}</span>
                                </div>
                            ` : ''}

                            ${q.reward ? `
                                <div class="quest-reward-box">
                                    <span style="font-weight:700;color:${color}">Reward</span>
                                    <span style="font-weight:700">${q.reward}</span>
                                </div>
                            ` : ''}

                            ${(q.walkthrough || q.guide || q.description) ? `
                                <div class="quest-guide-text" style="white-space:pre-line">${(q.walkthrough || q.guide || q.description).trim()}</div>
                            ` : ''}
                        </div>
                    `;
                }).join('') : `<div class="empty-state">No matching quests found</div>`}
            </div>
        </div>
    `;

    container.innerHTML = html;
}

function setGuideGiverFilter(giver) {
    S.guideGiverFilter = giver;
    buildGuidesScreen();
}

/* These quests are the request checklist told step by step, so a tick in one is a tick in the other. */
const CHECKLIST_GIVERS = new Set(['Elizabeth', 'Theodore', 'Inaba Residents', 'Mementos Targets']);

/* Other quest numbers repeat between givers (Margaret's 1, the Fox's 1), so a repeated number is ticked with its giver.
   Older ticks have the number alone. They still count for every giver that shares it, until one is changed. */
const questId = q => q.id || q.number || q.name || q.title;
function questKeys(giver, id) {
    const old = `${S.game}_quest_${id}`;
    const givers = [...new Set((S.guidesData.quest || []).filter(g => g.gameId === S.game && (g.quests || []).some(q => String(questId(q)) === String(id))).map(g => g.giver))];
    const keyFor = g => CHECKLIST_GIVERS.has(g) ? requestKey(S.game, { id }) : givers.length > 1 ? `${S.game}_quest_${g}:${id}` : old;
    return { key: keyFor(giver), old, own: `${S.game}_quest_${giver}:${id}`, others: givers.filter(g => g !== giver).map(keyFor) };
}
function isQuestDone(q) {
    const { key, old, own } = questKeys(q.giverName, questId(q));
    return [key, old, own].some(k => S.completedRequests.has(k));
}

function toggleQuestDone(giver, id) {
    const { key, old, own, others } = questKeys(giver, id), done = S.completedRequests;
    if (done.has(key) || done.has(old) || done.has(own)) {
        if (done.delete(old)) others.forEach(k => done.add(k));
        done.delete(key);
        done.delete(own);
    } else {
        done.add(key);
    }
    saveLocal('completed_requests', JSON.stringify([...S.completedRequests]));
    buildGuidesScreen();
}

function setP3PProtagonist(mc) {
    S.settings.p3pProtagonist = mc;
    saveLocal('settings', JSON.stringify(S.settings));
    document.getElementById('tog-male')?.classList.toggle('on', mc === 'MALE');
    document.getElementById('tog-femc')?.classList.toggle('on', mc === 'FEMC');
    S.slData = null; // force reload
    if (S.globalSearch) S.globalSearch.indexedKey = '';
    if (S.screen === 'guides') buildGuidesScreen();
}

/* ── Day-by-Day Calendar ──────────────────────────────────────────────────── */
/* renderDayGuides lives in planner.js */

/* ── P5 Negotiation Handlers ───────────────────────────────────────────────── */
function renderNegoCheatSheet(container, color) {
    const data = S.negoData?.p5?.personality_matrix || [];
    let html = `
        <div class="guide-wide-layout">
            <div class="section-title" style="color:${color};margin-bottom:8px">Shadow Personality Matrix</div>
            <div class="nego-matrix-grid">
                ${data.map(p => `
                    <div class="nego-card">
                        <div class="nego-card-header">
                            <div class="nego-personality-title" style="color:${color}">${p.personality}</div>
                        </div>
                        <div style="font-size:.85rem;color:var(--text2);margin-bottom:4px">${p.personality_summary || ''}</div>
                        <div class="nego-row-badge">
                            <span>Upbeat Response:</span>
                            <span class="${p.upbeat_ans==='Likes'||p.upbeat_ans==='Best'?'nego-badge-best':p.upbeat_ans==='Dislikes'?'nego-badge-bad':'nego-badge-ok'}">${p.upbeat_ans}</span>
                        </div>
                        <div class="nego-row-badge">
                            <span>Timid Response:</span>
                            <span class="${p.timid_ans==='Likes'||p.timid_ans==='Best'?'nego-badge-best':p.timid_ans==='Dislikes'?'nego-badge-bad':'nego-badge-ok'}">${p.timid_ans}</span>
                        </div>
                        <div class="nego-row-badge">
                            <span>Gloomy Response:</span>
                            <span class="${p.gloomy_ans==='Likes'||p.gloomy_ans==='Best'?'nego-badge-best':p.gloomy_ans==='Dislikes'?'nego-badge-bad':'nego-badge-ok'}">${p.gloomy_ans}</span>
                        </div>
                        <div class="nego-row-badge">
                            <span>Irritable Response:</span>
                            <span class="${p.irritable_ans==='Likes'||p.irritable_ans==='Best'?'nego-badge-best':p.irritable_ans==='Dislikes'?'nego-badge-bad':'nego-badge-ok'}">${p.irritable_ans}</span>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    container.innerHTML = html;
}

// The shadows you can talk to in the open game. The original Persona 5 has its own list:
// Royal renamed some shadows, added others and changed a few personalities.
function negoShadows() {
    const p5 = S.negoData?.p5;
    return (S.game === 'p5' ? p5?.shadows_p5 : p5?.shadows) || [];
}

function renderNegoLookup(container, color) {
    const shadows = negoShadows();
    const q = foldText(S.negoQuery || '');
    const filtered = shadows.filter(s => textMatch(q, s.name, s.personality));

    let html = `
        <div class="guide-wide-layout">
            <div class="search-wrap" style="margin-bottom:12px">
                <svg class="search-icon-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
                <input class="search-input" type="text" placeholder="Search shadow by name or personality..." value="${escHtml(S.negoQuery || '')}" oninput="onNegoSearch(this.value)">
                ${S.negoQuery ? `<button class="search-clear" onclick="clearNegoSearch()" style="display:block">&#x2715;</button>` : ''}
            </div>

            <div class="floor-personas-grid">
                ${filtered.length ? filtered.map(s => `
                    <div class="floor-persona-card" onclick="jumpToPersona('${esc(s.name)}')">
                        <div class="floor-persona-main">
                            <div class="floor-persona-name">${s.name}</div>
                            <div class="floor-persona-arcana">${s.personality} Personality</div>
                        </div>
                        ${s.level ? `<div class="floor-persona-badge" style="color:${color}">Lv. ${s.level}</div>` : ''}
                    </div>
                `).join('') : `<div class="empty-state">No matching shadows found</div>`}
            </div>
        </div>
    `;
    container.innerHTML = html;
}

function onNegoSearch(val) {
    S.negoQuery = val;
    debounceSearch(() => buildNegotiationScreen());
}

function clearNegoSearch() {
    S.negoQuery = '';
    buildNegotiationScreen();
}

function renderNegoPerks(container, color) {
    const perks = S.negoData?.p5?.sun_confidant_perks || [];
    let html = `
        <div class="guide-wide-layout">
            <div class="section-title" style="color:${color};margin-bottom:8px">Sun Confidant (Toranosuke Yoshida) Negotiation Perks</div>
            <div class="route-steps-flow">
                ${perks.map(p => `
                    <div class="route-step-card">
                        <div class="route-step-header">
                            <span class="route-step-badge" style="background:${color}22;color:${color}">Rank ${p.rank}</span>
                            <span class="route-step-title">${p.ability_name}</span>
                        </div>
                        <div class="route-step-action">${p.description}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    container.innerHTML = html;
}

/* ── P3 & P4 Shuffle Time / Arcana Handlers ─────────────────────────────────── */
function renderMinorArcanaRanks(container, gameData, color) {
    const ranks = gameData?.minor_arcana_details?.ranks || gameData?.minor_arcana_details || [];
    if (!ranks.length) {
        container.innerHTML = `<div class="empty-state">No rank details available.</div>`;
        return;
    }

    const currentRankNum = S.negoRank || 1;
    const currentDetail = ranks.find(r => r.rank === currentRankNum) || ranks[0];
    const getRankLabel = (rk) => {
        if (rk === 11) return 'Rank J';
        if (rk === 12) return 'Rank Q';
        if (rk === 13) return 'Rank K';
        return `Rank ${rk}`;
    };

    let html = `
        <div class="guide-wide-layout">
            <div class="section-title" style="color:${color};margin-bottom:4px">Select Card Rank (Ranks 1 to 10, J, Q, K)</div>
            <div class="rank-selector-bar">
                ${ranks.map(r => `
                    <button class="rank-pill-btn ${r.rank === currentRankNum ? 'active' : ''}"
                            style="${r.rank === currentRankNum ? `border-color:${color};color:${color}` : ''}"
                            onclick="setNegoRank(${r.rank})">
                        ${getRankLabel(r.rank)}
                    </button>
                `).join('')}
            </div>

            <div class="bonus-stat-grid">
                <div class="bonus-stat-card">
                    <div class="bonus-stat-label">Wands (EXP Bonus)</div>
                    <div class="bonus-stat-val" style="color:#81C784">${currentDetail.exp_bonus || '+20% EXP'}</div>
                </div>
                <div class="bonus-stat-card">
                    <div class="bonus-stat-label">Coins (Money Bonus)</div>
                    <div class="bonus-stat-val" style="color:#FFB74D">${currentDetail.money_bonus || '+20% Yen'}</div>
                </div>
                <div class="bonus-stat-card">
                    <div class="bonus-stat-label">Cups (Recovery)</div>
                    <div class="bonus-stat-val" style="color:#4FC3F7">${currentDetail.cup_recovery || currentDetail.recovery || '10% HP/SP'}</div>
                </div>
            </div>

            <div class="section-card" style="margin-top:8px">
                <div class="section-title" style="color:${color}">Swords (Skill Cards & Skills at ${getRankLabel(currentDetail.rank)})</div>
                <div class="sword-skills-grid" style="margin-top:10px">
                    ${(currentDetail.sword_skills || currentDetail.skills || []).map(sk => `
                        <div class="sword-skill-card">
                            <span class="sword-skill-name">${sk}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;

    container.innerHTML = html;
}

function setNegoRank(rank) {
    S.negoRank = rank;
    buildNegotiationScreen();
}

function renderFloorPersonas(container, gameData, color) {
    const blocks = gameData?.dungeon_personas || [];
    if (!blocks.length) {
        container.innerHTML = `<div class="empty-state">No floor persona directory available.</div>`;
        return;
    }

    const blockNames = blocks.map(b => b.block || b.dungeon || 'Block');
    if (!S.negoFloorBlock || !blockNames.includes(S.negoFloorBlock)) {
        S.negoFloorBlock = blockNames[0];
    }

    const currentBlock = blocks.find(b => (b.block || b.dungeon) === S.negoFloorBlock) || blocks[0];
    const personas = currentBlock?.personas || [];

    let html = `
        <div class="guide-wide-layout">
            <div class="sort-bar" style="margin-bottom:12px;overflow-x:auto">
                ${blockNames.map(b => `
                    <button class="sort-chip ${S.negoFloorBlock === b ? 'active' : ''}"
                            style="${S.negoFloorBlock === b ? `color:${color};border-color:${color}` : ''}"
                            onclick="setNegoFloorBlock('${esc(b)}')">
                        ${b}
                    </button>
                `).join('')}
            </div>

            <div class="floor-personas-grid">
                ${personas.map(p => `
                    <div class="floor-persona-card" onclick="jumpToPersona('${esc(p.name)}')">
                        <div class="floor-persona-main">
                            <div class="floor-persona-name">${p.name}</div>
                            <div class="floor-persona-arcana">${p.arcana || 'Persona'}${p.floor ? ` • Floors: ${p.floor}` : ''}${p.chance ? ` • Drop: ${p.chance}` : ''}</div>
                            ${p.note ? `<div style="font-size:0.75rem;color:#FFD700;margin-top:3px">${p.note}</div>` : ''}
                        </div>
                        <div class="floor-persona-badge" style="color:${color}">Lv. ${p.level}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;

    container.innerHTML = html;
}

function setNegoFloorBlock(block) {
    S.negoFloorBlock = block;
    buildNegotiationScreen();
}

function renderMajorArcana(container, gameData, color) {
    const cards = gameData?.major_arcana || [];
    if (!cards.length) {
        container.innerHTML = `<div class="empty-state">No Major Arcana data available.</div>`;
        return;
    }

    let html = `
        <div class="guide-wide-layout">
            <div class="section-title" style="color:${color};margin-bottom:8px">Major Arcana Tarot & Arcana Burst Effects</div>
            <div class="arcana-table-grid">
                ${cards.map(c => `
                    <div class="arcana-card">
                        <div class="arcana-card-num" style="color:${color}">${c.card_number || ''}</div>
                        <div class="arcana-card-name">${c.name}</div>
                        <div class="arcana-card-effect">${c.effect || ''}</div>
                        ${c.arcana_burst ? `<div style="font-size:.78rem;font-weight:700;color:${color};margin-top:4px">Arcana Burst: ${c.arcana_burst}</div>` : ''}
                    </div>
                `).join('')}
            </div>
        </div>
    `;

    container.innerHTML = html;
}

/* ══════════════════════════════════════════════════════════════════════════════
   VELVETHEX LIVE PC SYNC & 7-DAY CLASSROOM OUTLOOK
   ══════════════════════════════════════════════════════════════════════════════ */

function openVhModal() {
    const modal = document.getElementById('vhModal');
    if (!modal) return;
    const input = document.getElementById('vhServerUrl');
    if (input) input.value = S.settings.vhUrl || 'http://localhost:7770';
    updateVhModalUI();
    modal.style.display = 'flex';
    A11y.openDialog(modal, closeVhModal, document.getElementById('vhModalTitle'));
}

function closeVhModal() {
    const modal = document.getElementById('vhModal');
    if (!modal) return;
    modal.style.display = 'none';
    A11y.closeDialog(modal);
}

function updateVhModalUI() {
    const statusEl = document.getElementById('vhModalStatus');
    const btn = document.getElementById('vhToggleBtn');
    const badge = document.getElementById('topVhBadge');
    const badgeLbl = document.getElementById('topVhLabel');
    if (badge) badge.hidden = !S.velvetHex.connected && !S.settings.vhAutoSync;
    const settingsDesc = document.getElementById('settingsVhDesc');

    if (S.velvetHex.connected && S.velvetHex.data) {
        const cal = S.velvetHex.data.calendar || {};
        const hero = S.velvetHex.data.hero || {};
        const infoStr = `Connected (${hero.name || 'Hero'} · ${cal.formatted || 'Active'} · ${hero.money ? '¥' + hero.money.toLocaleString() : ''})`;
        if (statusEl) statusEl.innerHTML = `<span style="color:#4ade80">● ${infoStr}</span>`;
        if (btn) { btn.textContent = 'Disconnect'; btn.style.color = '#ef4444'; }
        if (badge) { badge.className = 'velvethex-status-badge connected'; }
        if (badgeLbl) badgeLbl.textContent = cal.formatted || 'Live PC';
        if (settingsDesc) settingsDesc.textContent = `Connected to ${S.settings.vhUrl}`;
    } else {
        if (statusEl) statusEl.innerHTML = `<span style="color:var(--text3)">● Disconnected</span>`;
        if (btn) { btn.textContent = 'Connect'; btn.style.color = 'var(--text)'; }
        if (badge) { badge.className = 'velvethex-status-badge disconnected'; }
        if (badgeLbl) badgeLbl.textContent = 'PC Sync';
        if (settingsDesc) settingsDesc.textContent = `Disconnected. Tap to pair.`;
    }
}

async function toggleVhSync() {
    if (S.velvetHex.connected) {
        stopVhSync();
    } else {
        const input = document.getElementById('vhServerUrl');
        if (input && input.value) {
            S.settings.vhUrl = input.value.trim().replace(/\/+$/, '');
        }
        await startVhSync();
    }
    updateVhModalUI();
}

async function startVhSync() {
    const url = S.settings.vhUrl || 'http://localhost:7770';
    try {
        const res = await fetch(`${url}/api/state`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        S.velvetHex.connected = true;
        S.velvetHex.data = data;
        S.settings.vhAutoSync = true;
        saveLocal('settings', JSON.stringify(S.settings));
        
        if (!S.velvetHex.timer) {
            S.velvetHex.timer = setInterval(pollVhState, 3000);
        }
        updateVhModalUI();
        if (S.screen === 'list' && S.listMode === 'classroom') {
            buildListScreen();
        }
    } catch(err) {
        S.velvetHex.connected = false;
        S.velvetHex.data = null;
        updateVhModalUI();
        const statusEl = document.getElementById('vhModalStatus');
        if (statusEl) statusEl.innerHTML = `<span style="color:#ef4444">Connection failed: ${err.message}. Is VelvetHex running on PC?</span>`;
    }
}

function stopVhSync() {
    S.velvetHex.connected = false;
    S.velvetHex.data = null;
    S.settings.vhAutoSync = false;
    saveLocal('settings', JSON.stringify(S.settings));
    if (S.velvetHex.timer) {
        clearInterval(S.velvetHex.timer);
        S.velvetHex.timer = null;
    }
    updateVhModalUI();
    if (S.screen === 'list' && S.listMode === 'classroom') {
        buildListScreen();
    }
}

async function pollVhState() {
    if (!S.velvetHex.connected) return;
    try {
        const res = await fetch(`${S.settings.vhUrl}/api/state`, { cache: 'no-store' });
        if (!res.ok) throw new Error('Unreachable');
        const data = await res.json();
        const oldDate = S.velvetHex.data?.calendar?.formatted;
        S.velvetHex.data = data;
        updateVhModalUI();
        if (oldDate !== data.calendar?.formatted && S.screen === 'list' && S.listMode === 'classroom') {
            buildListScreen();
        }
    } catch(e) {
        // Soft drop on single frame error without spamming
    }
}

/* ── 7-Day Classroom & Exam Weekly Outlook Renderer ────────────────────────── */
function renderWeeklyClassroomOutlook(allQuestions, color) {
    let curMonth = null;
    let curDay = null;

    if (S.velvetHex.connected && S.velvetHex.data?.calendar) {
        curMonth = S.velvetHex.data.calendar.month;
        curDay = S.velvetHex.data.calendar.day;
    } else {
        [curMonth, curDay] = (S.currentDays[S.game] || '5/10').split('/').map(Number);
    }

    if (!curMonth || !curDay) return '';

    const DAYS_IN_MONTH = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const targetDates = [];
    let cm = curMonth;
    let cd = curDay;

    for (let i = 0; i < 7; i++) {
        targetDates.push({
            month: cm,
            day: cd,
            key: `${cm}/${cd}`,
            dayOffset: i
        });
        cd++;
        if (cd > DAYS_IN_MONTH[cm]) {
            cd = 1;
            cm = (cm % 12) + 1;
        }
    }

    const questionMap = {};
    allQuestions.forEach(q => {
        if (!q.Date) return;
        if (!questionMap[q.Date]) questionMap[q.Date] = [];
        questionMap[q.Date].push(q);
    });

    const isLive = S.velvetHex.connected && S.velvetHex.data?.calendar;
    let daysHtml = '';
    let totalQuestionsFound = 0;

    targetDates.forEach(td => {
        const qList = questionMap[td.key] || [];
        const relLabel = td.dayOffset === 0 ? 'Today' : td.dayOffset === 1 ? 'Tomorrow' : `In ${td.dayOffset} days`;
        
        daysHtml += `<div class="weekly-day-row">
            <div class="weekly-day-head">
                <span class="weekly-day-date">${td.key}</span>
                <span class="weekly-day-rel">${relLabel}</span>
            </div>`;

        if (qList.length > 0) {
            totalQuestionsFound += qList.length;
            qList.forEach(qa => {
                const isExam = (qa.Kind || '').toLowerCase() === 'exam';
                daysHtml += `
                    <div style="display:flex;align-items:center;gap:6px;margin-top:2px">
                        ${isExam ? `<span class="exam-badge">EXAM</span>` : ''}
                        <div class="weekly-day-q">${qa.Question || 'Classroom question'}</div>
                    </div>
                    <div class="weekly-day-a">Answer: ${qa.Answer || 'not available'}</div>
                `;
            });
        } else {
            daysHtml += `<div class="weekly-day-free">No classroom question or exam on this date.</div>`;
        }

        daysHtml += `</div>`;
    });

    const startDateStr = targetDates[0].key;
    const endDateStr = targetDates[targetDates.length - 1].key;

    return `
    <div class="weekly-outlook-box">
        <div class="weekly-outlook-header">
            <div class="weekly-outlook-title" style="color:${color}">
                ${CALENDAR_SVG}
                <span>7-Day Classroom & Exam Outlook</span>
                ${isLive ? '<span class="velvethex-status-badge connected"><span class="velvethex-dot"></span>LIVE</span>' : '<span style="font-size:0.68rem;color:var(--text2);font-weight:400;text-transform:none">' + (S.currentDays[S.game] ? '(from your day)' : '(example: set your day in Today)') + '</span>'}
            </div>
            <div class="weekly-outlook-meta">${startDateStr} – ${endDateStr} (${totalQuestionsFound} scheduled)</div>
        </div>
        <div class="weekly-days-list">
            ${daysHtml}
        </div>
    </div>`;
}



/* ══════════════════════════════════════════════════════════════════════════════
   GLOBAL SEARCH, SAVED HISTORY, SKILL INHERITANCE & OFFLINE WORKER
   ══════════════════════════════════════════════════════════════════════════════ */
const ALL_GAME_IDS = ['p3r', 'p3p', 'p3fes', 'p4g', 'p4', 'p5r', 'p5'];
const GAME_META = {
    p3fes: { seriesId:'p3', short:'P3 FES', title:'Persona 3 FES', color:'#1A6FCC' },
    p3p:   { seriesId:'p3', short:'P3P',    title:'Persona 3 Portable', color:'#1A6FCC' },
    p3r:   { seriesId:'p3', short:'P3R',    title:'Persona 3 Reload', color:'#1A6FCC' },
    p4:    { seriesId:'p4', short:'P4',     title:'Persona 4', color:'#F5A800' },
    p4g:   { seriesId:'p4', short:'P4G',    title:'Persona 4 Golden', color:'#F5A800' },
    p5:    { seriesId:'p5', short:'P5',     title:'Persona 5', color:'#CC1A1A' },
    p5r:   { seriesId:'p5', short:'P5R',    title:'Persona 5 Royal', color:'#CC1A1A' }
};

function escHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function inferSeriesForGame(gameId) {
    return GAME_META[gameId]?.seriesId || 'p5';
}

function getGameMeta(gameId) {
    return GAME_META[gameId] || { seriesId:'p5', short:String(gameId||'').toUpperCase(), title:gameId, color:'#C9A45C' };
}

/* ── Skill inheritance ────────────────────────────────────────────────────── */
function renderInheritanceSection(gameId, inheritsType) {
    if (!inheritsType) return '';
    const { label, rule } = inheritanceText(gameId, inheritsType);
    return `
    <div class="section-card">
        <div class="section-title">Skill Inheritance</div>
        <div class="inheritance-header">
            <span style="font-size:.88rem;font-weight:600;color:var(--text)">Inheritance Affinity</span>
            <span class="inheritance-badge">${escHtml(label)}</span>
        </div>
        ${rule ? `<div class="inheritance-rule">${escHtml(rule)}</div>` : ''}
    </div>`;
}

/* ── Recent Viewing History ───────────────────────────────────────────────── */
function saveRecents() {
    saveLocal('recent_items', JSON.stringify(S.recents));
}

function recordRecent(kind, seriesId, gameId, name) {
    if (!gameId || !name) return;
    if (!S.recents) S.recents = { personas:[], enemies:[] };
    const bucket = kind === 'enemy' ? 'enemies' : 'personas';
    const list = S.recents[bucket].filter(it => !(it.gameId === gameId && it.name === name));
    list.unshift({
        seriesId: seriesId || inferSeriesForGame(gameId),
        gameId,
        name,
        timestamp: Date.now()
    });
    if (list.length > 50) list.length = 50;
    S.recents[bucket] = list;
    saveRecents();
}

function clearRecentHistory() {
    S.recents = { personas:[], enemies:[] };
    saveRecents();
    buildSavedScreen();
}

/* ── Cross-Game Saved Favorites & Recent Screen ───────────────────────────── */
function setSavedTab(tab) {
    S.savedTab = tab === 'recent' ? 'recent' : 'favorites';
    buildSavedScreen();
    syncHash();
}

function setSavedTypeFilter(type) {
    S.savedTypeFilter = type;
    buildSavedScreen();
}

async function buildSavedScreen() {
    const isRecent = S.savedTab === 'recent';
    document.getElementById('savedScreenTitle').textContent = isRecent ? 'Recent History' : 'Favorites';
    document.getElementById('savedTabFavorites')?.classList.toggle('active', !isRecent);
    document.getElementById('savedTabRecent')?.classList.toggle('active', isRecent);
    const clearBtn = document.getElementById('clearRecentBtn');
    if (clearBtn) {
        const hasRecents = (S.recents?.personas?.length || 0) + (S.recents?.enemies?.length || 0) > 0;
        clearBtn.style.display = (isRecent && hasRecents) ? 'inline-block' : 'none';
    }

    const filterBar = document.getElementById('savedTypeFilterBar');
    if (filterBar) {
        filterBar.innerHTML = [
            { id:'all', label:'All' },
            { id:'personas', label:'Personas' },
            { id:'enemies', label:'Enemies' }
        ].map(f => `<button class="sort-chip ${S.savedTypeFilter === f.id ? 'active' : ''}" onclick="setSavedTypeFilter('${f.id}')">${f.label}</button>`).join('');
    }

    const el = document.getElementById('savedContent');
    if (!el) return;

    if (!isRecent) {
        await typeOldFavorites();
        if (S.screen !== 'saved' || S.savedTab === 'recent') return;
        const favKeys = Array.from(S.favorites || []);
        if (!favKeys.length) {
            window._savedRenderedEntries = [];
            el.innerHTML = `<div class="empty-state">No favorites yet. Open any Persona or Enemy and tap the heart icon to bookmark it here.</div>`;
            return;
        }
        el.innerHTML = `<div class="loading-wrap"><div class="spinner"></div><div>Loading favorites...</div></div>`;
        const gameIds = new Set();
        favKeys.forEach(k => {
            const p = splitWebFavoriteKey(k);
            if (p) gameIds.add(p.gameId);
        });
        await Promise.all(Array.from(gameIds).flatMap(gid => [ensureGamePersonasLoaded(gid), ensureGameEnemiesLoaded(gid)]));

        const resolved = [];
        favKeys.forEach(k => {
            const parsed = splitWebFavoriteKey(k);
            if (!parsed) return;
            const meta = getGameMeta(parsed.gameId);
            const pMap = S.rawData[`personas_${parsed.gameId}`];
            const eData = S.rawData[`enemies_${parsed.gameId}`];
            if (!parsed.enemy && pMap && Object.prototype.hasOwnProperty.call(pMap, parsed.name)) {
                const p = pMap[parsed.name];
                resolved.push({
                    kind: 'persona', favKey: k, gameId: parsed.gameId, seriesId: meta.seriesId,
                    shortGame: meta.short, color: meta.color, name: parsed.name,
                    sub: `${p.arcana || p.race || 'Persona'} · Lv. ${p.level ?? p.lvl ?? '?'}`,
                    imgUrl: getPersonaImageFilename(parsed.name)
                });
            } else {
                const eList = Array.isArray(eData) ? eData : Object.entries(eData || {}).map(([n, v]) => ({ name: n, ...v }));
                const enemy = eList.find(it => it.name === parsed.name);
                const enemyTab = enemy?.isBoss ? 'main_bosses' : (enemy?.isMiniBoss ? 'mini_bosses' : 'enemies');
                resolved.push({
                    kind: 'enemy', favKey: k, gameId: parsed.gameId, seriesId: meta.seriesId,
                    shortGame: meta.short, color: meta.color, name: parsed.name,
                    area: enemy?.area || '', enemyTab,
                    isBossOrMini: Boolean(enemy?.isBoss || enemy?.isMiniBoss),
                    sub: enemy ? `${enemy.arcana || 'Shadow'} · Lv. ${enemy.level ?? '?'}` : 'Shadow / Enemy',
                    imgUrl: getEnemyImageFilename(enemy?.persona_name || parsed.name, parsed.gameId)
                });
            }
        });

        const filtered = resolved.filter(it => {
            if (S.savedTypeFilter === 'personas' && it.kind !== 'persona') return false;
            if (S.savedTypeFilter === 'enemies' && it.kind !== 'enemy') return false;
            return true;
        }).sort((a, b) => a.name.localeCompare(b.name));

        renderSavedEntriesList(filtered, false, el);
        return;
    }

    await Promise.all([...new Set((S.recents?.enemies || []).map(it => it.gameId))].map(ensureGameEnemiesLoaded)); // For the pictures
    const recentPersonas = (S.recents?.personas || []).map(it => {
        const meta = getGameMeta(it.gameId);
        return {
            kind: 'persona', gameId: it.gameId, seriesId: it.seriesId || meta.seriesId,
            shortGame: meta.short, color: meta.color, name: it.name, timestamp: it.timestamp || 0,
            sub: `${meta.title} · Persona`, imgUrl: getPersonaImageFilename(it.name)
        };
    });
    const recentEnemies = (S.recents?.enemies || []).map(it => {
        const meta = getGameMeta(it.gameId);
        const known = Object.values(S.rawData[`enemies_${it.gameId}`] || {}).find(e => e.name === it.name);
        return {
            kind: 'enemy', gameId: it.gameId, seriesId: it.seriesId || meta.seriesId,
            shortGame: meta.short, color: meta.color, name: it.name, timestamp: it.timestamp || 0,
            isBossOrMini: true,
            sub: `${meta.title} · Enemy`, imgUrl: getEnemyImageFilename(known?.persona_name || it.name, it.gameId)
        };
    });

    const combined = [...recentPersonas, ...recentEnemies]
        .filter(it => {
            if (S.savedTypeFilter === 'personas' && it.kind !== 'persona') return false;
            if (S.savedTypeFilter === 'enemies' && it.kind !== 'enemy') return false;
            return true;
        })
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    if (!combined.length) {
        window._savedRenderedEntries = [];
        el.innerHTML = `<div class="empty-state">No recent viewing history yet. Personas and enemies you inspect will appear here.</div>`;
        return;
    }
    renderSavedEntriesList(combined, true, el);
}

function renderSavedEntriesList(entries, isRecentMode, el) {
    window._savedRenderedEntries = entries;
    if (!entries.length) {
        el.innerHTML = `<div class="empty-state">No matching entries in this filter.</div>`;
        return;
    }
    el.innerHTML = entries.map((it, idx) => {
        const conceal = it.kind === 'enemy' && it.isBossOrMini && hidesBoss(it.gameId, it.name) && !isRevealed(it.gameId, 'boss|' + it.name);
        const titleText = conceal ? 'Concealed Boss (Spoiler)' : it.name;
        const subText = conceal ? 'Late-game boss hidden by No Spoilers Mode' : it.sub;
        const removeBtn = !isRecentMode && it.favKey ? `
            <button class="saved-remove-btn" onclick="toggleSavedFavorite(event, ${idx})" title="Remove favorite" aria-label="Remove favorite, ${escHtml(titleText)}">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="#E57373"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
            </button>` : '';
        return `
        <div class="row-card" onclick="openSavedEntry(${idx})">
            <div class="persona-avatar-box">
                ${conceal ? `<div class="persona-avatar-fallback" style="display:flex;background:#2a1515;color:#E57373"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2z"/></svg></div>` :
                `<img src="${escHtml(it.imgUrl)}" class="persona-avatar-img" alt="" loading="lazy" onload="this.classList.add('loaded')" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'">
                <div class="persona-avatar-fallback" style="display:none;background:${it.color}22;color:${it.color}">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/></svg>
                </div>`}
            </div>
            <div class="row-main">
                <div class="row-name-line">
                    <span class="row-name">${escHtml(titleText)}</span>
                    <span class="saved-game-tag" style="color:${it.color};border-color:${it.color}44">${escHtml(it.shortGame)}</span>
                </div>
                <div class="row-sub">${escHtml(subText)}</div>
            </div>
            ${removeBtn}
            <div class="row-chevron" style="color:${it.color}">${CHEVRON_SVG}</div>
        </div>`;
    }).join('');
}

function toggleSavedFavorite(evt, idx) {
    evt.stopPropagation();
    const it = window._savedRenderedEntries?.[idx];
    if (!it || !it.favKey) return;
    S.favorites.delete(it.favKey);
    saveLocal('favs', JSON.stringify(Array.from(S.favorites)));
    buildSavedScreen();
}

async function ensureGameEnemiesLoaded(gameId) {
    const key = `enemies_${gameId}`;
    if (S.rawData[key]) return S.rawData[key];
    const path = ENEMY_PATHS[gameId];
    if (!path) return null;
    try {
        const res = await fetch(path);
        if (!res.ok) return null;
        S.rawData[key] = await res.json();
        return S.rawData[key];
    } catch (_) {
        return null;
    }
}

async function openSavedEntry(idx) {
    const it = window._savedRenderedEntries?.[idx];
    if (!it) return;
    if (it.kind === 'enemy' && it.isBossOrMini && hidesBoss(it.gameId, it.name)) {
        markRevealed(it.gameId, 'boss|' + it.name);
    }
    switchGame(it.gameId);
    S.query = '';
    S.favOnly = false;
    S.aigisOnly = false;
    S.arcanaFilter = '';
    if (it.kind === 'persona') {
        await ensureGamePersonasLoaded(it.gameId);
        S.listMode = 'personas';
        navigate('list');
        openPersona(it.name);
    } else {
        const eData = await ensureGameEnemiesLoaded(it.gameId);
        const eList = Array.isArray(eData) ? eData : Object.entries(eData || {}).map(([n, v]) => ({ name: n, ...v }));
        const found = eList.find(e => e.name === it.name);
        S.enemyTab = found?.isBoss ? 'main_bosses' : (found?.isMiniBoss ? 'mini_bosses' : (it.enemyTab || 'enemies'));
        S.listMode = 'enemies';
        navigate('list');
        openEnemy(it.name, it.area || found?.area || '');
    }
}

/* ── Unified Global Search ────────────────────────────────────────────────── */
const GLOBAL_SEARCH_GAMES = [
    { id:'all', label:'All Games' },
    { id:'p3r', label:'P3R' },
    { id:'p3p', label:'P3P' },
    { id:'p3fes', label:'P3 FES' },
    { id:'p4g', label:'P4G' },
    { id:'p4', label:'P4' },
    { id:'p5r', label:'P5R' },
    { id:'p5', label:'P5' }
];
const GLOBAL_SEARCH_CATS = [
    { id:'all', label:'All Types' },
    { id:'persona', label:'Personas' },
    { id:'enemy', label:'Enemies' },
    { id:'skill', label:'Skills' },
    { id:'item', label:'Items' },
    { id:'request', label:'Requests' },
    { id:'sociallink', label:'Social Links' },
    { id:'classroom', label:'Classroom' }
];

function openGlobalSearch() {
    navigate('search');
    setTimeout(() => {
        const inp = document.getElementById('globalSearchInput');
        if (inp) { inp.focus(); inp.select(); }
    }, 30);
}

function closeGlobalSearch() {
    const dest = (S.prevScreen && S.prevScreen !== 'search') ? S.prevScreen : 'home';
    navigate(dest);
}

function renderGlobalSearchFilters() {
    const gameBar = document.getElementById('globalSearchGameBar');
    if (gameBar) {
        gameBar.innerHTML = GLOBAL_SEARCH_GAMES.map(g =>
            `<button class="sort-chip ${S.globalSearch.game === g.id ? 'active' : ''}" onclick="setGlobalSearchGame('${g.id}')">${g.label}</button>`
        ).join('');
    }
    const catBar = document.getElementById('globalSearchCatBar');
    if (catBar) {
        catBar.innerHTML = GLOBAL_SEARCH_CATS.map(c =>
            `<button class="sort-chip ${S.globalSearch.category === c.id ? 'active' : ''}" onclick="setGlobalSearchCat('${c.id}')">${c.label}</button>`
        ).join('');
    }
}

function buildGlobalSearchScreen() {
    const inp = document.getElementById('globalSearchInput');
    if (inp) inp.value = S.globalSearch.query || '';
    const clr = document.getElementById('globalSearchClear');
    if (clr) clr.style.display = S.globalSearch.query ? 'block' : 'none';
    renderGlobalSearchFilters();
    renderGlobalSearchResults();
    ensureGlobalSearchIndex();
}

function setGlobalSearchGame(g) {
    S.globalSearch.game = g;
    renderGlobalSearchFilters();
    renderGlobalSearchResults();
}

function setGlobalSearchCat(c) {
    S.globalSearch.category = c;
    renderGlobalSearchFilters();
    renderGlobalSearchResults();
}

function onGlobalSearch(val) {
    S.globalSearch.query = val;
    const clr = document.getElementById('globalSearchClear');
    if (clr) clr.style.display = val ? 'block' : 'none';
    debounceSearch(() => renderGlobalSearchResults());
}

function clearGlobalSearch() {
    const inp = document.getElementById('globalSearchInput');
    if (inp) { inp.value = ''; inp.focus(); }
    onGlobalSearch('');
}

async function fetchJsonCached(url) {
    if (!url) return null;
    if (S.globalSearch.urlCache[url] !== undefined) return S.globalSearch.urlCache[url];
    try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const json = await res.json();
        S.globalSearch.urlCache[url] = json;
        return json;
    } catch (_) {
        return null; // Offline: try again next time
    }
}

async function ensureGlobalSearchIndex() {
    const configKey = `${S.settings.showDlc}_${S.settings.showEpisodeAigis}_${S.settings.p3pProtagonist}`;
    if (S.globalSearch.indexedKey === configKey || S.globalSearch.indexing) return;

    S.globalSearch.indexing = true;
    const statusEl = document.getElementById('globalSearchStatus');
    if (statusEl) statusEl.textContent = 'Indexing compendium across all 7 games...';

    const urls = new Set();
    const p3pSlPath = S.settings.p3pProtagonist === 'FEMC'
        ? './data/social-links/p3p_femc_social_links.json'
        : './data/social-links/p3p_male_social_links.json';

    ALL_GAME_IDS.forEach(gid => {
        [PERSONA_PATHS[gid], ENEMY_PATHS[gid], SKILL_PATHS[gid], ITEM_PATHS[gid], REQUEST_PATHS[gid], CLASSROOM_PATHS[gid]]
            .forEach(u => { if (u) urls.add(u); });
        urls.add(gid === 'p3p' ? p3pSlPath : SL_PATHS[gid]);
    });
    if (S.settings.showEpisodeAigis) urls.add('./data/requests/aigis_requests.json');

    const complete = (await Promise.all(Array.from(urls).map(u => fetchJsonCached(u)))).every(Boolean);

    const entries = [];
    for (const gid of ALL_GAME_IDS) {
        const meta = getGameMeta(gid);

        const pRaw = S.globalSearch.urlCache[PERSONA_PATHS[gid]];
        if (pRaw && typeof pRaw === 'object') {
            S.rawData[`personas_${gid}`] = S.rawData[`personas_${gid}`] || pRaw;
            Object.entries(pRaw).forEach(([name, p]) => {
                if (!S.settings.showDlc && isDlcPersona(gid, name, p)) return;
                if (!S.settings.showEpisodeAigis && p.episodeAigis) return;
                const arcana = p.arcana || p.race || 'Persona';
                const lv = p.level ?? p.lvl ?? '?';
                entries.push({
                    category:'persona', catLabel:'Persona', gameId:gid, shortGame:meta.short, color:meta.color,
                    title:name, subtitle:`${arcana} · Lv. ${lv}`,
                    searchBlob:`${name} ${arcana} ${p.trait || ''}`.toLowerCase()
                });
            });
        }

        const eRaw = S.globalSearch.urlCache[ENEMY_PATHS[gid]];
        if (eRaw) {
            S.rawData[`enemies_${gid}`] = S.rawData[`enemies_${gid}`] || eRaw;
            const eArr = Array.isArray(eRaw) ? eRaw : Object.entries(eRaw).map(([name, val]) => ({ name, ...val }));
            eArr.forEach(e => {
                if (!e || !e.name) return;
                if (gid === 'p3r' && !S.settings.showEpisodeAigis && e.episodeAigis) return;
                const enemyTab = e.isBoss ? 'main_bosses' : (e.isMiniBoss ? 'mini_bosses' : 'enemies');
                entries.push({
                    category:'enemy', catLabel: e.isBoss ? 'Boss' : (e.isMiniBoss ? 'Mini-Boss' : 'Enemy'),
                    gameId:gid, shortGame:meta.short, color:meta.color,
                    title:e.name, area:e.area || '', enemyTab,
                    isBossOrMini: Boolean(e.isBoss || e.isMiniBoss),
                    subtitle:`${e.arcana || 'Shadow'} · Lv. ${e.level ?? '?'}`,
                    searchBlob:`${e.name} ${e.arcana || ''} ${e.area || ''}`.toLowerCase()
                });
            });
        }

        const skRaw = S.globalSearch.urlCache[SKILL_PATHS[gid]];
        if (skRaw) {
            const skList = normalizeListData(skRaw, 'skills');
            S.rawData[`skills_${gid}`] = S.rawData[`skills_${gid}`] || skList;
            skList.forEach(sk => {
                if (!sk || !sk.name) return;
                entries.push({
                    category:'skill', catLabel:'Skill', gameId:gid, shortGame:meta.short, color:meta.color,
                    title:sk.name, subtitle:`${sk.element || sk.type || 'Skill'}${sk.cost ? ' · ' + sk.cost : ''}`,
                    searchBlob:`${sk.name} ${sk.element || ''} ${sk.effect || ''}`.toLowerCase()
                });
            });
        }

        const itRaw = S.globalSearch.urlCache[ITEM_PATHS[gid]];
        if (itRaw) {
            const itList = normalizeListData(itRaw, 'items');
            S.rawData[`items_${gid}`] = S.rawData[`items_${gid}`] || itList;
            itList.forEach(it => {
                if (!it || !it.name) return;
                entries.push({
                    category:'item', catLabel:'Item', gameId:gid, shortGame:meta.short, color:meta.color,
                    title:it.name, itemCategory:it.category, subtitle:it.category || it.effect || 'Item',
                    searchBlob:`${it.name} ${it.category || ''} ${it.effect || ''} ${it.description || ''}`.toLowerCase()
                });
            });
        }

        const reqRaw = S.globalSearch.urlCache[REQUEST_PATHS[gid]];
        if (reqRaw) {
            const reqList = requestsForGame(normalizeListData(reqRaw, 'requests'), gid);
            const mainKey = `requests_${gid}_${gid === 'p3r' ? 'main' : 'all'}`;
            S.rawData[mainKey] = S.rawData[mainKey] || reqList;
            reqList.forEach(req => {
                if (!req || !req.name) return;
                entries.push({
                    category:'request', catLabel:'Request', gameId:gid, shortGame:meta.short, color:meta.color,
                    title:req.name, p3rMode:'main', subtitle:req.reward || req.giver || 'Quest',
                    searchBlob:`${req.name} ${req.giver || ''} ${req.reward || ''}`.toLowerCase()
                });
            });
        }

        if (gid === 'p3r' && S.settings.showEpisodeAigis) {
            const aigisRaw = S.globalSearch.urlCache['./data/requests/aigis_requests.json'];
            if (aigisRaw) {
                const aigisList = normalizeListData(aigisRaw, 'requests');
                S.rawData['requests_p3r_aigis'] = S.rawData['requests_p3r_aigis'] || markAigis(aigisList);
                aigisList.forEach(req => {
                    if (!req || !req.name) return;
                    entries.push({
                        category:'request', catLabel:'Aigis Request', gameId:'p3r', shortGame:'P3R', color:meta.color,
                        title:req.name, p3rMode:'aigis', subtitle:req.reward || 'Episode Aigis',
                        searchBlob:`${req.name} ${req.giver || ''} ${req.reward || ''}`.toLowerCase()
                    });
                });
            }
        }

        const slUrl = gid === 'p3p' ? p3pSlPath : SL_PATHS[gid];
        const slRaw = S.globalSearch.urlCache[slUrl];
        if (slRaw && typeof slRaw === 'object') {
            Object.entries(slRaw).forEach(([arcana, data]) => {
                if (arcana.startsWith('EXTRA:')) return;
                if (data['P5R Exclusive'] && gid === 'p5') return;
                if (data['P4G Exclusive'] && gid === 'p4') return;
                const charName = getSlCharacterName(gid, arcana);
                entries.push({
                    category:'sociallink', catLabel:meta.seriesId === 'p5' ? 'Confidant' : 'Social Link',
                    gameId:gid, shortGame:meta.short, color:meta.color,
                    title: charName ? `${charName} (${arcana})` : arcana,
                    arcana,
                    subtitle:`${meta.title} · ${arcana} Arcana`,
                    searchBlob:`${arcana} ${charName || ''} ${data.name || ''}`.toLowerCase()
                });
            });
        }

        const clsRaw = S.globalSearch.urlCache[CLASSROOM_PATHS[gid]];
        if (clsRaw) {
            const clsList = flattenClassroom(clsRaw);
            clsList.forEach(qa => {
                entries.push({
                    category:'classroom', catLabel:'Classroom', gameId:gid, shortGame:meta.short, color:meta.color,
                    title:qa.Question || qa.Date || 'Classroom Question',
                    queryToken: qa.Question || qa.Date || '',
                    subtitle:`${qa.Date ? qa.Date + ' · ' : ''}Answer: ${qa.Answer || '-'}`,
                    searchBlob:`${qa.Date || ''} ${qa.Question || ''} ${qa.Answer || ''}`.toLowerCase()
                });
            });
        }
    }

    S.globalSearch.entries = entries;
    entries.forEach(e => { e.searchBlob = foldText(e.searchBlob); e.flat = flatText(e.title); });
    S.globalSearch.indexedKey = complete ? configKey : '';
    S.globalSearch.indexing = false;
    if (S.screen === 'search') renderGlobalSearchResults();
}

/* Accents and curly quotes should not matter; flatText also ignores spaces and hyphens ("jackfrost"). */
function foldText(text) {
    return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').toLowerCase();
}
function flatText(text) { return foldText(text).replace(/[^\p{L}\p{N}]+/gu, ''); }

/* One search rule for every list, the same as utils/SearchText.kt on Android: spaces, hyphens and apostrophes in the
   name don't matter ("jack o", "queens"), and several words match in any order, each at the start of a word. */
function textMatch(query, name, ...others) {
    const text = foldText(query).trim();
    if (!text) return true;
    const folded = foldText(name), rest = others.map(foldText);
    if (folded.includes(text) || rest.some(t => t.includes(text))) return true;
    const flat = flatText(text);
    if (flat.length > 2 && flatText(folded).includes(flat)) return true;
    const plain = t => t.replace(/'/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ');
    const words = plain(text).split(' ').filter(Boolean);
    if (words.length < 2) return false;
    const all = ' ' + plain([folded, ...rest].join('\n'));
    return words.every(w => all.includes(' ' + w));
}

function renderGlobalSearchResults() {
    const statusEl = document.getElementById('globalSearchStatus');
    const resultsEl = document.getElementById('globalSearchResults');
    if (!statusEl || !resultsEl) return;

    const q = foldText(S.globalSearch.query).trim();
    const flat = flatText(q);
    const several = /[^\p{L}\p{N}']/u.test(q);
    const totalIndexed = S.globalSearch.entries.length;
    if (!q) {
        window._searchRenderedResults = [];
        statusEl.textContent = S.globalSearch.indexing
            ? 'Indexing compendium across all 7 games...'
            : `${totalIndexed.toLocaleString()} entries indexed across 7 games.`;
        resultsEl.innerHTML = `<div class="empty-state">Type a Persona, Shadow, Skill, Item, Request, Confidant, or Classroom question to search across all games.</div>`;
        return;
    }

    const scored = [];
    for (const item of S.globalSearch.entries) {
        if (S.globalSearch.game !== 'all' && item.gameId !== S.globalSearch.game) continue;
        if (S.globalSearch.category !== 'all' && item.category !== S.globalSearch.category) continue;
        if (!item.searchBlob.includes(q) && !(flat.length > 2 && item.flat.includes(flat)) && !(several && textMatch(q, item.title, item.searchBlob))) continue;

        const titleLc = foldText(item.title);
        let score = 5;
        if (titleLc === q) score = 100;
        else if (flat && item.flat === flat) score = 90;
        else if (titleLc.startsWith(q)) score = 60;
        else if (titleLc.includes(' ' + q)) score = 35;
        else if (titleLc.includes(q)) score = 20;
        scored.push({ score, item });
    }

    scored.sort((a, b) => (b.score - a.score) || a.item.title.localeCompare(b.item.title));
    const capped = scored.slice(0, 80).map(s => s.item);
    window._searchRenderedResults = capped;

    statusEl.textContent = scored.length > capped.length
        ? `Showing top ${capped.length} of ${scored.length} matches`
        : `${scored.length} match${scored.length === 1 ? '' : 'es'} found`;

    if (!capped.length) {
        resultsEl.innerHTML = `<div class="empty-state">No matches found for "${escHtml(S.globalSearch.query.trim())}".</div>`;
        return;
    }

    resultsEl.innerHTML = capped.map((it, idx) => {
        const hidesSl = it.category === 'sociallink' && hidesLink(it.gameId, it.arcana) && !isRevealed(it.gameId, 'link|' + it.arcana);
        const conceal = hidesSl || (it.category === 'enemy' && it.isBossOrMini && hidesBoss(it.gameId, it.title) && !isRevealed(it.gameId, 'boss|' + it.title));
        const titleText = hidesSl ? `Concealed ${it.gameId.startsWith('p5') ? 'Confidant' : 'Social Link'} (Spoiler)` : conceal ? 'Concealed Boss (Spoiler)' : it.title;
        const subText = hidesSl ? 'Hidden by No Spoilers Mode' : conceal ? 'Late-game boss hidden by No Spoilers Mode' : it.subtitle;
        return `
        <div class="row-card" onclick="openGlobalSearchResult(${idx})">
            <div class="row-main">
                <div class="row-name-line">
                    <span class="row-name">${escHtml(titleText)}</span>
                    <span class="saved-game-tag" style="color:${it.color};border-color:${it.color}44">${escHtml(it.shortGame)}</span>
                    <span class="saved-game-tag">${escHtml(it.catLabel)}</span>
                </div>
                <div class="row-sub">${escHtml(subText)}</div>
            </div>
            <div class="row-chevron" style="color:${it.color}">${CHEVRON_SVG}</div>
        </div>`;
    }).join('');
}

async function openGlobalSearchResult(idx) {
    const it = window._searchRenderedResults?.[idx];
    if (!it) return;
    if (it.category === 'enemy' && it.isBossOrMini && hidesBoss(it.gameId, it.title)) {
        markRevealed(it.gameId, 'boss|' + it.title);
    } else if (it.category === 'sociallink' && hidesLink(it.gameId, it.arcana)) {
        markRevealed(it.gameId, 'link|' + it.arcana);
    }

    switchGame(it.gameId);
    S.favOnly = false;
    S.aigisOnly = false;
    S.arcanaFilter = '';

    if (it.category === 'persona') {
        await ensureGamePersonasLoaded(it.gameId);
        S.query = '';
        S.listMode = 'personas';
        navigate('list');
        openPersona(it.title);
    } else if (it.category === 'enemy') {
        await ensureGameEnemiesLoaded(it.gameId);
        S.query = '';
        S.enemyTab = it.enemyTab || 'enemies';
        S.listMode = 'enemies';
        navigate('list');
        openEnemy(it.title, it.area || '');
    } else if (it.category === 'skill') {
        if (!S.rawData[`skills_${it.gameId}`] && SKILL_PATHS[it.gameId]) {
            const raw = await fetchJsonCached(SKILL_PATHS[it.gameId]);
            if (raw) S.rawData[`skills_${it.gameId}`] = normalizeListData(raw, 'skills');
        }
        S.skillQuery = '';
        S.listMode = 'skills';
        navigate('skills');
        openSkill(it.title);
        if (!isTablet()) document.getElementById('skillDetailContentWrap')?.scrollIntoView({ behavior: A11y.motion() });
    } else if (it.category === 'item') {
        if (!S.rawData[`items_${it.gameId}`] && ITEM_PATHS[it.gameId]) {
            const raw = await fetchJsonCached(ITEM_PATHS[it.gameId]);
            if (raw) S.rawData[`items_${it.gameId}`] = normalizeListData(raw, 'items');
        }
        S.itemQuery = '';
        S.listMode = 'items';
        navigate('items');
        openItem(it.title, it.itemCategory);
        if (!isTablet()) document.getElementById('itemDetailContentWrap')?.scrollIntoView({ behavior: A11y.motion() });
    } else if (it.category === 'request') {
        if (it.gameId === 'p3r') S.p3rRequestMode = it.p3rMode || 'main';
        await getGameRequestsPool(it.gameId);
        S.requestQuery = '';
        S.listMode = 'requests';
        navigate('requests');
        openRequest(it.title);
        if (!isTablet()) document.getElementById('requestDetailContentWrap')?.scrollIntoView({ behavior: A11y.motion() });
    } else if (it.category === 'sociallink') {
        if (it.gameId === 'p3p') {
            SL_PATHS['p3p'] = S.settings.p3pProtagonist === 'FEMC'
                ? './data/social-links/p3p_femc_social_links.json'
                : './data/social-links/p3p_male_social_links.json';
        }
        const raw = await fetchJsonCached(SL_PATHS[it.gameId]);
        if (raw) S.slData = linkEntries(raw, it.gameId);
        S.slQuery = '';
        navigate('sociallinks');
        openSlDetail(it.arcana);
    } else if (it.category === 'classroom') {
        S.query = it.queryToken || '';
        S.listMode = 'classroom';
        navigate('list');
    }
}

/* ── Service Worker & Offline Cache Utilities ─────────────────────────────── */
const APP_VERSION = '9.7.0';
const APP_BUILD_VERSION = '698';

function initAutoUpdatingServiceWorker() {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
            if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            reg.addEventListener('updatefound', () => {
                const newWorker = reg.installing;
                if (!newWorker) return;
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        newWorker.postMessage({ type: 'SKIP_WAITING' });
                    }
                });
            });
            checkOnlineUpdate(reg);
        })
        .catch(() => {});

    window.addEventListener('online', () => checkOnlineUpdate());
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkOnlineUpdate();
    });
}

async function checkOnlineUpdate(existingReg) {
    if (!navigator.onLine || !location.protocol.startsWith('http')) return;
    try {
        const reg = existingReg || await navigator.serviceWorker.getRegistration('./sw.js');
        if (reg) {
            await reg.update().catch(() => {});
            if (reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
        }
        const res = await fetch(`./sw.js?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const text = await res.text();
        const match = text.match(/persona-companion-v(\d+)/);
        const remoteVer = match ? match[1] : null;
        if (remoteVer && remoteVer !== APP_BUILD_VERSION) showUpdateNotice();
    } catch (_) {}
}

/* Never reload by itself: that would lose an open fusion or search. */
function showUpdateNotice() {
    if (document.getElementById('updateNotice')) return;
    const box = document.createElement('div');
    box.id = 'updateNotice';
    box.className = 'update-notice';
    box.setAttribute('role', 'status');
    box.innerHTML = `<span>A new version is ready</span>
        <button type="button" class="action-btn" onclick="location.reload()">Refresh</button>
        <button type="button" class="action-btn" onclick="this.parentElement.hidden = true">Later</button>`;
    document.body.appendChild(box);
}

async function updateSwStatusLabel() {
    const label = document.getElementById('swStatusLabel');
    if (!label) return;
    if (!('serviceWorker' in navigator)) {
        label.textContent = 'Offline caching unavailable in this browser.';
        return;
    }
    if (!location.protocol.startsWith('http')) {
        label.textContent = 'Offline cache activates when served over HTTP/HTTPS.';
        return;
    }
    try {
        const reg = await navigator.serviceWorker.getRegistration('./sw.js');
        if (reg && (reg.active || reg.waiting || reg.installing)) {
            const cacheKeys = 'caches' in window ? await caches.keys() : [];
            const activeCache = cacheKeys.find(k => k.startsWith('persona-companion-'));
            if (activeCache) {
                const c = await caches.open(activeCache);
                const cachedCount = (await c.keys()).length;
                label.textContent = `Offline worker active (${cachedCount} cached files)`;
            } else {
                label.textContent = 'Offline worker active';
            }
        } else {
            label.textContent = 'Offline worker registering...';
        }
    } catch (_) {
        label.textContent = 'Offline worker active';
    }
}

/* Downloads all data and pictures so every screen works without a connection. */
const OFFLINE_CACHE = 'persona-offline';
let offlineDownload = null;

function setOfflineStatus(text, busy) {
    const label = document.getElementById('offlineStatus');
    const btn = document.getElementById('offlineBtn');
    if (label) label.textContent = text;
    if (btn) btn.textContent = busy ? 'Stop' : 'Download';
}

async function showOfflineStatus() {
    if (offlineDownload || !('caches' in window)) return;
    const saved = (await (await caches.open(OFFLINE_CACHE)).keys()).length;
    const done = saved && localStorage.getItem('offline_total') === String(saved);
    setOfflineStatus(done ? 'Everything is saved on this device' : saved ? `Partly saved, ${saved} files` : 'All data and pictures, about 28 MB', false);
}

async function toggleOfflineDownload() {
    if (offlineDownload) { offlineDownload.abort(); return; }
    if (!('caches' in window)) { setOfflineStatus('This browser cannot save files for offline use', false); return; }
    const run = offlineDownload = new AbortController();
    setOfflineStatus('Starting', true);
    try {
        const list = await (await fetch('./offline-files.json', { cache: 'reload', signal: run.signal })).json();
        await navigator.storage?.persist?.();
        const cache = await caches.open(OFFLINE_CACHE);
        const wanted = new Map(list.files.map(([file, hash]) => [new URL(file, location.href).href, hash]));
        const have = JSON.parse(localStorage.getItem('offline_hashes') || '{}');
        const stored = new Set((await cache.keys()).map(r => r.url));
        const todo = [...wanted].filter(([url, hash]) => have[url] !== hash || !stored.has(url));
        let finished = wanted.size - todo.length, failed = 0;
        const save = () => saveLocal('offline_hashes', JSON.stringify(have));
        const worker = async () => {
            while (todo.length && !run.signal.aborted) {
                const [url, hash] = todo.shift();
                try {
                    const res = await fetch(url, { cache: 'no-cache', signal: run.signal });
                    if (!res.ok) throw new Error(String(res.status));
                    await cache.put(url, res);
                    have[url] = hash;
                } catch (_) { failed++; }
                finished++;
                if (finished % 20 === 0) { save(); setOfflineStatus(`Saving ${finished} of ${wanted.size}`, true); }
            }
        };
        await Promise.all(Array.from({ length: 6 }, worker));
        for (const url of stored) if (!wanted.has(url)) { await cache.delete(url); delete have[url]; }
        save();
        const total = (await cache.keys()).length;
        if (run.signal.aborted) setOfflineStatus(`Stopped. ${total} files are saved`, false);
        else if (failed) setOfflineStatus(`${failed} files could not be saved. Try again`, false);
        else { saveLocal('offline_total', String(total)); setOfflineStatus('Everything is saved on this device', false); }
    } catch (_) {
        setOfflineStatus(run.signal.aborted ? 'Stopped' : 'Download failed. Check your connection, then try again', false);
    } finally {
        offlineDownload = null;
    }
}

// Keep in step with PRECACHE_URLS in sw.js
const OFFLINE_SHELL = ['./', './index.html', `./styles.css?v=${APP_BUILD_VERSION}`, `./app.js?v=${APP_BUILD_VERSION}`, `./spoilers.js?v=${APP_BUILD_VERSION}`, './data/guides/spoiler_dates.json', `./planner.js?v=${APP_BUILD_VERSION}`, `./today-plan.js?v=${APP_BUILD_VERSION}`, `./route-planner.js?v=${APP_BUILD_VERSION}`, `./playthroughs.js?v=${APP_BUILD_VERSION}`, `./social-stats.js?v=${APP_BUILD_VERSION}`, `./dungeons.js?v=${APP_BUILD_VERSION}`, `./fusion-list.js?v=${APP_BUILD_VERSION}`, `./recap.js?v=${APP_BUILD_VERSION}`, `./skill-planner.js?v=${APP_BUILD_VERSION}`, `./build-planner.js?v=${APP_BUILD_VERSION}`, `./party-planner.js?v=${APP_BUILD_VERSION}`, `./shops.js?v=${APP_BUILD_VERSION}`, `./filters.js?v=${APP_BUILD_VERSION}`, `./a11y.js?v=${APP_BUILD_VERSION}`, './manifest.json', './icon.webp'];

async function refreshOfflineCache() {
    const label = document.getElementById('swStatusLabel');
    if (label) label.textContent = 'Refreshing offline cache...';
    try {
        if ('caches' in window) {
            // Download everything first, so a failed refresh keeps the copy that already works
            const name = `persona-companion-v${APP_BUILD_VERSION}`;
            const cache = await caches.open(name);
            const saved = (await cache.keys()).map(r => r.url);
            const shell = OFFLINE_SHELL.map(u => new URL(u, location.href).href);
            const fresh = await Promise.all(shell.map(async url => {
                const res = await fetch(url, { cache: 'reload' });
                if (!res.ok) throw new Error('Could not download ' + url.split('/').pop());
                return [url, res];
            }));
            await Promise.all(fresh.map(([url, res]) => cache.put(url, res)));
            await Promise.all(saved.filter(url => !shell.includes(url) && /\.json(\?|$)/.test(url)).map(async url => {
                const res = await fetch(url, { cache: 'reload' }).catch(() => null);
                if (res && res.ok) await cache.put(url, res);
            }));
            const keys = await caches.keys();
            await Promise.all(keys.filter(k => k.startsWith('persona-companion-') && k !== name).map(k => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration('./sw.js');
            if (reg) await reg.update().catch(() => {});
        }
        location.reload();
    } catch (e) {
        if (label) label.textContent = 'Refresh failed: ' + (e.message || 'Unknown error');
    }
}
