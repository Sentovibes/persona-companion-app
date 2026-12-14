// Weapon shops and trades, checked against every game's item list. Run with: node --test tests/*.test.mjs
// tests/shops-fixtures.json is shared with the Android test (ShopsTest.kt). Rebuild it with UPDATE_FIXTURES=1.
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

const ctx = vm.createContext({});
vm.runInContext(`${text('docs/shops.js').split('/* ── Items screen')[0]}\nglobalThis.Shops = Shops;`, ctx);
const { Shops } = ctx;
const plain = v => JSON.parse(JSON.stringify(v));

/* Small, stable summary both platforms must produce */
function summary(game) {
    const list = items(game);
    const uses = Shops.uses(game, list);
    return {
        shops: Shops.guide(game, list).map(s => ({
            title: s.title,
            groups: s.groups.map(g => [g.title, g.entries.length]),
            first: s.groups.map(g => {
                const e = g.entries[0];
                return [e.item.name, e.needs.map(n => `${n.name} x${n.count}`).join(', '), e.note];
            })
        })),
        uses: Object.keys(uses).length,
        usesSample: Object.keys(uses).sort().slice(0, 3).map(k => [k, uses[k].map(u => `${u.shop}: ${u.count} for ${u.item}`)])
    };
}

const FIXTURES = path.join(ROOT, 'tests/shops-fixtures.json');
if (process.env.UPDATE_FIXTURES) {
    fs.writeFileSync(FIXTURES, JSON.stringify(Object.fromEntries(GAMES.map(g => [g, summary(g)])), null, 1) + '\n');
}
const fixtures = JSON.parse(text('tests/shops-fixtures.json'));

test('every game has its weapon shop', () => {
    const titles = Object.fromEntries(GAMES.map(g => [g, Shops.guide(g, items(g)).map(s => s.title)]));
    assert.deepEqual(plain(titles), {
        p3fes: ['Police Station', 'Be Blue V', 'Shinshoudo Antiques'], p3p: ['Police Station', 'Shinshoudo Antiques'], p3r: ['Police Station', 'Mayoido Antiques'],
        p4: ['Daidara Metalworks', 'Riverbed fishing trade'], p4g: ['Daidara Metalworks', 'Shiroku Pub'],
        p5: ['Untouchable'], p5r: ['Untouchable']
    });
});

test('every trade lists materials that exist in that game', () => {
    for (const game of ['p3fes', 'p3p', 'p3r', 'p4', 'p4g']) {
        const list = items(game), names = new Set(list.map(i => i.name));
        const trades = ['Daidara Metalworks', 'Shiroku Pub', 'Riverbed fishing trade', 'Shinshoudo Antiques', 'Mayoido Antiques'];
        for (const shop of Shops.guide(game, list).filter(s => trades.includes(s.title))) {
            const entries = shop.groups.flatMap(g => g.entries);
            // Starter gear such as Hunting Nata is sold outright and sits in its own group
            for (const g of shop.groups) assert.equal(g.entries.every(e => e.needs.length > 0), g.title !== 'No material needed', `${game} ${shop.title}: ${g.title}`);
            // Aura Dog Suit's P3R trade is garbled in the source ("Wisdom King's Locks Diamond x10") and is left for a human
            for (const n of entries.flatMap(e => e.needs)) assert.ok(names.has(n.name) || n.name === "Wisdom King's Locks Diamond", `${game}: ${n.name} is not an item`);
        }
    }
});

test('Daidara: selling materials unlocks gear, and each material says what it unlocks', () => {
    const list = items('p4g');
    const daidara = Shops.guide('p4g', list).find(s => s.title === 'Daidara Metalworks');
    const feather = daidara.groups.flatMap(g => g.entries).find(e => e.item.name === 'Black Feather');
    assert.deepEqual(plain(feather.needs.map(n => [n.name, n.count])), [['Black Signature', 6]]);
    assert.match(feather.needs[0].from, /Dropped by/);
    const uses = Shops.uses('p4g', list);
    assert.deepEqual(plain(uses['Black Signature']), [{ item: 'Black Feather', count: 6, shop: 'Daidara Metalworks' }]);
    assert.ok(uses['Guard Stationery'], 'the Guard Stationery typo is fixed');
});

test('date, level and Palace groups are in game order', () => {
    const groups = (game, shop = 0) => plain(Shops.guide(game, items(game))[shop].groups.map(g => g.title));
    const p5r = groups('p5r');
    assert.deepEqual(p5r.slice(0, 7), ["Kamoshida's Palace", "Madarame's Palace", "Kaneshiro's Palace", "Futaba's Palace", "Okumura's Palace", "Niijima's Palace", "Shido's Palace"]);
    const dates = groups('p3r').filter(t => t.startsWith('From '));
    const order = t => { const [m, d] = t.slice(5).split('/').map(Number); return ((m + 8) % 12) * 100 + d; };
    assert.deepEqual(dates, [...dates].sort((a, b) => order(a) - order(b)));
    assert.equal(dates[0].startsWith('From 4/') || dates[0].startsWith('From 5/'), true);
    const levels = groups('p3p').filter(t => t.startsWith('Level ')).map(t => Number(t.slice(6)));
    assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
});

test('shop summary matches the shared fixture', () => {
    for (const game of GAMES) assert.deepEqual(plain(summary(game)), fixtures[game], game);
});

test('Episode Aigis trades replace main-story items only in Aigis mode', () => {
    const main = items('p3r');
    const aigis = JSON.parse(text('app/src/main/assets/data/items/p3r_aigis_items.json')).items.map(it => ({ ...it, episodeAigis: true }));
    assert.equal(text('app/src/main/assets/data/items/p3r_aigis_items.json'), text('docs/data/items/p3r_aigis_items.json'));
    const all = main.concat(aigis);
    assert.equal(Shops.forStory(all, false).length, main.length);
    const story = Shops.forStory(all, true);
    const overlap = aigis.filter(a => main.some(m => m.name === a.name)).length;
    assert.equal(story.length, main.length - overlap + aigis.length);
    assert.equal(new Set(story.map(it => it.name)).size, new Set(all.map(it => it.name)).size);
    assert.ok(story.find(it => it.name === 'Metatronius').episodeAigis);
    const guide = plain(Shops.guide('p3r', aigis));
    assert.deepEqual(guide.map(s => s.title), ['Police Station', 'Mayoido Antiques']);
    assert.equal(guide.reduce((n, s) => n + s.groups.reduce((m, g) => m + g.entries.length, 0), 0), aigis.length);
});
