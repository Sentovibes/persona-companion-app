// Party guide (data/guides/teammates.json), checked against each game's skill list. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, '');
const data = JSON.parse(text('docs/data/guides/teammates.json'));
// Real in-game skills missing from the app's skill lists
const EXTRA_SKILLS = { p5r: ['Laevateinn', 'Brave Step', 'Ultimate Support'] };
const skillNames = game => new Set([...(EXTRA_SKILLS[game] || []), ... Object.values(JSON.parse(text(`docs/data/skills/${game}_skills.json`))).map(s => s.name)]);

test('app and web copies of the party guide match', () => {
    assert.equal(text('app/src/main/assets/data/guides/teammates.json'), text('docs/data/guides/teammates.json'));
});

test('every party skill exists in its game and builds use only learnable skills', () => {
    for (const [game, guide] of Object.entries(data)) {
        const known = skillNames(game);
        for (const m of guide.members || []) {
            const learns = new Set((m.skills || []).map(s => s.name));
            for (const s of learns) assert.ok(known.has(s), `${game} ${m.name}: ${s}`);
            const keep = m.build?.keep || [];
            // Navigators' abilities don't use the 8 battle-skill slots
            if (m.role !== 'Navigator') assert.ok(keep.length <= 8, `${game} ${m.name}: ${keep.length} skills kept`);
            assert.equal(new Set(keep).size, keep.length, `${game} ${m.name}: duplicate kept skill`);
            for (const s of [...keep, ...(m.build?.forget || [])]) assert.ok(learns.has(s), `${game} ${m.name}: ${s}`);
            if (m.joins != null) assert.match(m.joins, /^\d{1,2}\/\d{1,2}$/, `${game} ${m.name}`);
            assert.equal(typeof m.spoiler, 'boolean', `${game} ${m.name}`);
        }
    }
});

test('the party guide carries no links', () => {
    assert.doesNotMatch(JSON.stringify(data), /https?:\/\//);
});
