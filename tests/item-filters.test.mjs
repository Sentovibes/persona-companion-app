// Item filters (category, who can equip, how to get it, sort), on every game's item list.
// tests/item-filters-fixtures.json is shared with the Android ItemFiltersTest. Rebuild it with UPDATE_FIXTURES=1.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];
const items = game => JSON.parse(text(`app/src/main/assets/data/items/${game}_items.json`)).items;
const src = text('docs/shops.js');
const ctx = vm.createContext({});
vm.runInContext(`${src.slice(src.indexOf('const ItemFilters'))}\nglobalThis.ItemFilters = ItemFilters;`, ctx);
const { ItemFilters } = ctx;
const plain = v => JSON.parse(JSON.stringify(v));

function summary(game) {
    const list = items(game);
    const c = ItemFilters.choices(list);
    const names = f => ItemFilters.apply(list, { ...ItemFilters.DEFAULTS, ...f }).map(i => i.name);
    return {
        equip: c.equip,
        sources: Object.fromEntries(c.sources.map(([k]) => [k, names({ source: k }).length])),
        topAttack: names({ category: 'Weapon', sort: 'attack' }).slice(0, 3),
        topDefense: names({ category: 'Armor', sort: 'defense' }).slice(0, 3),
        cheapest: names({ category: 'Consumable', sort: 'priceAsc' }).slice(0, 3),
        firstEquip: c.equip.length ? names({ equip: c.equip[0] }).length : 0
    };
}

const FIXTURES = path.join(ROOT, 'tests/item-filters-fixtures.json');
if (process.env.UPDATE_FIXTURES) fs.writeFileSync(FIXTURES, JSON.stringify(Object.fromEntries(GAMES.map(g => [g, summary(g)])), null, 1) + '\n');
const fixtures = JSON.parse(text('tests/item-filters-fixtures.json'));

test('who can equip comes from the item text', () => {
    const p5r = items('p5r');
    const ann = ItemFilters.apply(p5r, { ...ItemFilters.DEFAULTS, equip: 'Ann' });
    assert.ok(ann.length > 10 && ann.every(i => /For Ann\b/.test(`${i.effect} ${i.description}`)));
});

test('sorting by attack and price', () => {
    const list = items('p4g');
    const weapons = ItemFilters.apply(list, { ...ItemFilters.DEFAULTS, category: 'Weapon', sort: 'attack' });
    const atk = weapons.map(i => Number(i.attack) || 0);
    assert.deepEqual(atk, [...atk].sort((a, b) => b - a));
    const cheap = ItemFilters.apply(list, { ...ItemFilters.DEFAULTS, sort: 'priceAsc' }).filter(i => /¥/.test(i.price || ''));
    const prices = cheap.map(i => Number(i.price.match(/¥([\d,]+)/)[1].replace(/,/g, '')));
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
});

test('every game offers how-to-get-it choices', () => {
    for (const game of GAMES) assert.ok(ItemFilters.choices(items(game)).sources.length >= 4, game);
});

test('item filter summary matches the shared fixture', () => {
    for (const game of GAMES) assert.deepEqual(plain(summary(game)), fixtures[game], game);
});
