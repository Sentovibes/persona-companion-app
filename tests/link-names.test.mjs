// The server's table of link characters says the same as the website's. Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { LINK_CHARACTERS } from '../platform/core/src/link-characters.js';

const app = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/app.js'), 'utf8').replace(/\r\n/g, '\n');
const at = app.indexOf('function getSlCharacterName');
const pictureAt = app.indexOf('const TEAM_LINKS');
const ctx = vm.createContext({ S: { settings: { p3pProtagonist: 'MALE' } } });
vm.runInContext(app.slice(pictureAt, app.indexOf('\n}\n', pictureAt) + 2), ctx);
vm.runInContext(app.slice(at, app.indexOf('\n}\n', at) + 2), ctx);

test('link characters match the website', () => {
    for (const [game, links] of Object.entries(LINK_CHARACTERS)) {
        assert.ok(Object.keys(links).length > 19, game);
        for (const [arcana, name] of Object.entries(links)) assert.equal(name, ctx.getSlCharacterName(game, arcana), `${game} ${arcana}`);
    }
});

test('every link has a picture, and every picture is used', () => {
    const docs = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/');
    const files = { p3fes: 'p3fes', p3p: 'p3p_male', p3p_femc: 'p3p_femc', p3r: 'p3r', p4: 'p4+p4g', p4g: 'p4+p4g', p5: 'p5+p5r', p5r: 'p5+p5r' };
    const used = new Set();
    for (const [id, file] of Object.entries(files)) {
        const game = id.split('_')[0];
        ctx.S.settings.p3pProtagonist = id === 'p3p_femc' ? 'FEMC' : 'MALE';
        for (const arcana of Object.keys(JSON.parse(fs.readFileSync(`${docs}data/social-links/${file}_social_links.json`, 'utf8').replace(/^\uFEFF/, '')))) {
            if (arcana.startsWith('EXTRA:')) continue;
            const picture = ctx.getLinkImageFilename(game, ctx.getSlCharacterName(game, arcana));
            assert.ok(fs.existsSync(docs + picture), `${id} ${arcana}: ${picture}`);
            used.add(picture.replace('assets/images/links/', ''));
        }
    }
    const all = fs.readdirSync(docs + 'assets/images/links', { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.webp'));
    assert.deepEqual(all.filter(f => !used.has(f)), []);
    ctx.S.settings.p3pProtagonist = 'FEMC';
    assert.match(ctx.getLinkImageFilename('p3p', 'SEES'), /p3\/protagonist_female\.webp$/);
    assert.match(ctx.getLinkImageFilename('p3fes', 'SEES'), /p3\/protagonist\.webp$/);
    // Who "Maya" is stays a secret
    assert.match(ctx.getLinkImageFilename('p3p', 'Maya'), /links\/p3\/maya\.webp$/);
    ctx.S.settings.p3pProtagonist = 'MALE';
    for (const game of ['p3fes', 'p3p', 'p3r']) assert.equal(ctx.getSlCharacterName(game, 'Hermit'), 'Maya');
});
