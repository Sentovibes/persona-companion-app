/* Weapon shops and trades for each game, read from the item list's acquisition lines.
   Mirrors the Android app: utils/Shops.kt. Change both together.
   Loaded after app.js. */

const Shops = (() => {
    // The shop or trade each game is known for, as written at the start of a location line
    const SHOPS = {
        p3fes: ['Police Station', 'Be Blue V', 'Shinshoudo Antiques'],
        p3p: ['Police Station', 'Shinshoudo Antiques'],
        p3r: ['Police Station', 'Mayoido Antiques'],
        p4: ['Daidara Metalworks', 'Riverbed - Trade'],
        p4g: ['Daidara Metalworks', 'Shiroku Pub'],
        p5: ['Untouchable'],
        p5r: ['Untouchable']
    };
    const TITLES = { 'Riverbed - Trade': 'Riverbed fishing trade' };
    const NOTES = {
        'Daidara Metalworks': 'Sell the listed materials to unlock each item.',
        'Shiroku Pub': 'Trade the listed stones for each item.',
        'Riverbed - Trade': 'Trade the listed fish for each item.',
        'Shinshoudo Antiques': 'Trade the listed gems for each item.',
        'Mayoido Antiques': 'Trade the listed materials for each item.'
    };
    const TRADES = ['Daidara Metalworks', 'Shiroku Pub', 'Riverbed - Trade', 'Shinshoudo Antiques', 'Mayoido Antiques'];
    // These shops keep the trade in the price field: "Ruby x1, Sapphire x1" or "Opal x2 / ¥5,980"
    const PRICE_TRADES = ['Shinshoudo Antiques', 'Mayoido Antiques'];
    const PALACES = ["Kamoshida's Palace", "Madarame's Palace", "Kaneshiro's Palace", "Futaba's Palace", "Okumura's Palace", "Niijima's Palace", "Shido's Palace", "Maruki's Palace"];
    const MONTHS = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March'];
    const CATEGORIES = ['Weapon', 'Armor', 'Accessory', 'Consumable', 'Outfit'];
    const NO_DATE = 'No date listed';
    const NO_MATERIAL = 'No material needed';

    const lines = item => String(item.location || '').split('\n').map(s => s.trim()).filter(Boolean);

    /* "Requires Black Signature x6" or "Requires Howlite x5, Ryugu Stone x1" */
    function needs(item) {
        const line = lines(item).find(l => l.startsWith('Requires '));
        if (!line) return [];
        return line.slice(9).split(',').map(part => part.trim().match(/^(.+?) x(\d+)$/)).filter(Boolean)
            .map(m => ({ name: m[1], count: Number(m[2]) }));
    }

    /* Riverbed lines can carry the trade: "Huge Fish x3 (October)" or "Amber Seema (July; x4)" */
    function inlineTrade(rest) {
        const m = rest.match(/^(.+?) x(\d+) \((\w+)\)$/) || rest.match(/^(.+?) \((\w+); x(\d+)\)$/);
        if (!m) return null;
        return /^\d+$/.test(m[2]) ? { name: m[1], count: Number(m[2]), month: m[3] } : { name: m[1], count: Number(m[3]), month: m[2] };
    }

    function priceNeeds(item) {
        const part = String(item.price || '').split(' / ').map(s => s.trim()).find(s => / x\d+/.test(s) && !s.startsWith('¥'));
        if (!part) return [];
        return part.split(',').map(p => p.trim().match(/^(.+?) x(\d+)$/)).filter(Boolean).map(m => ({ name: m[1], count: Number(m[2]) }));
    }

    /* The materials one shop line asks for. A "Requires" line belongs to the item's first trade. */
    function lineNeeds(shop, item, rest) {
        if (PRICE_TRADES.includes(shop)) return priceNeeds(item);
        const inline = inlineTrade(rest);
        if (inline) return [{ name: inline.name, count: inline.count }];
        const first = TRADES.find(t => lines(item).some(l => l.startsWith(t)));
        return first === shop ? needs(item) : [];
    }

    /* Group title and sort key for the text after the shop name */
    function group(shop, rest, item, hasNeeds) {
        const inline = inlineTrade(rest);
        if (inline && MONTHS.includes(inline.month)) return { title: inline.month, key: [1, MONTHS.indexOf(inline.month)] };
        if (/vending machine/i.test(rest)) return { title: rest.replace(/^,\s*/, '').replace(/\s*\(.*$/, ''), key: [8, 0], note: (rest.match(/\((.*)\)/) || [])[1] || '' };
        const inner = (rest.replace(/^[,\s-]+/, '').match(/^\((.*)\)$/) || [])[1];
        if (inner) {
            const date = inner.match(/^(\d{1,2})\/(\d{1,2})$/);
            if (date) return { title: `From ${inner}`, key: [1, (Number(date[1]) + 8) % 12 * 100 + Number(date[2])] };
            const level = inner.match(/^(?:Lv|Level) (\d+)$/);
            if (level) return { title: `Level ${level[1]}`, key: [2, Number(level[1])] };
            const palace = PALACES.indexOf(inner);
            if (palace >= 0) return { title: inner, key: [0, palace] };
            const month = MONTHS.indexOf(inner);
            if (month >= 0) return { title: inner, key: [1, month] };
            if (/^"?The Answer"?$/.test(inner)) return { title: 'The Answer', key: [7, 0] };
        }
        if (TRADES.includes(shop)) {
            if (!hasNeeds) return { title: NO_MATERIAL, key: [6, 0] };
            const cat = item.category || 'Other';
            const at = CATEGORIES.indexOf(cat);
            return { title: cat, key: [3, at < 0 ? CATEGORIES.length : at] };
        }
        return { title: NO_DATE, key: [9, 0] };
    }

    const compareKeys = (a, b) => a[0] - b[0] || a[1] - b[1];

    /* [{ shop, title, note, groups: [{ title, entries: [{ item, needs, note }] }] }] */
    function guide(gameId, items) {
        const byName = new Map(items.map(i => [i.name, i]));
        return (SHOPS[gameId] || []).map(shop => {
            const groups = new Map();
            for (const item of items) {
                for (const line of lines(item)) {
                    if (!line.startsWith(shop)) continue;
                    const rest = line.slice(shop.length).trim();
                    const own = lineNeeds(shop, item, rest);
                    const g = group(shop, rest, item, own.length > 0);
                    if (!groups.has(g.title)) groups.set(g.title, { title: g.title, key: g.key, entries: [] });
                    const list = groups.get(g.title).entries;
                    if (list.some(e => e.item.name === item.name)) continue;
                    const req = own.map(n => ({ ...n, from: lines(byName.get(n.name) || {})[0] || '' }));
                    list.push({ item, needs: req, note: g.note || '' });
                }
            }
            const sorted = [...groups.values()].sort((a, b) => compareKeys(a.key, b.key) || a.title.localeCompare(b.title));
            sorted.forEach(g => g.entries.sort((a, b) => a.item.name.localeCompare(b.item.name)));
            return { shop, title: TITLES[shop] || shop, note: NOTES[shop] || '', groups: sorted.map(({ title, entries }) => ({ title, entries })) };
        }).filter(s => s.groups.length);
    }

    /* Material name -> [{ item, count, shop }] for the trades this game has */
    function uses(gameId, items) {
        const out = {};
        const trades = TRADES.filter(t => (SHOPS[gameId] || []).includes(t));
        for (const item of items) {
            for (const line of lines(item)) {
                const shop = trades.find(t => line.startsWith(t));
                if (!shop) continue;
                for (const n of lineNeeds(shop, item, line.slice(shop.length).trim())) {
                    const list = (out[n.name] ||= []);
                    if (!list.some(u => u.item === item.name && u.shop === (TITLES[shop] || shop))) list.push({ item: item.name, count: n.count, shop: TITLES[shop] || shop });
                }
            }
        }
        Object.values(out).forEach(list => list.sort((a, b) => a.item.localeCompare(b.item)));
        return out;
    }

    const AIGIS_NOTE = 'Episode Aigis trades confirmed so far. This is a partial list: other armor, accessories and cards may be traded too.';
    /* Items for the chosen P3R story: Episode Aigis entries replace main-story items of the same name */
    function forStory(items, aigis) {
        const episode = items.filter(it => it.episodeAigis === true);
        if (!aigis) return items.filter(it => it.episodeAigis !== true);
        const names = new Set(episode.map(it => it.name));
        return items.filter(it => it.episodeAigis !== true && !names.has(it.name)).concat(episode);
    }

    return { SHOPS, guide, uses, needs, forStory, AIGIS_NOTE };
})();

/* ── Items screen ─────────────────────────────────────────────────────────── */
function hasShopGuide() { return Boolean(Shops.SHOPS[S.game]); }

function setItemView(view) {
    S.itemView = view === 'shops' ? 'shops' : 'items';
    const series = SERIES.find(s => s.id === S.series);
    renderItems(S.rawData[`items_${S.game}`] || [], series?.color || '#C9A45C');
}

function itemViewToggleHtml(color) {
    const btn = (view, label) => `<button class="sort-chip ${S.itemView === view ? 'active' : ''}" aria-pressed="${S.itemView === view}"
        style="${S.itemView === view ? `color:${color};background:${color}22` : ''}" onclick="setItemView('${view}')">${label}</button>`;
    const n = ItemFilters.active(itemFilter());
    const filters = S.itemView === 'shops' && hasShopGuide() ? '' : `<button class="sort-chip ${n ? 'active' : ''}" style="flex:0 0 auto;${n ? `color:${color};background:${color}22` : ''}"
        onclick="openItemFilters()" aria-haspopup="dialog">${n ? `Filters (${n})` : 'Filters'}</button>`;
    return `<div class="sort-bar" style="padding:0 0 8px">${hasShopGuide() ? btn('items', 'All items') + btn('shops', 'Shops') : ''}${filters}</div>`;
}

/* ── Item filter dialog ───────────────────────────────────────────────────── */
function itemFilter() { return S.itemFilter || (S.itemFilter = { ...ItemFilters.DEFAULTS }); }
let itemFilterDraft = null;

function openItemFilters() {
    itemFilterDraft = { ...itemFilter() };
    let dialog = document.getElementById('itemFilterDialog');
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'itemFilterDialog';
        dialog.className = 'pt-dialog';
        dialog.setAttribute('aria-labelledby', 'itemFilterTitle');
        dialog.addEventListener('click', onItemFilterClick);
        dialog.addEventListener('close', () => A11y.closeDialog(dialog));
        document.body.appendChild(dialog);
    }
    renderItemFilterDialog();
    if (!dialog.open) dialog.showModal();
    A11y.openDialog(dialog);
}

function renderItemFilterDialog() {
    const items = S.rawData[`items_${S.game}`] || [];
    const f = itemFilterDraft;
    const c = ItemFilters.choices(items);
    const categories = sortItemCategories([...new Set(items.map(i => i.category || 'Other'))]);
    const count = ItemFilters.apply(items, f).length;
    document.getElementById('itemFilterDialog').innerHTML = `<div class="pt-body">
        <h2 id="itemFilterTitle" tabindex="-1">Filters</h2>
        <div><label>Sort by</label>${filterChoiceRow('sort', ItemFilters.SORTS, f.sort)}</div>
        <div><label>Category</label>${filterChoiceRow('category', [[null, 'All'], ...categories.map(x => [x, x])], f.category)}</div>
        ${c.equip.length ? `<div><label>Equippable by</label>${filterChoiceRow('equip', [[null, 'Anyone'], ...c.equip.map(x => [x, x])], f.equip)}</div>` : ''}
        <div><label>How to get it</label>${filterChoiceRow('source', [[null, 'Any'], ...c.sources], f.source)}</div>
        <div class="pt-foot">
            <button type="button" class="btn-quiet" data-filter-action="reset">Reset</button>
            <button type="button" class="btn-quiet" data-filter-action="cancel">Cancel</button>
            <button type="button" class="btn-primary" data-filter-action="apply">Show ${count} ${count === 1 ? 'item' : 'items'}</button>
        </div>
    </div>`;
}

function onItemFilterClick(e) {
    const dialog = document.getElementById('itemFilterDialog');
    if (e.target === dialog) { dialog.close(); return; }
    const chip = e.target.closest('[data-filter]');
    if (chip) {
        const v = chip.dataset.value;
        itemFilterDraft[chip.dataset.filter] = v === '' ? null : v;
        renderItemFilterDialog();
        dialog.querySelector(`[data-filter="${chip.dataset.filter}"][data-value="${CSS.escape(v)}"]`)?.focus();
        return;
    }
    const action = e.target.closest('[data-filter-action]')?.dataset.filterAction;
    if (action === 'cancel') dialog.close();
    if (action === 'reset') { itemFilterDraft = { ...ItemFilters.DEFAULTS }; renderItemFilterDialog(); }
    if (action === 'apply') {
        S.itemFilter = { ...itemFilterDraft };
        dialog.close();
        const series = SERIES.find(s => s.id === S.series);
        renderItems(S.rawData[`items_${S.game}`] || [], series?.color || '#C9A45C');
    }
}

function renderShopGuideHtml(items, color) {
    const q = (S.itemQuery || '').toLowerCase();
    const aigis = S.game === 'p3r' && isAigisMode();
    const shops = Shops.guide(S.game, aigis ? items.filter(it => it.episodeAigis) : items);
    const match = e => !q || e.item.name.toLowerCase().includes(q) || e.needs.some(n => n.name.toLowerCase().includes(q));
    let html = aigis ? `<div class="hint" style="margin-top:12px">${escHtml(Shops.AIGIS_NOTE)}</div>` : '';
    for (const shop of shops) {
        const groups = shop.groups.map(g => ({ ...g, entries: g.entries.filter(match) })).filter(g => g.entries.length);
        if (!groups.length) continue;
        html += `<div class="section-title" style="margin-top:16px">${escHtml(shop.title)}</div>`;
        if (shop.note) html += `<div class="hint" style="margin-bottom:8px">${escHtml(shop.note)}</div>`;
        for (const g of groups) {
            html += `<div class="arcana-header"><div class="arcana-bar" style="background:${color}"></div><div class="arcana-label" style="color:${color}">${escHtml(g.title)}</div></div>`;
            html += g.entries.map(e => {
                const price = e.item.price && e.item.price !== '-' ? e.item.price : '';
                const need = e.needs.map(n => `${escHtml(n.name)} x${n.count}${n.from ? ` <span style="color:var(--text3)">(${escHtml(n.from)})</span>` : ''}`).join(', ');
                return `<div class="row-card" onclick="openItem('${esc(e.item.name)}', '${esc(e.item.category || '')}')">
                    <div class="row-main">
                        <div class="row-name">${escHtml(e.item.name)}</div>
                        <div class="row-sub">${escHtml(e.item.category || '')}${e.note ? `, ${escHtml(e.note)}` : ''}</div>
                        ${need ? `<div class="row-sub" style="color:var(--text)">${need}</div>` : ''}
                    </div>
                    ${price ? `<div class="row-hint">${escHtml(price)}</div>` : ''}
                </div>`;
            }).join('');
        }
    }
    return html || `<div class="empty-state">No shop items found</div>`;
}

/* Detail section for a material: what trading it gets you */
function materialUsesHtml(name, color) {
    const list = Shops.uses(S.game, S.rawData[`items_${S.game}`] || [])[name];
    if (!list || !list.length) return '';
    return `<div class="section-card"><div class="section-title" style="color:${color}">Trade it for</div>` +
        list.map(u => `<div class="info-row" style="cursor:pointer" onclick="openItem('${esc(u.item)}')"><div class="info-label">${escHtml(u.shop)}</div><div class="info-val">${u.count} for ${escHtml(u.item)}</div></div>`).join('') +
        `</div>`;
}

/* Category order of the item list, same as Android's ItemListScreen; others follow alphabetically */
const ITEM_CATEGORY_ORDER = ['Consumable', 'Weapon', 'Armor', 'Accessory', 'Skill Card', 'Material',
    'Valuable', 'Gift', 'Book & Media', 'Key Item', 'Outfit'];

function sortItemCategories(cats) {
    const rank = c => { const i = ITEM_CATEGORY_ORDER.indexOf(c); return i < 0 ? ITEM_CATEGORY_ORDER.length : i; };
    return [...cats].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/* One entry per source line; a line in brackets ("(Requires ...)") belongs to the line above */
function itemLocationLines(location) {
    const lines = [];
    for (const raw of String(location || '').split('\n')) {
        const line = raw.trim();
        if (!line) continue;
        if (line.startsWith('(') && lines.length) lines[lines.length - 1] += ' ' + line;
        else lines.push(line);
    }
    return lines;
}

/* Skill a Skill Card teaches: the card shares the skill's name, else read it from "Teaches X (Type)." */
function skillCardSkill(item, skills) {
    const list = Array.isArray(skills) ? skills : [];
    const loose = n => String(n || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const find = n => list.find(s => s.name === n) || list.find(s => loose(s.name) === loose(n));
    const m = /^Teaches (.+?)(?: \([^)]*\))?\.(?:\s|$)/.exec(item.effect || item.description || '');
    return find(item.name) || (m ? find(m[1]) : null) || null;
}

function skillCardInfoHtml(sk, color) {
    const row = (label, val) => val && val !== '-' ? `<div class="info-row"><div class="info-label">${label}</div><div class="info-val">${escHtml(val)}</div></div>` : '';
    return `<div class="section-title" style="color:${color}">Teaches</div>
        <div class="info-row"><div class="info-label">Skill</div><div class="info-val">${escHtml(sk.name)}</div></div>
        ${row('Element', sk.element || sk.type || '')}
        ${row('Effect', sk.effect || sk.description || '')}
        ${row('Cost', sk.cost ? String(sk.cost) : '')}
        ${row('Power', sk.power ? String(sk.power) : '')}
        <div style="margin-top:12px">
            <button class="slot-action-btn" style="width:100%;min-height:40px;padding:10px 14px;font-size:.85rem;font-weight:700;color:${color}" onclick="openSkillFromItem('${esc(sk.name)}')">
                <span>Open in Skills</span>${CHEVRON_SM_SVG}
            </button>
        </div>`;
}

/* Detail section for a Skill Card; fills in once the game's skill list is loaded */
function skillCardHtml(item, color) {
    if (item.category !== 'Skill Card') return '';
    setTimeout(() => fillSkillCard(item, color), 0);
    return `<div class="section-card" id="itemSkillCard"><div class="section-title" style="color:${color}">Teaches</div><div class="loading-wrap" style="padding:12px"><div class="spinner" style="width:22px;height:22px"></div></div></div>`;
}

async function fillSkillCard(item, color) {
    const game = S.game, key = `skills_${game}`;
    if (!S.rawData[key] && SKILL_PATHS[game]) {
        try {
            const r = await fetch(SKILL_PATHS[game]);
            if (r.ok) S.rawData[key] = normalizeListData(await r.json(), 'skills');
        } catch (e) { /* shown as not found below */ }
    }
    const box = document.getElementById('itemSkillCard');
    // The pane may show another item or game by now
    if (!box || S.game !== game || document.getElementById('itemDetailTitle')?.textContent !== item.name) return;
    const sk = skillCardSkill(item, S.rawData[key]);
    box.innerHTML = sk ? skillCardInfoHtml(sk, color)
        : `<div class="section-title" style="color:${color}">Teaches</div><div class="hint">This skill is not in the skill list.</div>`;
}

function openSkillFromItem(name) {
    S.skillQuery = '';
    navigate('skills');
    openSkill(name);
    if (!isTablet()) document.getElementById('skillDetailContentWrap')?.scrollIntoView({ behavior: A11y.motion() });
}

/* ── Item filters ─────────────────────────────────────────────────────────────
   Same rules as the Android app: utils/ItemFilters.kt (tests/item-filters-fixtures.json checks both). */
const ItemFilters = (() => {
    const SOURCES = [
        ['drop', 'Drops', /^Dropped by|\bdrops?\b/i],
        ['chest', 'Chests', /chest/i],
        ['request', 'Requests', /request|quest/i],
        ['trade', 'Trades', /^Requires |\btrade\b|Daidara|Shiroku|Antiques/i],
        ['shuffle', 'Shuffle Time', /Shuffle Time/i],
        ['negotiation', 'Negotiation', /^Negotiation/i],
        ['fusion', 'Fusion', /Electric Chair|itemiz|^Persona:|fusion accident|Sword fusion/i],
        ['shop', 'Shops', /Police Station|Untouchable|Be Blue V|Commodities|TV Shopping|Vending|Shop|Store|Pharmacy|Mall|Junes|Konbini|Pub|Market|Boutique|Kiosk|Clinic|Café|Cafe/i]
    ];
    const FOR = /(?:^|\.\s?)For ([A-Z][\w .'&-]*?)(?:\.|$)/;
    const ODD_EQUIP = /\b(?:All|except|only|men|women)\b|&/i;
    const lines = item => String(item.location || '').split('\n').map(s => s.trim()).filter(Boolean);

    /* Kinds of source an item has, in SOURCES order. Anything bought for yen counts as a shop. */
    function sources(item) {
        const kinds = new Set();
        for (const line of lines(item)) {
            const hit = SOURCES.find(([, , re]) => re.test(line));
            if (hit) kinds.add(hit[0]);
        }
        if (/¥/.test(item.price || '')) kinds.add('shop');
        return SOURCES.map(s => s[0]).filter(k => kinds.has(k));
    }
    /* "For Ann. Attack 60" -> "Ann" */
    function equip(item) {
        const m = String(item.effect || '').match(FOR) || String(item.description || '').match(FOR);
        return m ? m[1].trim() : '';
    }
    const number = (s, re) => { const m = String(s || '').match(re); return m ? Number(m[1].replace(/,/g, '')) : 0; };
    const price = item => number(item.price, /¥([\d,]+)/);
    const attack = item => Number(item.attack) || number(item.effect, /Attack (\d+)/);
    const defense = item => number(item.effect, /Defense (\d+)/);

    const DEFAULTS = { category: null, equip: null, source: null, sort: 'name' };
    const SORTS = [['name', 'Name'], ['priceAsc', 'Price, low to high'], ['priceDesc', 'Price, high to low'], ['attack', 'Attack'], ['defense', 'Defense']];

    function apply(items, f) {
        let out = items.filter(i => (!f.category || i.category === f.category)
            && (!f.equip || equip(i) === f.equip)
            && (!f.source || sources(i).includes(f.source)));
        const byName = (a, b) => a.name.localeCompare(b.name);
        const sorts = {
            name: byName,
            priceAsc: (a, b) => (price(a) || Infinity) - (price(b) || Infinity) || byName(a, b),
            priceDesc: (a, b) => price(b) - price(a) || byName(a, b),
            attack: (a, b) => attack(b) - attack(a) || byName(a, b),
            defense: (a, b) => defense(b) - defense(a) || byName(a, b)
        };
        return out.slice().sort(sorts[f.sort] || byName);
    }
    /* Choices that exist in this game's list, most common first for who can equip */
    function choices(items) {
        const count = {};
        // One-off phrasings such as "All except Morgana & Akechi" stay out of the choices
        items.forEach(i => { const e = equip(i); if (e && !ODD_EQUIP.test(e)) count[e] = (count[e] || 0) + 1; });
        const present = new Set(items.flatMap(sources));
        return {
            equip: Object.keys(count).sort((a, b) => count[b] - count[a] || a.localeCompare(b)),
            sources: SOURCES.filter(s => present.has(s[0])).map(s => [s[0], s[1]])
        };
    }
    const active = f => [f.category, f.equip, f.source].filter(Boolean).length;
    return { DEFAULTS, SORTS, sources, equip, apply, choices, active };
})();
