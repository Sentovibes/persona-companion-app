import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const DOCS = 'docs/data/enemies/';
const COPIES = ['app/src/main/assets/data/enemies/', 'harmonyos-watch/entry/src/main/resources/rawfile/data/enemies/'];
const GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];
const read = path => readFileSync(new URL(path, root));
const load = path => JSON.parse(read(path).toString('utf8').replace(/^\uFEFF/, ''));
const bosses = game => load(`${DOCS}${game}_enemies.json`).filter(e => e.isBoss || e.isMiniBoss);
const withParts = e => [e, ...(e.parts || []), ...(e.phases || [])];

for (const game of GAMES) {
    test(`${game} enemies match in every copy`, t => {
        const file = `${game}_enemies.json`;
        const web = read(DOCS + file);
        for (const dir of COPIES) {
            let copy;
            try { copy = read(dir + file); } catch { t.diagnostic(`${dir}${file} is not bundled`); continue; }
            assert.ok(web.equals(copy), `${dir}${file} differs from ${DOCS}${file}`);
        }
    });
}

for (const game of ['p5', 'p5r']) {
    test(`${game} bosses list real skills`, () => {
        const generic = new Set(['attack', 'megido']);
        for (const boss of bosses(game)) for (const unit of withParts(boss)) {
            const skills = unit.skills || [];
            assert.ok(!skills.length || skills.some(s => !generic.has(s.toLowerCase())), `${boss.name} / ${unit.name}: ${skills}`);
            assert.equal(new Set(skills).size, skills.length, `${boss.name} / ${unit.name} repeats a skill`);
        }
    });

    test(`${game} boss skills use the skill page spelling`, () => {
        const key = s => s.toLowerCase().replace(/judgment/g, 'judgement').replace(/[^a-z0-9]/g, '');
        const pages = new Map(Object.values(load(`docs/data/skills/${game}_skills.json`)).map(s => [key(s.name), s.name]));
        for (const boss of bosses(game)) for (const unit of withParts(boss)) for (const skill of unit.skills || []) {
            assert.equal(skill, pages.get(key(skill)) || skill, `${boss.name} / ${unit.name}`);
        }
    });
}

const WATCH = 'harmonyos-watch/entry/src/main/resources/rawfile/data/';
for (const dir of ['social-links', 'classroom']) {
    test(`watch ${dir} data matches the web copy`, () => {
        for (const name of readdirSync(new URL(WATCH + dir, root))) {
            assert.ok(read(`docs/data/${dir}/${name}`).equals(read(`${WATCH}${dir}/${name}`)), `${WATCH}${dir}/${name} differs from docs/data/${dir}/${name}`);
        }
    });
}
