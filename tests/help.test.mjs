// The Help page (data/guides/faq.json), shared by the app and the website. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = p => fs.readFileSync(path.join(root, p), 'utf8');
const files = (dir, ext) => fs.readdirSync(path.join(root, dir), { recursive: true }).filter(f => f.endsWith(ext)).map(f => text(path.join(dir, f))).join('\n');
const help = JSON.parse(text('docs/data/guides/faq.json'));
const questions = help.groups.flatMap(g => g.questions);

test('the app and the website share the same answers', () => {
    assert.equal(text('app/src/main/assets/data/guides/faq.json'), text('docs/data/guides/faq.json'));
});

test('every question has an answer', () => {
    assert.equal(new Set(questions.map(q => q.q)).size, questions.length);
    for (const q of questions) {
        assert.ok(q.q.trim() && (q.a.length || q.rows?.length), q.q);
        (q.rows || []).forEach(r => assert.ok(r.length === 2 && r.every(x => x.trim()), q.q));
    }
});

test('every stat of every game is explained', () => {
    const names = n => questions.find(q => q.q.endsWith(`Persona ${n}?`)).rows.map(r => r[0]);
    assert.deepEqual(names(3), ['Academics', 'Charm', 'Courage']);
    assert.deepEqual(names(4), ['Knowledge', 'Courage', 'Diligence', 'Understanding', 'Expression']);
    assert.deepEqual(names(5), ['Knowledge', 'Guts', 'Proficiency', 'Kindness', 'Charm']);
});

test('buttons named in an answer exist under that name', () => {
    const app = files('app/src/main/java', '.kt');
    const web = ['app.js', 'planner.js', 'today-plan.js', 'playthroughs.js', 'social-stats.js', 'index.html'].map(f => text(`docs/${f}`)).join('\n').replaceAll('&amp;', '&');
    const named = list => list.flatMap(a => [...a.matchAll(/“([^”]+)”/g)].map(m => m[1]));
    for (const q of questions) {
        named(q.a).forEach(n => assert.ok(app.includes(`"${n}"`), `${q.q}: no “${n}” in the app`));
        named(q.web || q.a).forEach(n => assert.ok(web.includes(n), `${q.q}: no “${n}” on the website`));
    }
});
