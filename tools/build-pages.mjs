// Builds the static search pages in docs/<game>/ and docs/sitemap.xml from the app's own data.
// Run after any data change:  node tools/build-pages.mjs
// Check without writing (CI): node tools/build-pages.mjs --check
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
const BASE = 'https://sentovibes.github.io/persona-companion-app/';
const CHECK = process.argv.includes('--check');
const MAX_RECIPES = 24;

const text = p => fs.readFileSync(path.join(DOCS, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const json = p => JSON.parse(text(p));
const app = text('app.js');

const P3 = ['Slash', 'Strike', 'Pierce', 'Fire', 'Ice', 'Elec', 'Wind', 'Light', 'Dark', 'Almighty'];
const P4 = ['Phys', 'Fire', 'Ice', 'Elec', 'Wind', 'Light', 'Dark', 'Almighty'];
const P5 = ['Phys', 'Gun', 'Fire', 'Ice', 'Elec', 'Wind', 'Psy', 'Nuke', 'Bless', 'Curse'];
const GAMES = [
    { id: 'p5r', title: 'Persona 5 Royal', color: '#CC1A1A', el: P5, personas: 'persona5/royal_personas', chart: 'p5-fusion-chart', special: 'p5r-special', gem: 'p5r-gem-chart', classroom: 'p5_classroom_answers' },
    { id: 'p5', title: 'Persona 5', color: '#CC1A1A', el: P5, personas: 'persona5/personas', chart: 'p5-base-fusion-chart', special: 'p5-special', gem: 'p5-gem-chart', classroom: 'p5_vanilla_classroom_answers' },
    { id: 'p4g', title: 'Persona 4 Golden', color: '#F5A800', el: P4, personas: 'persona4/golden_personas', chart: 'p4-fusion-chart', special: 'p4-special', classroom: 'p4_classroom_answers' },
    { id: 'p4', title: 'Persona 4', color: '#F5A800', el: P4, personas: 'persona4/personas', chart: 'p4-base-fusion-chart', special: 'p4-special', classroom: 'p4_vanilla_classroom_answers' },
    { id: 'p3r', title: 'Persona 3 Reload', color: '#1A6FCC', el: P3, personas: 'persona3/reload_personas', chart: 'p3r-fusion-chart', special: 'p3r-special', classroom: 'p3_classroom_answers' },
    { id: 'p3p', title: 'Persona 3 Portable', color: '#1A6FCC', el: P3, personas: 'persona3/portable_personas', chart: 'p3p-fusion-chart', special: 'p3-special', classroom: 'p3fes_p3p_classroom_answers' },
    { id: 'p3fes', title: 'Persona 3 FES', color: '#1A6FCC', el: P3, personas: 'persona3/personas', chart: 'p3-fusion-chart', special: 'p3-special', classroom: 'p3fes_p3p_classroom_answers' }
];
const TRIPLE = new Set(['p3fes', 'p3p', 'p4', 'p4g']);
const ARCANA = ['Fool', 'Magician', 'Priestess', 'Empress', 'Emperor', 'Hierophant', 'Lovers', 'Chariot', 'Justice', 'Hermit', 'Fortune', 'Strength', 'Hanged', 'Death', 'Temperance', 'Devil', 'Tower', 'Star', 'Moon', 'Sun', 'Judgement', 'Aeon', 'World', 'Faith', 'Councillor', 'Jester'];
const ROMAN = { Fool: '0', Magician: 'I', Priestess: 'II', Empress: 'III', Emperor: 'IV', Hierophant: 'V', Lovers: 'VI', Chariot: 'VII', Justice: 'VIII', Hermit: 'IX', Fortune: 'X', Strength: 'XI', Hanged: 'XII', Death: 'XIII', Temperance: 'XIV', Devil: 'XV', Tower: 'XVI', Star: 'XVII', Moon: 'XVIII', Sun: 'XIX', Judgement: 'XX' };
const arcanaName = a => a === 'Hanged' ? 'Hanged Man' : a;

// The web app's fusion engine, so a page can never disagree with the calculator
const from = app.indexOf('const fusionLevel'), to = app.indexOf('function calcForwardFusionsFromWeb');
if (from < 0 || to < from) throw new Error('Fusion engine not found in docs/app.js');
const ctx = vm.createContext({});
vm.runInContext('const S = { fusion: {}, game: "" }; const IS_TRIANGULAR = { p3r: true, p5: true, p5r: true };\n' +
    app.slice(from, to) + '\nglobalThis.out = { S, indexFusionData, calcFusionRecipes };', ctx);
const engine = ctx.out;

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const imageFile = name => name.toLowerCase().replace(/[èé]/g, 'e').replace(/ā/g, 'a').replace(/ō/g, 'o').replace(/ū/g, 'u').replace(/î/g, 'i')
    .replace(/\s+/g, '_').replace(/\//g, '_').replace(/[:?'’&]/g, '') + '.webp';
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

const out = new Map();
const urls = [];

// The app's own rail icons, so the pages use the same navigation
const shell = text('index.html');
const icon = id => shell.match(new RegExp(`id="rail-${id}"[\\s\\S]*?<path d="([^"]+)"`))[1];
const SECTIONS = [
    ['personas', 'Personas', g => `${g.id}/`], ['fusion', 'Fusion', g => `#${g.id}/fusion`], ['enemies', 'Enemies', g => `${g.id}/shadows.html`],
    ['sl', 'Links', g => `#${g.id}/sociallinks`], ['items', 'Items', g => `#${g.id}/items`], ['skills', 'Skills', g => `#${g.id}/skills`],
    ['requests', 'Quests', g => `#${g.id}/requests`], ['class', 'Class', g => `${g.id}/classroom.html`], ['guides', 'Guides', g => `#${g.id}/guides`]
];
const ICONS = ['home', ...SECTIONS.map(x => x[0])];
out.set('page-icons.svg', `<svg xmlns="http://www.w3.org/2000/svg">${ICONS.map(id => `<symbol id="${id}" viewBox="0 0 24 24"><path d="${icon(id)}"/></symbol>`).join('')}</svg>
`);
const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>';
// Lighter series colors, readable as text on the dark surfaces
const INK = { '#1A6FCC': '#7DB9F7', '#F5A800': '#F5B833', '#CC1A1A': '#FF8F8F' };

const card = (title, body, cls = '') => `<section class="section-card${cls ? ' ' + cls : ''}"><h2 class="section-title">${title}</h2>${body}</section>`;
const info = rows => rows.map(([k, v]) => `<div class="info-row"><span class="info-label">${k}</span><span class="info-val">${v}</span></div>`).join('');

const cssHashes = {};
/* Line endings differ between checkouts, so they are left out of the hash. */
function cssHash(name) {
    return cssHashes[name] ||= createHash('sha1').update(fs.readFileSync(path.join(DOCS, name), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
}

function page(file, { title, heading, description, body, color = '#C9A45C', game, active, crumbs = [], image, priority }) {
    const depth = file.split('/').length - 1;
    const up = '../'.repeat(depth) || './';
    const url = BASE + file.replace(/index\.html$/, '');
    const trail = [['Persona Companion', ''], ...crumbs];
    const ld = {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: [...trail, [heading, null]].map(([name, href], i) => ({
            '@type': 'ListItem', position: i + 1, name, item: href === null ? url : BASE + href
        }))
    };
    const links = game ? SECTIONS.map(([id, label, to]) => [id, label, up + to(game), id])
        : GAMES.filter(g => ['p5r', 'p4g', 'p3r'].includes(g.id)).map(g => [g.id, g.id.toUpperCase(), `${up}${g.id}/`, 'personas']);
    const item = (cls, iconCls, [id, label, href, d]) => `<a class="${cls}${id === active ? ' active' : ''}" href="${href}"${id === active ? ' aria-current="page"' : ''}><svg class="${iconCls}" aria-hidden="true"><use href="${up}page-icons.svg#${d}"/></svg><span>${label}</span></a>`;
    const home = ['home', 'Home', up, 'home'];
    const bottom = game ? [home, ...links.filter(l => ['personas', 'fusion', 'enemies', 'class'].includes(l[0]))] : [home, ...links];
    const back = crumbs.length ? up + crumbs[crumbs.length - 1][1] : up;
    out.set(file, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Persona Companion">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(BASE + (image || 'icon.webp'))}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0D0D12">
<link rel="icon" href="${up}icon.webp" type="image/webp">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Barlow+Condensed:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${up}styles.css?h=${cssHash('styles.css')}">
<link rel="stylesheet" href="${up}pages.css?h=${cssHash('pages.css')}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body style="--game:${color};--ink:${INK[color] || '#E0BE78'}">
<div id="app-shell">
<nav id="nav-rail" aria-label="Sections"><a class="rail-logo" href="${up}"><img src="${up}icon.webp" alt="Persona Companion home" width="40" height="40"></a>${[home, ...links].map(l => item('rail-item', 'rail-icon', l)).join('')}</nav>
<div id="content-area"><div class="screen active">
<div class="top-bar"><a class="icon-btn" href="${back}" aria-label="Back">${BACK}</a><span class="top-bar-title">${esc(heading)}</span></div>
<main class="page-scroll"><div class="page-body">
${body}
<footer class="page-foot"><p>${crumbs.length || game ? GAMES.map(g => `<a href="${up}${g.id}/">${esc(g.title)}</a>`).join(' ') : ''} <a href="${up}persona-4-revival.html">Persona 4 Revival</a></p><p>Fan project with no affiliation to Atlus or SEGA. Game names and artwork belong to their owners. <a href="https://play.google.com/store/apps/details?id=com.persona.companion">Android app</a> <a href="${up}privacy.html">Privacy</a></p></footer>
</div></main>
</div></div>
<nav id="bottom-bar" aria-label="Sections">${bottom.map(l => item('bottom-bar-item', 'bottom-bar-icon', l)).join('')}</nav>
</div>
</body>
</html>
`);
    urls.push([url, priority]);
}

const AFFINITY = { w: 'Weak', s: 'Resists', r: 'Repels', n: 'Nulls', _: 'Nulls', p: 'Repels', d: 'Drains', a: 'Drains' };
function affinities(str, el) {
    const groups = { Weak: [], Resists: [], Nulls: [], Repels: [], Drains: [] };
    [...(str || '')].forEach((c, i) => {
        const k = AFFINITY[c.toLowerCase()];
        if (k && el[i]) groups[k].push(el[i]);
    });
    return groups;
}
const enemyWeak = (str, el) => [...(str || '')].map((c, i) => c === 'w' ? el[i] : null).filter(Boolean);
const TILE = { w: ['Wk', 'wk', 'Weak'], s: ['Rs', 'rs', 'Resist'], n: ['Nu', 'nu', 'Null'], _: ['Nu', 'nu', 'Null'], r: ['Rp', 'rp', 'Repel'], p: ['Rp', 'rp', 'Repel'], d: ['Dr', 'dr', 'Drain'], a: ['Dr', 'dr', 'Drain'] };
const tiles = (str, el) => `<div class="affinity-matrix-grid ${el.length <= 8 ? 'cols-8' : 'cols-10'}">${el.map((name, i) => {
    const [code, cls, label] = TILE[(str[i] || '').toLowerCase()] || ['-', 'norm', 'Normal'];
    return `<div class="affinity-cell" title="${name}: ${label}"><div class="affinity-elem-head">${name}</div><div class="affinity-val affinity-val--${cls}">${code}<span class="sr-only"> ${label}</span></div></div>`;
}).join('')}</div>`;

function learnLevel(v) {
    return v < 1 ? 'Innate' : v >= 100 ? 'Special' : 'Lv. ' + Math.floor(v);
}

const personaImages = new Set(fs.readdirSync(path.join(DOCS, 'assets/images/personas')));

for (const g of GAMES) {
    const personas = json(`data/${g.personas}.json`);
    const names = Object.keys(personas);
    names.forEach(n => { personas[n].name = n; });
    const special = json(`data/special-fusions/${g.special}.json`);
    engine.S.game = g.id;
    engine.S.fusion = engine.indexFusionData(personas, special, json(`data/fusion-charts/${g.chart}.json`), g.gem ? json(`data/fusion-charts/${g.gem}.json`) : null);
    const skillRaw = json(`data/skills/${g.id}_skills.json`);
    const skills = new Map((Array.isArray(skillRaw) ? skillRaw : Object.values(skillRaw.skills || skillRaw)).map(s => [String(s.name).toLowerCase(), s]));
    const slugs = new Map();
    for (const n of names) {
        const s = slug(n);
        if ([...slugs.values()].includes(s) || ['index', 'shadows', 'classroom'].includes(s)) throw new Error(`${g.id}: page name clash for ${n}`);
        slugs.set(n, s);
    }
    const order = n => [ARCANA.indexOf(personas[n].arcana), personas[n].level, n];
    const sorted = [...names].sort((a, b) => order(a)[0] - order(b)[0] || order(a)[1] - order(b)[1] || a.localeCompare(b));
    const row = n => {
        const file = imageFile(n);
        const art = personaImages.has(file);
        const weak = affinities(personas[n].resists, g.el).Weak;
        return `<a class="row-card" href="${slugs.get(n)}.html"><span class="thumb">${art ? `<img src="../assets/images/personas/${encodeURIComponent(file)}" alt="" loading="lazy" width="44" height="44">` : ''}</span><span class="row-main"><span class="row-name">${esc(n)}</span><span class="row-sub">${weak.length ? 'Weak to ' + weak.join(', ') : 'No weakness'}</span></span><span class="level-badge">${personas[n].level}</span></a>`;
    };

    for (const n of names) {
        const p = personas[n];
        const recipes = Array.from(engine.calcFusionRecipes(n), r => Array.from(r, x => x.name));
        const isSpecial = n in special && special[n].length > 0;
        const gem = n in special && special[n].length === 0;
        const aff = affinities(p.resists, g.el);
        const arcana = arcanaName(p.arcana);
        const img = imageFile(n);
        const hasImg = personaImages.has(img);
        const weak = aff.Weak.length ? `weak to ${list(aff.Weak)}` : 'no weaknesses';
        const how = gem ? 'a treasure demon that cannot be fused' : isSpecial ? 'a special fusion' : recipes.length ? `${recipes.length} two-Persona fusion recipe${recipes.length > 1 ? 's' : ''}` : 'no two-Persona fusion recipes';
        const stats = p.stats || [];
        const skillRows = Object.entries(p.skills || {}).sort((a, b) => a[1] - b[1]).map(([s, lv]) => {
            const d = skills.get(s.toLowerCase());
            const effect = d?.effect || d?.description || '';
            return `<div class="skill-row"><div><div class="skill-name">${esc(s)}</div>${effect ? `<div class="skill-note">${esc(effect)}</div>` : ''}</div><div class="skill-level">${learnLevel(lv)}</div></div>`;
        }).join('');
        const shown = recipes.slice(0, MAX_RECIPES);
        const part = x => `<a class="fusion-ingredient" href="${slugs.get(x)}.html"><span class="fusion-ing-name">${esc(x)}</span><span class="fusion-ing-sub">${esc(arcanaName(personas[x].arcana))}, level ${personas[x].level}</span></a>`;
        const recipeHtml = shown.length
            ? `<div class="recipes${shown[0].length > 2 ? ' recipes--wide' : ''}">${shown.map(r => `<div class="fusion-recipe-card">${r.map(part).join('<span class="fusion-plus">+</span>')}</div>`).join('')}</div>` +
              (recipes.length > shown.length ? `<p class="note">The ${shown.length} cheapest of ${recipes.length}. The fusion calculator has the rest.</p>` : '')
            : `<p class="note">${gem ? `${esc(n)} is a treasure demon. Use it as an ingredient to move another Persona up or down within its arcana.` : `No pair of Personas fuses into ${esc(n)}.`}</p>`;
        const facts = [['Arcana', arcana], ['Base level', p.level], p.trait && ['Trait', p.trait], p.item && ['Itemizes to', p.item], p.itemr && ['Fusion Alarm item', p.itemr], p.heart && ['Heart item', p.heart], p.unlock && ['Unlock', p.unlock], p.isDlc && ['Availability', 'DLC']].filter(Boolean);
        const same = sorted.filter(x => personas[x].arcana === p.arcana);
        const at = same.indexOf(n);
        page(`${g.id}/${slugs.get(n)}.html`, {
            title: `${n} Fusion, Skills and Weaknesses | ${g.title}`,
            description: `${n} in ${g.title}: level ${p.level} ${arcana}, ${weak}, with ${how}. Full skill list, stats and affinities.`,
            color: g.color, image: hasImg ? `assets/images/personas/${img}` : undefined, priority: '0.6',
            crumbs: [[g.title, g.id + '/']],
            heading: n, game: g, active: 'personas',
            body: `<div class="detail-hero detail-hero--enhanced"><div class="detail-hero-layout"><div class="detail-hero-left"><div class="detail-level-box"><div class="detail-level-label">Lv.</div><div class="detail-level-num">${p.level}</div></div><div class="detail-hero-info"><h1 class="detail-hero-name">${esc(n)}</h1><div class="detail-hero-arcana">${ROMAN[p.arcana] ? `<span class="numeral">${ROMAN[p.arcana]}</span>` : ''}${esc(arcana)}, ${g.title}</div>${p.trait ? `<div class="detail-hero-trait">Trait: ${esc(p.trait)}</div>` : ''}</div></div>${hasImg ? `<div class="detail-hero-art-container"><img class="detail-hero-photo" src="../assets/images/personas/${encodeURIComponent(img)}" alt="${esc(n)}"></div>` : ''}</div><div class="detail-hero-actions"><a class="hero-action-btn" href="../#${g.id}/fusion/${encodeURIComponent(n)}">Open in fusion calculator</a><a class="hero-action-btn" href="../#${g.id}/personas/${encodeURIComponent(n)}">Open in compendium</a></div></div>
${card('Elemental affinities', tiles(p.resists || '', g.el))}
<div class="cols"><div class="col">
${card(isSpecial ? 'Special fusion' : 'Fusion recipes', (isSpecial && shown.length ? '<p class="note">All of these Personas are needed.</p>' : '') + recipeHtml + (TRIPLE.has(g.id) && !isSpecial && !gem ? '<p class="note">Three-Persona recipes are in the fusion calculator.</p>' : ''))}
</div><div class="col">
${card(`Skills (${Object.keys(p.skills || {}).length})`, skillRows)}
${stats.length === 5 ? card('Base stats', ['STR', 'MAG', 'END', 'AGI', 'LUK'].map((k, i) => `<div class="stat-row"><div class="stat-label">${k}</div><div class="stat-bar-wrap"><div class="stat-bar-fill" style="width:${Math.round(stats[i] / Math.max(...stats, 1) * 100)}%"></div></div><div class="stat-val">${stats[i]}</div></div>`).join('')) : ''}
${facts.length > 2 ? card('Details', info(facts.slice(2).map(([k, v]) => [k, esc(v)]))) : ''}
</div></div>
${card(`Other ${esc(arcana)} Personas`, `<div class="row-grid">${same.filter((x, i) => i !== at).map(x => row(x)).join('')}</div>`)}`
        });
    }

    const groups = ARCANA.filter(a => names.some(n => personas[n].arcana === a));
    page(`${g.id}/index.html`, {
        title: `${g.title} Persona List and Fusion Guide`,
        description: `All ${names.length} Personas in ${g.title} by arcana and level, with fusion recipes, skills and weaknesses. Plus Shadow weaknesses and classroom answers.`,
        color: g.color, priority: '0.9',
        heading: g.title, game: g, active: 'personas',
        body: `<h1 class="sr-only">${g.title} Personas</h1>
<div class="page-intro"><p>${names.length} Personas. Open one for its fusion recipes, skills and weaknesses.</p><nav aria-label="Arcana">${groups.map(a => `<a class="sort-chip" href="#${slug(a)}">${esc(arcanaName(a))}</a>`).join('')}</nav></div>
${groups.map(a => `<section id="${slug(a)}"><div class="arcana-header"><span class="arcana-bar"></span>${ROMAN[a] ? `<span class="numeral">${ROMAN[a]}</span>` : ''}<h2 class="arcana-label">${esc(arcanaName(a))}</h2></div>
<div class="row-grid">${sorted.filter(n => personas[n].arcana === a).map(row).join('')}</div></section>`).join('\n')}`
    });

    const enemies = json(`data/enemies/${g.id}_enemies.json`).filter(e => !e.isBoss && !e.isMiniBoss && !e.episodeAigis);
    page(`${g.id}/shadows.html`, {
        title: `${g.title} Shadow Weaknesses List`,
        description: `Weaknesses, level and location for ${enemies.length} Shadows in ${g.title}. Bosses are left out to avoid spoilers.`,
        color: g.color, priority: '0.8', crumbs: [[g.title, g.id + '/']],
        heading: 'Shadow weaknesses', game: g, active: 'enemies',
        body: `<h1 class="sr-only">${g.title} Shadow weaknesses</h1>
<div class="page-intro"><p>${enemies.length} Shadows by level. Bosses are left out to avoid spoilers.</p><nav aria-label="More"><a class="sort-chip" href="../#${g.id}/enemies">Full data and bosses</a></nav></div>
<div class="row-grid">${[...enemies].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)).map(e => {
            const weak = enemyWeak(e.resists, g.el);
            return `<div class="row-card row-card--static"><span class="level-badge">${e.level}</span><span class="row-main"><span class="row-name">${esc(e.name)}${e.persona_name && e.persona_name !== e.name ? ` <span class="alt-name">${esc(e.persona_name)}</span>` : ''}</span><span class="weak-line">${weak.length ? weak.map(w => `<span class="weak">${w}</span>`).join('') : '<span class="weak weak--none">No weakness</span>'}</span><span class="row-sub">${esc(e.area)}</span></span></div>`;
        }).join('')}</div>`
    });

    const expanded = g.id === 'p5r' || g.id === 'p4g';
    let count = 0;
    const months = Object.entries(json(`data/classroom/${g.classroom}.json`)).map(([month, sections]) => {
        const rows = [];
        for (const [section, days] of Object.entries(sections || {})) {
            for (const [day, qs] of Object.entries(days || {})) {
                for (const q of Array.isArray(qs) ? qs : []) {
                    if (!q.Answer || (!expanded && (q['P5R Exclusive'] || q['P4G Exclusive']))) continue;
                    rows.push(`<div class="qa-card"><div class="qa-date">${esc(day)}${/exam/i.test(section) ? ', exam' : ''}</div><div class="qa-question">${esc(q.Question)}</div><div class="qa-answer">${esc(q.Answer)}</div></div>`);
                    count++;
                }
            }
        }
        return rows.length ? `<section id="${slug(month)}"><div class="arcana-header"><span class="arcana-bar"></span><h2 class="arcana-label">${esc(month)}</h2></div><div class="qa-grid">${rows.join('')}</div></section>` : '';
    }).filter(Boolean);
    if (!count) throw new Error(`${g.id}: no classroom answers found`);
    // Leblanc TV quiz show (P5 and P5R share the same 11 dates)
    if (g.id.startsWith('p5')) {
        const tv = json('data/classroom/p5_tv_quiz_answers.json').quizzes || [];
        if (tv.length) months.push(`<section id="tv-quiz"><div class="arcana-header"><span class="arcana-bar"></span><h2 class="arcana-label">TV Quiz</h2></div><p class="note">Watch the quiz show on the Leblanc TV on these Thursdays. A correct answer gives Knowledge +1 and does not use your time slot.</p><div class="qa-grid">${tv.map(t => `<div class="qa-card"><div class="qa-date">${esc(t.date)}, TV quiz</div>${t.question ? `<div class="qa-question">${esc(t.question)}</div>` : ''}<div class="qa-answer">${t.choice ? esc(t.choice) + '. ' : ''}${esc(t.answer)}</div></div>`).join('')}</div></section>`);
    }
    page(`${g.id}/classroom.html`, {
        title: `${g.title} Classroom and Exam Answers`,
        description: `All ${count} classroom and exam answers for ${g.title}, listed by date${g.id.startsWith('p5') ? ', plus Leblanc TV quiz answers' : ''}.`,
        color: g.color, priority: '0.8', crumbs: [[g.title, g.id + '/']],
        heading: 'Classroom answers', game: g, active: 'class',
        body: `<h1 class="sr-only">${g.title} classroom answers</h1>
<div class="page-intro"><p>${count} classroom and exam answers by date.</p><nav aria-label="Month">${months.map(m => m.match(/id="([^"]+)"[\s\S]*?arcana-label">([^<]+)/)).map(m => `<a class="sort-chip" href="#${m[1]}">${m[2]}</a>`).join('')}</nav></div>
${months.join('\n')}`
    });
}

// Hand-checked. Update the date when the facts are checked again.
const REVIVAL_CHECKED = 'December 1, 2026';
page('persona-4-revival.html', {
    title: 'Persona 4 Revival: Release Date, Platforms and Confirmed Features',
    description: 'Persona 4 Revival launches February 18, 2027. Confirmed platforms, editions, new battle features and what is still unknown, with sources.',
    color: '#F5A800', priority: '0.9',
    heading: 'Persona 4 Revival',
    body: `<div class="detail-hero detail-hero--enhanced"><div class="detail-hero-layout"><div class="detail-hero-left"><div class="detail-level-box date-box"><div class="detail-level-label">Feb 2027</div><div class="detail-level-num">18</div></div><div class="detail-hero-info"><h1 class="detail-hero-name">Persona 4 Revival</h1><div class="detail-hero-arcana">Remake of Persona 4 Golden by Atlus</div><div class="detail-hero-trait">Announced facts only. Checked ${REVIVAL_CHECKED}</div></div></div></div><div class="detail-hero-actions"><a class="hero-action-btn" href="p4g/">Persona 4 Golden compendium</a><a class="hero-action-btn" href="p4g/shadows.html">Golden Shadow weaknesses</a></div></div>
<div class="cols"><div class="col">
${card('Release', info([['PS5, Xbox Series X|S, PC', 'February 18, 2027'], ['Xbox Game Pass', 'February 18, 2027'], ['Nintendo Switch 2', 'May 20, 2027'], ['Voices', 'English, Japanese'], ['Subtitles', '15 languages']]))}
${card('New in battle', [['Baton Pass', 'Hand your extra turn to a party member'], ['Send Flying', 'Knock a Shadow with an ailment into others to spread it'], ['Prime Time', 'A gauge for repeated attacks with no skill cost, ending in a finisher'], ['Field guard', 'Make a Shadow flinch on the field to start the battle first']].map(([k, v]) => `<div class="skill-row"><div><div class="skill-name">${k}</div><div class="skill-note">${v}</div></div></div>`).join(''))}
</div><div class="col">
${card('Story and sound', info([['Voice work', 'Re-recorded, with fully voiced events'], ['English cast', 'New'], ['Animated cutscenes', 'MAPPA'], ['New songs', 'Ryota Kozuka']]))}
${card('Editions in Japan', info([['Standard', '¥9,900'], ['Digital Deluxe', '¥11,880'], ['Digital Premium', '¥13,640'], ['Limited Box', '¥18,480']]) + '<p class="note">Tax included. Other regions differ.</p>')}
</div></div>
${card('Not confirmed yet', '<p class="note">The Persona list, fusion rules, Shadow weaknesses and classroom answers have not been published. Golden may not match, so this site will not guess. The compendium is added once the game is out.</p>')}
${card('Sources', `<div class="row-grid">${[['https://sega.co.jp/en/release/260608_4.html', 'SEGA', 'Release, platforms, languages and editions'], ['https://www.gematsu.com/2026/09/persona-4-revival-coming-to-switch-2-on-may-20-2027', 'Gematsu', 'Nintendo Switch 2 date'], ['https://noisypixel.net/persona-4-revival-trailer-main-cast-shadows-combat-features/', 'Noisy Pixel', 'Battle features'], ['https://www.animenewsnetwork.com/news/2026-08-12/persona-4-revival-game-introduces-new-features-in-trailer/.240529', 'Anime News Network', 'Music, cutscenes and cast']].map(([u, n, w]) => `<a class="row-card" href="${u}"><span class="row-main"><span class="row-name">${n}</span><span class="row-sub">${w}</span></span></a>`).join('')}</div>`)}`
});

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[[BASE, '1.0'], ...urls, [BASE + 'privacy.html', '0.3']].map(([u, p]) => `<url><loc>${esc(u)}</loc><priority>${p}</priority></url>`).join('\n')}
</urlset>
`;
out.set('sitemap.xml', sitemap);

// Which artwork files exist, so the MCP server and API can link to images without guessing
const artwork = folder => fs.readdirSync(path.join(DOCS, 'assets/images', folder)).filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).sort();
out.set('data/image-index.json', `${JSON.stringify({ enemies: artwork('enemies'), personas: artwork('personas') })}\n`);

// Everything the web app's Download for offline button saves
const walk = dir => fs.readdirSync(path.join(DOCS, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
const offline = [...new Set([...walk('data'), ...walk('assets'), 'data/image-index.json'])].filter(f => !f.endsWith('.DS_Store')).sort().map(f => {
    let bytes = out.has(f) ? Buffer.from(out.get(f)) : fs.readFileSync(path.join(DOCS, f));
    if (/\.(json|svg)$/.test(f)) bytes = Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'));
    // The address exactly as the browser asks for it. encodeURIComponent would change "p4+p4g" and the file would never match.
    return [new URL(f.replace(/[%?#]/g, encodeURIComponent), 'https://x/').pathname.slice(1), createHash('sha1').update(bytes).digest('hex').slice(0, 8)];
});
out.set('offline-files.json', `{"files":[\n${offline.map(f => JSON.stringify(f)).join(',\n')}\n]}\n`);

// Every internal link must lead somewhere
const known = new Set([...out.keys()]);
for (const [file, html] of out) {
    if (!file.endsWith('.html')) continue;
    for (const [, href] of html.matchAll(/ (?:href|src)="([^"#:]+)(?:#[^"]*)?"/g)) {
        const clean = decodeURIComponent(href.split('?')[0].replace(/&amp;/g, '&'));
        const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), clean));
        const tries = [target, target + '.html', path.posix.join(target, 'index.html')].map(t => t.replace(/^\.\//, ''));
        if (!tries.some(t => known.has(t) || (fs.existsSync(path.join(DOCS, t)) && fs.statSync(path.join(DOCS, t)).isFile()))) {
            throw new Error(`${file}: broken link ${href}`);
        }
    }
}

let stale = 0;
for (const [file, html] of out) {
    const dest = path.join(DOCS, file);
    const old = fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8').replace(/\r\n/g, '\n') : null;
    if (old === html) continue;
    stale++;
    if (!CHECK) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, html);
    }
}
// Pages whose Persona no longer exists
for (const g of GAMES) {
    const dir = path.join(DOCS, g.id);
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
        if (f.endsWith('.html') && !out.has(`${g.id}/${f}`)) {
            stale++;
            console.log(`No longer generated, remove by hand: docs/${g.id}/${f}`);
        }
    }
}
console.log(`${out.size} files, ${stale} ${CHECK ? 'out of date' : 'written'}`);
if (CHECK && stale) {
    console.log('Run: node tools/build-pages.mjs');
    process.exit(1);
}
