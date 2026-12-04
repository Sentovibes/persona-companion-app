// Item lists for every game: skill cards, prices, acquisition lines and the app/docs copies.
// Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const json = p => JSON.parse(read(p).replace(/^﻿/, ''));
const GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];
const items = game => json(`app/src/main/assets/data/items/${game}_items.json`).items;
const skills = game => new Map(Object.values(json(`app/src/main/assets/data/skills/${game}_skills.json`)).map(s => [s.name, s]));
const lines = item => String(item.location || '').split('\n');

/* Known gaps the data alone cannot settle. Each one needs a human check against the game. */
const CARD_NOT_A_SKILL = {
    p3p: ['Maragilao', 'Phys Boost'],      // not in p3p_skills.json
    p5: ['Blank Card', 'Oni-Kagura'],      // Blank Card is not a skill; skill file says "Oni Kagura", personas.json item says "Oni-Kagura"
    p5r: ['Blank Card', 'Oni-Kagura']
};
const CARD_ELEMENT_UNSETTLED = { p5r: ['Dream Needle'] }; // skill file: element Phys, description "Gun damage"
const BAD_YEN = { p3fes: ['Holy Shoes', 'Shoes of Bane'] }; // "¥1680,000" and "¥150,00": intended amount unknown
const ODD_REQUIRES = { p3r: ['Alluring Armor', 'Battle Panties', 'Sexy Armor', 'Tuxedo (Akihiko)', 'Tuxedo (Junpei)', 'Tuxedo (Shinjiro)', "Gaea's Grace", 'Onimaru Kunitsuna'] }; // "Requires 3 Twilight Fragments"
const ODD_SHOP_LINE = { p4: ['Bait', 'Bead Chain'] }; // "Riverbed – Trade ..." with an en dash

/* Prefixes docs/shops.js and utils/Shops.kt read */
const SHOP_PREFIXES = ['Police Station', 'Be Blue V', 'Daidara Metalworks', 'Shiroku Pub', 'Riverbed - Trade', 'Untouchable'];
const TRADE_GAMES = ['p4', 'p4g'];

/* "Requires A x1, B x2"; P5 crafting writes "Requires A x1 + B x2" */
function requires(game, line) {
    const sep = game === 'p5' ? /, | \+ / : /, /;
    const parts = line.slice('Requires '.length).split(sep).map(p => p.match(/^(.+?) x(\d+)$/));
    return parts.every(Boolean) ? parts.map(m => ({ name: m[1], count: Number(m[2]) })) : null;
}

test('skill cards teach a skill from that game, with its element', () => {
    for (const game of GAMES) {
        const cards = items(game).filter(i => i.category === 'Skill Card');
        if (game === 'p3fes' || game === 'p4') { assert.equal(cards.length, 0, `${game} has no skill cards`); continue; }
        assert.ok(cards.length > 100, `${game}: skill cards missing`);
        const known = skills(game);
        for (const card of cards) {
            const skill = known.get(card.name);
            if ((CARD_NOT_A_SKILL[game] || []).includes(card.name)) { assert.equal(skill, undefined, `${game}: ${card.name} is now a skill, drop the exception`); continue; }
            assert.ok(skill, `${game}: skill card ${card.name} is not in ${game}_skills.json`);
            if ((CARD_ELEMENT_UNSETTLED[game] || []).includes(card.name)) continue;
            const want = `Teaches ${card.name} (${skill.element})`;
            assert.ok(card.description === want || card.description.startsWith(want + '.'), `${game}: ${card.name} description "${card.description}" should start "${want}"`);
        }
    }
});

test('names are set, unique per category, and every item says something', () => {
    for (const game of GAMES) {
        const seen = new Set();
        for (const item of items(game)) {
            assert.ok(item.name && item.name === item.name.trim(), `${game}: bad name ${JSON.stringify(item.name)}`);
            const key = `${item.name}|${item.category}`;
            assert.ok(!seen.has(key), `${game}: ${item.name} (${item.category}) listed twice`);
            seen.add(key);
            assert.ok(String(item.effect || '').trim() || String(item.description || '').trim(), `${game}: ${item.name} has no effect or description`);
        }
    }
});

test('yen prices are written as ¥12,000', () => {
    for (const game of GAMES) {
        for (const item of items(game)) {
            for (const field of ['price', 'sellPrice']) {
                const value = item[field];
                assert.equal(typeof value, 'string', `${game}: ${item.name} ${field}`);
                if ((BAD_YEN[game] || []).includes(item.name)) continue;
                // Several sources are joined with " / "; materials with ", "
                for (const token of value.split(/ \/ |, /)) {
                    if (token.startsWith('¥')) assert.match(token, /^¥\d{1,3}(,\d{3})*( \(discounted\))?$/, `${game}: ${item.name} ${field} "${value}"`);
                    assert.doesNotMatch(token, /^[\d,]+$/, `${game}: ${item.name} ${field} "${value}" has no unit`);
                }
            }
        }
    }
});

test('acquisition lines are one source per line', () => {
    for (const game of GAMES) {
        for (const item of items(game)) {
            assert.equal(typeof item.location, 'string', `${game}: ${item.name}`);
            if (!item.location) continue;
            assert.ok(!item.location.includes('|'), `${game}: ${item.name} uses | separators`);
            const all = lines(item);
            assert.equal(new Set(all).size, all.length, `${game}: ${item.name} repeats a line`);
            for (const line of all) {
                assert.ok(line && line === line.trim() && line !== '-', `${game}: ${item.name} has line ${JSON.stringify(line)}`);
                if (line.startsWith('Requires ') && !(ODD_REQUIRES[game] || []).includes(item.name)) {
                    assert.ok(requires(game, line), `${game}: ${item.name} "${line}" is not "Requires A x1, B x2"`);
                    if (TRADE_GAMES.includes(game)) assert.ok(!line.includes(' + '), `${game}: ${item.name} "${line}"`);
                }
                // A line that looks like a shop line must use the exact prefix the shop guide reads
                const loose = s => s.toLowerCase().replace(/[\s\-–—]+/g, ' ');
                for (const prefix of SHOP_PREFIXES) {
                    if (loose(line).startsWith(loose(prefix)) && !line.startsWith(prefix)) {
                        assert.ok((ODD_SHOP_LINE[game] || []).includes(item.name), `${game}: ${item.name} "${line}" should start "${prefix}"`);
                    }
                }
            }
        }
    }
});

test('materials in Requires lines are items in that game', () => {
    for (const game of GAMES) {
        const list = items(game), names = new Set(list.map(i => i.name));
        for (const item of list) {
            for (const line of lines(item).filter(l => l.startsWith('Requires '))) {
                for (const need of requires(game, line) || []) assert.ok(names.has(need.name), `${game}: ${item.name} needs ${need.name}, which is not an item`);
            }
        }
    }
});

test('app and docs copies of each item list are identical', () => {
    for (const game of GAMES) {
        const app = read(`app/src/main/assets/data/items/${game}_items.json`);
        const docs = read(`docs/data/items/${game}_items.json`);
        assert.ok(app === docs, `${game}: app/ and docs/ item lists differ`);
    }
});
