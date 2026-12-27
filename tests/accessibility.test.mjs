// Accessibility rules that can be checked without a browser. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const html = text('docs/index.html'), css = text('docs/styles.css'), app = text('docs/app.js');
const scripts = { app, planner: text('docs/planner.js'), todayPlan: text('docs/today-plan.js'), routePlanner: text('docs/route-planner.js'), playthroughs: text('docs/playthroughs.js'), skillPlanner: text('docs/skill-planner.js'), spoilers: text('docs/spoilers.js') };
const templates = { html, ...scripts };

const ctx = vm.createContext({ document: { title: 'Home', addEventListener() {} }, window: {} });
vm.runInContext(text('docs/a11y.js') + '\nglobalThis.out = A11y;', ctx);
const A11y = ctx.out;

/* Opening tags, where a > inside quotes or ${} does not end the tag */
function tags(source, name) {
    const found = [];
    for (const m of source.matchAll(new RegExp(`<${name}(?=[\\s>])`, 'g'))) {
        let i = m.index + m[0].length, quote = '', depth = 0;
        for (; i < source.length; i++) {
            const c = source[i];
            if (c === '$' && source[i + 1] === '{') { depth++; i++; } else if (depth) { if (c === '{') depth++; else if (c === '}') depth--; }
            else if (quote) { if (c === quote) quote = ''; }
            else if (c === '"') quote = c;
            else if (c === '>') break;
        }
        found.push({ tag: source.slice(m.index, i + 1), rest: source.slice(i + 1) });
    }
    return found;
}

/* ── Contrast ──────────────────────────────────────────────────────────────── */
const token = name => css.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))[1];
const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const light = rgb => rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (fg, bg, alpha) => fg.map((v, i) => v * alpha + bg[i] * (1 - alpha));
const surfaces = ['velvet-0', 'velvet-1', 'velvet-2', 'velvet-3'].map(token);

test('text tokens reach 4.5:1 on every surface', () => {
    for (const name of ['text', 'text2', 'text3', 'text-mute', 'brass']) {
        for (const s of surfaces) {
            const r = ratio(channels(token(name)), channels(s));
            assert.ok(r >= 4.5, `--${name} on ${s} is ${r.toFixed(2)}`);
        }
    }
});

test('series colors used as text reach 4.5:1, also on their own tint', () => {
    const colors = [...new Set([...app.matchAll(/\bid:'p[345]', title:'[^']+', color:'(#[0-9A-F]{6})'/g)].map(m => m[1]))];
    assert.equal(colors.length, 3);
    for (const c of colors) {
        const ink = channels(A11y.INK[c] || c);
        for (const s of surfaces) {
            assert.ok(ratio(ink, channels(s)) >= 4.5, `${c} on ${s}`);
            const tint = mix(channels(c), channels(s), 0x22 / 255);
            assert.ok(ratio(ink, tint) >= 4.5, `${c} on its tint over ${s}: ${ratio(ink, tint).toFixed(2)}`);
        }
        assert.ok(ratio(channels(c === '#F5A800' ? '#000000' : '#FFFFFF'), channels(c)) >= 4.5, `level badge on ${c}`);
    }
    const pages = text('tools/build-pages.mjs');
    for (const [from, to] of Object.entries(A11y.INK)) assert.ok(pages.includes(`'${from}': '${to}'`), 'static pages use the same ink');
});

test('affinity badges reach 4.5:1 and carry a text code', () => {
    for (const cls of ['weak', 'resist', 'null', 'repel', 'drain']) {
        const [, bg, fg] = css.match(new RegExp(`\\.${cls}-label\\s*\\{ background: (#[0-9A-F]{8}); color: (#[0-9A-F]{6})`));
        const back = mix(channels(bg), channels(token('velvet-2')), parseInt(bg.slice(7), 16) / 255);
        assert.ok(ratio(channels(fg), back) >= 4.5, cls);
    }
    assert.match(app, /function affinityBadges[\s\S]{0,300}class="sr-only">\$\{label\}: [\s\S]{0,120}\$\{code\}/);
    assert.ok(!/<span class="(weak|resist|null|repel|drain)-label">/.test(app), 'badges are only built by affinityBadges');
});

/* ── Page structure ────────────────────────────────────────────────────────── */
test('the page has one main landmark, named navigation and a live region', () => {
    assert.equal((html.match(/<main\b/g) || []).length, 1);
    for (const { tag } of tags(html, 'nav')) assert.match(tag, /aria-label="/);
    assert.match(html, /id="a11yLive"[^>]*aria-live="polite"/);
    assert.match(html, /class="skip-link"/);
    assert.match(html, /<html lang="en">/);
    assert.ok(!/user-scalable=no|maximum-scale/.test(html));
});

test('every screen has one focusable level 1 heading', () => {
    const parts = html.split(/<div id="screen-/).slice(1);
    assert.ok(parts.length >= 15);
    for (const part of parts) {
        const h = part.match(/role="heading" aria-level="1" tabindex="-1"/g) || [];
        assert.equal(h.length, 1, part.slice(0, 20));
    }
});

test('a11y.js loads last and is saved for offline use', () => {
    const order = [...html.matchAll(/<script src="([\w-]+\.js)/g)].map(m => m[1]);
    assert.equal(order.at(-1), 'a11y.js');
    assert.match(text('docs/sw.js'), /\.\/a11y\.js\?v=/);
});

/* ── Names ─────────────────────────────────────────────────────────────────── */
test('images have alt text and lists of named rows use empty alt', () => {
    for (const [file, source] of Object.entries(templates)) {
        for (const { tag } of tags(source, 'img')) {
            assert.match(tag, /\balt="/, `${file}: ${tag.slice(0, 80)}`);
            if (/avatar|boss-image/.test(tag)) assert.match(tag, /\balt=""/, `${file}: ${tag.slice(0, 80)}`);
        }
    }
});

test('icon-only buttons have a name', () => {
    for (const [file, source] of Object.entries(templates)) {
        for (const { tag, rest } of tags(source, 'button')) {
            const inner = rest.slice(0, rest.indexOf('</button>'));
            const words = inner.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]*>/g, '').replace(/&#x2715;|\s/g, '');
            const named = /aria-label="|title="/.test(tag) || /class="[^"]*(back-btn|search-clear)/.test(tag);
            assert.ok(words || named, `${file}: ${tag.slice(0, 120)}`);
        }
    }
});

test('form fields have a name', () => {
    for (const [file, source] of Object.entries(templates)) {
        for (const name of ['input', 'select']) for (const { tag } of tags(source, name)) {
            const id = tag.match(/\bid="([\w-]+)"/)?.[1];
            const named = /aria-label="/.test(tag) || (id && source.includes(`for="${id}"`)) || /class="search-input"[^>]*placeholder="/.test(tag)
                || /<label [^>]*>$/.test(source.slice(0, source.indexOf(tag))); // wrapped by its label
            assert.ok(named, `${file}: ${tag.slice(0, 120)}`);
        }
    }
    assert.equal(A11y.fieldName('Search items...'), 'Search items');
    assert.equal(A11y.fieldName('Search…'), 'Search');
});

test('switches in Settings say they are switches', () => {
    for (const m of app.matchAll(/<div class="setting-row"([^>]*)onclick="(\w+)/g)) {
        if (m[2] === 'toggleSetting') assert.match(m[1], /role="switch"/);
        if (m[2] === 'setP3PProtagonist') assert.match(m[1], /role="button"/);
    }
    assert.equal((app.match(/^function setP3PProtagonist/gm) || []).length, 1, 'a second copy would leave the switches stale');
});

test('only chips that hold a setting count as toggles', () => {
    for (const yes of ["setSort('level','#CC1A1A')", 'toggleFavOnly()', "setOwnedFilter('all')", 'toggleHideCompleted()', 'toggleFusionOwnedOnly()', "setDefaultGameWeb('p3','p3r')", 'setNegoRank(2)']) assert.ok(A11y.isToggleAction(yes), yes);
    for (const no of ["setSkillRoutePreload(null, 'Charge')", 'toggleVhSync()', 'toggleOfflineDownload()', 'closeVhModal()', "jumpToPersona('Arsene')", "togglePinSl('Fool', event)", '', null]) assert.ok(!A11y.isToggleAction(no), String(no));
});

test('page titles name the screen without repeating words', () => {
    assert.equal(A11y.screenTitle(['Arsene', 'Personas', 'Persona 5 Royal']), 'Arsene - Personas - Persona 5 Royal - Persona Companion');
    assert.equal(A11y.screenTitle(['', 'Persona 5', undefined, 'Persona 5']), 'Persona 5 - Persona Companion');
});

/* ── Keyboard and dialogs ──────────────────────────────────────────────────── */
test('clickable rows with their own buttons keep a part that can take focus', () => {
    const rows = app.split('<div class="row-card').slice(1).map(p => p.slice(0, 3000)).filter(p => /^[^>]*onclick/.test(p) && p.includes('<button'));
    assert.ok(rows.length >= 3);
    for (const r of rows) assert.match(r, /class="row-name"/);
});

test('dialogs are named, trap focus and give it back', () => {
    assert.equal((templates.app + html).match(/role="dialog" aria-modal="true" aria-labelledby="/g).length, 3);
    for (const id of ['personaPickerTitle', 'skillPickerTitle', 'vhModalTitle', 'cloudSyncTitle', 'helpTitle']) assert.equal((app + html).split(`id="${id}"`).length, 2, id);
    assert.equal((app.match(/A11y\.openDialog\(/g) || []).length, 5);
    assert.equal((app.match(/A11y\.closeDialog\(/g) || []).length, 5);
    assert.match(scripts.playthroughs, /showModal\(\)/);
    // Windows opened without their own close function still close with Escape
    assert.match(text('docs/a11y.js'), /close: close \|\| \(\(\) => el\.close\(\)\)/);
});

test('screen changes and detail panes report to A11y', () => {
    assert.match(app, /function finishNavigation[\s\S]{0,300}A11y\.screenChanged\(to\)/);
    for (const id of ['listDetailTitle', 'itemDetailTitle', 'skillDetailTitle', 'requestDetailTitle', 'fusionDetailTitle', 'slDetailTitle']) {
        assert.ok(app.includes(`A11y.paneOpened('${id}')`), id);
        assert.match(html, new RegExp(`aria-level="2" tabindex="-1" id="${id}"`));
    }
});

test('focus stays visible and motion can be turned off', () => {
    assert.match(css, /:focus-visible \{ outline: 2px solid var\(--accent\)/);
    for (const [file, source] of Object.entries(scripts)) {
        assert.ok(!/style="[^"]*outline:\s*none/.test(source), `${file} removes an outline inline`);
        assert.ok(!/behavior:\s*'smooth'/.test(source), `${file} scrolls smoothly without checking reduced motion`);
    }
    assert.match(css, /prefers-reduced-motion: reduce/);
});

test('text follows the browser text size and grids fit 320px', () => {
    for (const m of css.matchAll(/html \{[^}]*font-size:\s*([^;}]+)/g)) assert.match(m[1], /%/);
    for (const m of css.matchAll(/minmax\((\d+)px, 1fr\)/g)) assert.ok(Number(m[1]) <= 240, m[0]);
});

/* ── Spoilers ──────────────────────────────────────────────────────────────── */
test('concealed rows never put the hidden name in a label', () => {
    const blocks = [
        app.slice(app.indexOf('if (isConcealed) {', app.indexOf('function renderEnemies')), app.indexOf('openEnemy(', app.indexOf('function renderEnemies'))),
        app.slice(app.indexOf('if (isConcealed) {', app.indexOf('function renderSlRowHtml')), app.indexOf('const key = getSlPrefKey', app.indexOf('function renderSlRowHtml'))),
        app.slice(app.indexOf('if (hidesBossGuide('), app.indexOf('const weaknesses', app.indexOf('if (hidesBossGuide(')))
    ];
    for (const block of blocks) {
        assert.match(block, /Concealed/);
        assert.ok(!/(alt|title|aria-label)="/.test(block), block.slice(0, 200));
    }
    const saved = app.slice(app.indexOf('function renderSavedEntriesList'), app.indexOf('function toggleSavedFavorite'));
    assert.ok(!/(alt|title|aria-label)="[^"]*it\.name/.test(saved));
});
