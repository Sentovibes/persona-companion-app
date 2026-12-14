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
const PRICE_TRADES = ['Shinshoudo Antiques', 'Mayoido Antiques'];
const PALACES = ["Kamoshida's Palace", "Madarame's Palace", "Kaneshiro's Palace", "Futaba's Palace", "Okumura's Palace", "Niijima's Palace", "Shido's Palace", "Maruki's Palace"];
const MONTHS = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March'];
const CATEGORIES = ['Weapon', 'Armor', 'Accessory', 'Consumable', 'Outfit'];
const NO_DATE = 'No date listed';
const NO_MATERIAL = 'No material needed';

const lines = item => String(item?.location || '').split('\n').map(s => s.trim()).filter(Boolean);

function needs(item) {
  const line = lines(item).find(l => l.startsWith('Requires '));
  if (!line) return [];
  return line.slice(9).split(',').map(part => part.trim().match(/^(.+?) x(\d+)$/)).filter(Boolean)
    .map(m => ({ name: m[1], count: Number(m[2]) }));
}

function inlineTrade(rest) {
  const m = rest.match(/^(.+?) x(\d+) \((\w+)\)$/) || rest.match(/^(.+?) \((\w+); x(\d+)\)$/);
  if (!m) return null;
  return /^\d+$/.test(m[2]) ? { name: m[1], count: Number(m[2]), month: m[3] } : { name: m[1], count: Number(m[3]), month: m[2] };
}

function priceNeeds(item) {
  const part = String(item?.price || '').split(' / ').map(s => s.trim()).find(s => / x\d+/.test(s) && !s.startsWith('¥'));
  if (!part) return [];
  return part.split(',').map(p => p.trim().match(/^(.+?) x(\d+)$/)).filter(Boolean).map(m => ({ name: m[1], count: Number(m[2]) }));
}

function lineNeeds(shop, item, rest) {
  if (PRICE_TRADES.includes(shop)) return priceNeeds(item);
  const inline = inlineTrade(rest);
  if (inline) return [{ name: inline.name, count: inline.count }];
  const first = TRADES.find(t => lines(item).some(l => l.startsWith(t)));
  return first === shop ? needs(item) : [];
}

function group(shop, rest, item, hasNeeds) {
  const inline = inlineTrade(rest);
  if (inline && MONTHS.includes(inline.month)) return { title: inline.month, key: [1, MONTHS.indexOf(inline.month)] };
  if (/vending machine/i.test(rest)) return { title: rest.replace(/^,\s*/, '').replace(/\s*\(.*$/, ''), key: [8, 0], note: (rest.match(/\((.*)\)/) || [])[1] || '' };
  const inner = (rest.replace(/^[,\s-]+/, '').match(/^\((.*)\)$/) || [])[1];
  if (inner) {
    const date = inner.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (date) return { title: `From ${inner}`, key: [1, ((Number(date[1]) + 8) % 12) * 100 + Number(date[2])] };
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

export const Shops = {
  SHOPS,
  needs,
  guide(gameId, items) {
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
  },
  uses(gameId, items) {
    const out = {};
    const trades = TRADES.filter(t => (SHOPS[gameId] || []).includes(t));
    for (const item of items) {
      for (const line of lines(item)) {
        const shop = trades.find(t => line.startsWith(t));
        if (!shop) continue;
        for (const n of lineNeeds(shop, item, line.slice(shop.length).trim())) {
          const list = (out[n.name] ||= []);
          const title = TITLES[shop] || shop;
          if (!list.some(u => u.item === item.name && u.shop === title)) list.push({ item: item.name, count: n.count, shop: title });
        }
      }
    }
    Object.values(out).forEach(list => list.sort((a, b) => a.item.localeCompare(b.item)));
    return out;
  },
  forStory(items, aigis) {
    const episode = items.filter(it => it.episodeAigis === true);
    if (!aigis) return items.filter(it => it.episodeAigis !== true);
    const names = new Set(episode.map(it => it.name));
    return items.filter(it => it.episodeAigis !== true && !names.has(it.name)).concat(episode);
  }
};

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
const FOR_RE = /(?:^|\.\s?)For ([A-Z][\w .'&-]*?)(?:\.|$)/;
const numOf = (s, re) => { const m = String(s || '').match(re); return m ? Number(m[1].replace(/,/g, '')) : 0; };

export const ItemFilters = {
  DEFAULTS: { category: null, equip: null, source: null, sort: 'name' },
  sources(item) {
    const kinds = new Set();
    for (const line of lines(item)) {
      const hit = SOURCES.find(([, , re]) => re.test(line));
      if (hit) kinds.add(hit[0]);
    }
    if (/¥/.test(item?.price || '')) kinds.add('shop');
    return SOURCES.map(s => s[0]).filter(k => kinds.has(k));
  },
  equip(item) {
    const m = String(item?.effect || '').match(FOR_RE) || String(item?.description || '').match(FOR_RE);
    return m ? m[1].trim() : '';
  },
  apply(items, f = {}) {
    const wantCat = f.category ? String(f.category).trim().toLowerCase() : null;
    const out = items.filter(i =>
      (!wantCat || String(i.category || '').trim().toLowerCase() === wantCat) &&
      (!f.equip || this.equip(i) === f.equip) &&
      (!f.source || this.sources(i).includes(f.source))
    );
    const byName = (a, b) => a.name.localeCompare(b.name);
    const price = item => numOf(item.price, /¥([\d,]+)/);
    const attack = item => Number(item.attack) || numOf(item.effect, /Attack (\d+)/);
    const defense = item => numOf(item.effect, /Defense (\d+)/);
    const sorts = {
      name: byName,
      priceAsc: (a, b) => (price(a) || Infinity) - (price(b) || Infinity) || byName(a, b),
      priceDesc: (a, b) => price(b) - price(a) || byName(a, b),
      attack: (a, b) => attack(b) - attack(a) || byName(a, b),
      defense: (a, b) => defense(b) - defense(a) || byName(a, b)
    };
    return out.slice().sort(sorts[f.sort] || byName);
  }
};
