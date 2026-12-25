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
const ctx = vm.createContext({ S: { settings: { p3pProtagonist: 'MALE' } } });
vm.runInContext(app.slice(at, app.indexOf('\n}\n', at) + 2), ctx);

test('link characters match the website', () => {
    for (const [game, links] of Object.entries(LINK_CHARACTERS)) {
        assert.ok(Object.keys(links).length > 19, game);
        for (const [arcana, name] of Object.entries(links)) assert.equal(name, ctx.getSlCharacterName(game, arcana), `${game} ${arcana}`);
    }
});
