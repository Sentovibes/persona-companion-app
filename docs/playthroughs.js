/* Playthrough slots and New Game+ reset. Mirrors Playthroughs.kt on Android.
   The active slot's progress stays in the app's own storage keys. Other slots are kept here as snapshots.
   Loaded after planner.js and shares its state object S. */

/* ── Slot logic ────────────────────────────────────────────────────────────── */
const Playthroughs = (() => {
    const MAX_SLOTS = 5;
    const MAX_NAME = 30;
    const MAIN = 'main'; // The slot every existing user already has, with the same id on every device
    const MAIN_NAME = 'Playthrough 1';
    const GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];
    const SLOT_ID = /^[a-z0-9]{1,24}$/;
    const SERIES_PREFIX = /^p[345]_(?=(?:p3fes|p3p|p3r|p4g|p4|p5r|p5)_)/;
    const LISTS = ['ownedPersonas', 'requestKeys', 'pinnedSocialLinks', 'maxedSocialLinks', 'completedDayTasks', 'dungeonSteps'];
    /* Names with a number: link ranks, and social stats by their level. Everyone starts at level 1, so only higher ones are kept. */
    const MAPS = ['socialLinkRanks', 'socialStats'];
    const STATS = {
        p3: ['Academics', 'Charm', 'Courage'],
        p4: ['Knowledge', 'Courage', 'Diligence', 'Understanding', 'Expression'],
        p5: ['Knowledge', 'Guts', 'Proficiency', 'Kindness', 'Charm']
    };
    const topLevel = game => game.startsWith('p3') ? 6 : 5;
    const GOOD = {
        socialLinkRanks: (key, v) => v >= 1 && v <= 10,
        socialStats: (key, v, game) => v >= 2 && v <= topLevel(game) && STATS[game.slice(0, 2)].includes(key.slice(game.length + 1))
    };
    const uniq = list => [...new Set(list)];
    const arr = v => Array.isArray(v) ? v : [];
    const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};

    function gameOfKey(key) {
        const m = /^(p3fes|p3p|p3r|p4g|p4|p5r|p5)[_|]/.exec(key);
        return m ? m[1] : null;
    }

    // Registered Personas are stored as p5r_Name or p5_p5r_Name
    const gameOfPersona = key => gameOfKey(key.replace(SERIES_PREFIX, ''));

    const OWNER = {
        ownedPersonas: gameOfPersona, requestKeys: gameOfKey, pinnedSocialLinks: gameOfKey,
        maxedSocialLinks: gameOfKey, completedDayTasks: gameOfKey, dungeonSteps: gameOfKey
    };

    function emptyProgress() {
        return { ownedPersonas: [], requestKeys: [], pinnedSocialLinks: [], maxedSocialLinks: [], socialLinkRanks: {}, socialStats: {}, completedDayTasks: [], dungeonSteps: [], currentDay: null };
    }

    /* Keeps only plain values that belong to this game. */
    function cleanProgress(raw, game) {
        const src = obj(raw);
        const out = emptyProgress();
        LISTS.forEach(f => { out[f] = uniq(arr(src[f]).filter(v => isPlainText(v) && OWNER[f](v) === game)); });
        MAPS.forEach(f => Object.entries(obj(src[f])).forEach(([key, v]) => {
            if (isPlainText(key) && gameOfKey(key) === game && Number.isInteger(v) && GOOD[f](key, v, game)) out[f][key] = v;
        }));
        out.completedDayTasks = uniq(out.completedDayTasks.map(DayPlanner.migrateDayKey));
        out.currentDay = typeof src.currentDay === 'string' ? DayPlanner.normalize(src.currentDay) : null;
        return out;
    }

    /* Live data uses the same fields for all games at once, with currentDays instead of currentDay. */
    function capture(live, game) {
        const out = emptyProgress();
        LISTS.forEach(f => { out[f] = live[f].filter(v => OWNER[f](v) === game); });
        MAPS.forEach(f => Object.entries(live[f]).forEach(([k, v]) => { if (gameOfKey(k) === game) out[f][k] = v; }));
        const day = live.currentDays[game];
        out.currentDay = typeof day === 'string' ? DayPlanner.normalize(day) : null;
        return out;
    }

    function replace(live, game, progress) {
        const out = {};
        LISTS.forEach(f => { out[f] = uniq([...live[f].filter(v => OWNER[f](v) !== game), ...progress[f]]); });
        MAPS.forEach(f => { out[f] = { ...Object.fromEntries(Object.entries(live[f]).filter(([k]) => gameOfKey(k) !== game)), ...progress[f] }; });
        out.currentDays = { ...live.currentDays };
        if (progress.currentDay) out.currentDays[game] = progress.currentDay; else delete out.currentDays[game];
        return out;
    }

    /* What a new run takes over from an earlier one. */
    function carry(progress, { stats, personas }) {
        return { ...emptyProgress(), ownedPersonas: personas ? [...progress.ownedPersonas] : [], socialStats: stats ? { ...progress.socialStats } : {} };
    }

    const canCarry = p => p.ownedPersonas.length > 0 || Object.keys(p.socialStats).length > 0;

    /* "Knowledge 3, Guts 4". Stats still at level 1 are left out. */
    const statsText = (p, game) => STATS[game.slice(0, 2)].filter(s => p.socialStats[`${game}_${s}`]).map(s => `${s} ${p.socialStats[`${game}_${s}`]}`).join(', ');

    function isEmpty(p) {
        return LISTS.every(f => !p[f].length) && MAPS.every(f => !Object.keys(p[f]).length) && !p.currentDay;
    }

    /* Adds two sets of progress together. Nothing is lowered or removed. */
    function merge(a, b) {
        const out = emptyProgress();
        LISTS.forEach(f => { out[f] = uniq([...a[f], ...b[f]]); });
        // p5_p5r_Name and p5r_Name are the same Persona
        out.ownedPersonas = uniq(out.ownedPersonas.map(k => k.replace(SERIES_PREFIX, '')));
        MAPS.forEach(f => [a, b].forEach(p => Object.entries(p[f]).forEach(([k, v]) => {
            out[f][k] = Math.max(v, out[f][k] || 0);
        })));
        const topRanks = Object.keys(out.socialLinkRanks).filter(k => out.socialLinkRanks[k] === 10);
        out.maxedSocialLinks = uniq([...out.maxedSocialLinks, ...topRanks]);
        out.pinnedSocialLinks = out.pinnedSocialLinks.filter(k => !out.maxedSocialLinks.includes(k));
        const at = d => DayPlanner.ordinal(d) ?? -1;
        out.currentDay = at(b.currentDay) > at(a.currentDay) ? b.currentDay : a.currentDay;
        return out;
    }

    function counts(p) {
        const requests = p.requestKeys.filter(k => !k.includes('_quest_')).length;
        return {
            personas: p.ownedPersonas.length,
            requests,
            quests: p.requestKeys.length - requests,
            links: new Set([...Object.keys(p.socialLinkRanks), ...p.maxedSocialLinks]).size,
            pinned: p.pinnedSocialLinks.length,
            days: p.completedDayTasks.length,
            dungeonAreas: p.dungeonSteps.length,
            stats: Object.keys(p.socialStats).length
        };
    }

    function summary(p, linkWord) {
        const c = counts(p);
        const part = (n, one, many) => n ? [`${n} ${n === 1 ? one : many}`] : [];
        return [
            ...part(c.personas, 'Persona registered', 'Personas registered'),
            ...part(c.requests, 'request done', 'requests done'),
            ...part(c.links, `${linkWord} started`, `${linkWord}s started`),
            ...part(c.days, 'day done', 'days done'),
            ...part(c.dungeonAreas, 'dungeon area done', 'dungeon areas done'),
            ...(c.stats ? ['social stats set'] : [])
        ].join(', ').replace(/^s/, 'S') || 'No progress yet';
    }

    /* ── Slot records ── */
    const newRecord = () => ({ active: MAIN, slots: [{ id: MAIN, name: MAIN_NAME }] });
    const slotOf = (record, id) => record.slots.find(s => s.id === id) || null;
    const setSlot = (record, slot) => ({ ...record, slots: record.slots.map(s => s.id === slot.id ? slot : s) });
    const cleanName = name => isPlainText(name, 200) ? name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME).trim() : null;

    /* How many times a slot was restarted (New Game+) or put back. Without it, a sync or an old backup would fill
       the new run back in with the progress of the run before it. */
    const cleanRun = v => Number.isInteger(v) && v > 0 ? Math.min(v, 9999) : 0;
    const runOf = slot => slot.run || 0;

    function cleanRecord(raw, game) {
        const src = obj(raw);
        const slots = [];
        arr(src.slots).forEach(s => {
            if (!s || typeof s.id !== 'string' || !SLOT_ID.test(s.id) || slots.length >= MAX_SLOTS || slots.some(x => x.id === s.id)) return;
            const slot = { id: s.id, name: cleanName(s.name) || `Playthrough ${slots.length + 1}` };
            if (s.progress) slot.progress = cleanProgress(s.progress, game);
            if (s.undo) slot.undo = cleanProgress(s.undo, game);
            if (cleanRun(s.run)) slot.run = cleanRun(s.run);
            slots.push(slot);
        });
        if (!slots.length) return null;
        const record = { active: slots.some(s => s.id === src.active) ? src.active : slots[0].id, slots };
        const p = obj(src.pending);
        if (p.progress && slots.some(s => s.id === p.to)) {
            record.pending = { to: p.to, progress: cleanProgress(p.progress, game), clearUndo: p.clearUndo === true };
        }
        return record;
    }

    function nextName(record) {
        for (let n = 1; ; n++) if (!record.slots.some(s => s.name === `Playthrough ${n}`)) return `Playthrough ${n}`;
    }

    /* `current` is the live progress, which the active slot does not hold itself. */
    const progressOf = (record, id, current) => id === record.active ? current : slotOf(record, id)?.progress || emptyProgress();

    function add(record, id, name, progress = emptyProgress()) {
        if (record.slots.length >= MAX_SLOTS || slotOf(record, id)) return null;
        return { ...record, slots: [...record.slots, { id, name: cleanName(name) || nextName(record), progress }] };
    }

    function rename(record, id, name) {
        const slot = slotOf(record, id), clean = cleanName(name);
        return slot && clean ? setSlot(record, { ...slot, name: clean }) : null;
    }

    function remove(record, id) {
        if (id === record.active || !slotOf(record, id)) return null;
        return { ...record, slots: record.slots.filter(s => s.id !== id) };
    }

    /* These return a record with a pending change. It is saved first, then its progress is written to live
       storage, then finish() is saved. Repeating those steps is harmless. */
    function beginSwitch(record, id, current) {
        const to = slotOf(record, id);
        if (!to || id === record.active) return null;
        const saved = setSlot(record, { ...slotOf(record, record.active), progress: current });
        return { ...saved, pending: { to: id, progress: to.progress || emptyProgress(), clearUndo: false } };
    }

    /* what: { from, stats, personas }. `from` is the slot to carry over from, and that slot stays as it is. */
    function beginReset(record, current, what) {
        const slot = slotOf(record, record.active);
        const saved = setSlot(record, { ...slot, undo: current, run: cleanRun(runOf(slot) + 1) });
        return { ...saved, pending: { to: record.active, progress: carry(progressOf(record, what.from || record.active, current), what), clearUndo: false } };
    }

    function beginUndo(record) {
        const slot = slotOf(record, record.active);
        if (!slot.undo) return null;
        const saved = setSlot(record, { ...slot, run: cleanRun(runOf(slot) + 1) });
        return { ...saved, pending: { to: record.active, progress: slot.undo, clearUndo: true } };
    }

    function finish(record) {
        const { pending, ...rest } = record;
        if (!pending) return record;
        const slot = { ...slotOf(record, pending.to) };
        delete slot.progress;
        if (pending.clearUndo) delete slot.undo;
        return { ...setSlot(rest, slot), active: pending.to };
    }

    /* The older copy of a restarted slot is the run that undo goes back to, so nothing it had is lost. */
    const olderIntoUndo = (newer, older, progress) =>
        newer.undo && runOf(newer) - runOf(older) === 1 ? merge(newer.undo, progress) : newer.undo;

    /* Merges a backup's slots into this device. Existing slots are never removed, and are lowered only when the
       backup holds a later run of the same slot (New Game+ on another device).
       sameActive is false when the backup's current progress belongs in a slot, or a run, that is not active here.
       replaced is true when the active slot moved to that later run. */
    function mergeBackup(device, file, current) {
        const only = device.slots[0];
        if (device.slots.length === 1 && only.id === MAIN && only.name === MAIN_NAME && !only.undo && !only.run && isEmpty(current)) {
            const progress = slotOf(file, file.active).progress || emptyProgress();
            return { record: { ...file, pending: { to: file.active, progress, clearUndo: false } }, sameActive: true, replaced: false, skipped: [] };
        }
        let record = device, live = null, sameRun = true, replaced = false;
        const skipped = [];
        file.slots.forEach(s => {
            const mine = slotOf(record, s.id), progress = s.progress || emptyProgress();
            if (!mine) {
                if (record.slots.length >= MAX_SLOTS) { skipped.push(s.name); return; }
                let name = s.name;
                for (let n = 2; record.slots.some(x => x.name === name); n++) name = `${s.name.slice(0, MAX_NAME - 3).trim()} ${n}`;
                record = { ...record, slots: [...record.slots, { ...s, name, progress }] };
                return;
            }
            const active = s.id === record.active;
            const here = active ? current : mine.progress || emptyProgress();
            const { undo: _, ...next } = mine;
            let undo, result;
            if (runOf(s) === runOf(mine)) {
                undo = mine.undo || s.undo;
                result = merge(here, progress);
            } else if (runOf(s) > runOf(mine)) {
                undo = olderIntoUndo(s, mine, here);
                result = progress;
                next.run = s.run;
                if (active) replaced = true;
            } else {
                undo = olderIntoUndo(mine, s, progress);
                result = here;
            }
            if (undo) next.undo = undo;
            if (active) {
                live = result;
                sameRun = runOf(s) === runOf(mine);
            } else {
                next.progress = result;
            }
            record = setSlot(record, next);
        });
        if (live) record = { ...record, pending: { to: record.active, progress: live, clearUndo: false } };
        return { record, sameActive: file.active === device.active && sameRun, replaced, skipped };
    }

    /* Takes `gone` out of the progress. A rank or date goes only when it still has that value. */
    function without(p, gone) {
        const out = { ...p };
        LISTS.forEach(f => { out[f] = p[f].filter(v => !gone[f].includes(v)); });
        out.ownedPersonas = p.ownedPersonas.filter(k => !gone.ownedPersonas.includes(k.replace(SERIES_PREFIX, '')));
        MAPS.forEach(f => { out[f] = Object.fromEntries(Object.entries(p[f]).filter(([k, v]) => gone[f][k] !== v)); });
        if (gone.currentDay && gone.currentDay === p.currentDay) out.currentDay = null;
        return out;
    }

    /* ── Backup format, shared with Android ── */
    function toBackup(p, game, pool) {
        const { requestKeys, ...rest } = p;
        const prefix = `${game}_req_`;
        return {
            ...rest,
            ownedPersonas: uniq(p.ownedPersonas.map(k => `${game.slice(0, 2)}_${k.replace(SERIES_PREFIX, '')}`)),
            completedRequests: requestKeys.filter(k => k.startsWith(prefix)).map(k => {
                const aigis = k.startsWith(`${prefix}aigis_`);
                const match = pool.find(r => requestKey(game, r) === k);
                const name = match ? match.name : k.slice(prefix.length + (aigis ? 'aigis_'.length : 0));
                return { gameId: game, name, isCompleted: true, episodeAigis: aigis };
            }),
            completedQuests: requestKeys.filter(k => k.startsWith(`${game}_quest_`))
        };
    }

    function fromBackup(raw, game, pool) {
        const src = obj(raw);
        const requestKeys = arr(src.completedQuests).filter(k => typeof k === 'string' && k.startsWith(`${game}_quest_`));
        arr(src.completedRequests).forEach(r => {
            if (!r || typeof r.name !== 'string' || r.isCompleted === false) return;
            const aigis = r.episodeAigis === true;
            const match = pool.find(x => !!x.aigis === aigis && (x.name === r.name || String(x.id) === r.name));
            requestKeys.push(requestKey(game, match || { name: r.name, aigis }));
        });
        const ownedPersonas = arr(src.ownedPersonas).filter(k => typeof k === 'string').map(k => k.replace(SERIES_PREFIX, ''));
        return cleanProgress({ ...src, requestKeys, ownedPersonas }, game);
    }

    function recordToBackup(record, current, game, pool) {
        return {
            active: record.active,
            slots: record.slots.map(s => ({
                id: s.id,
                name: s.name,
                progress: toBackup(s.id === record.active ? current : s.progress || emptyProgress(), game, pool),
                ...(s.undo ? { undo: toBackup(s.undo, game, pool) } : {}),
                ...(s.run ? { run: s.run } : {})
            }))
        };
    }

    function recordFromBackup(raw, game, pool) {
        const src = obj(raw);
        const slots = arr(src.slots).map(obj).slice(0, MAX_SLOTS).map(s => ({
            id: s.id,
            name: s.name,
            progress: fromBackup(s.progress, game, pool),
            ...(s.undo ? { undo: fromBackup(s.undo, game, pool) } : {}),
            run: s.run
        }));
        return cleanRecord({ active: src.active, slots }, game);
    }

    /* The backup's top-level fields without one game's progress. */
    function withoutGame(data, game) {
        const out = { ...data };
        ['ownedPersonas', 'pinnedSocialLinks', 'maxedSocialLinks', 'completedDayTasks', 'dungeonSteps'].forEach(f => {
            if (Array.isArray(data[f])) out[f] = data[f].filter(v => (v && typeof v === 'object' ? v.gameId : OWNER[f](String(v))) !== game);
        });
        if (Array.isArray(data.completedRequests)) out.completedRequests = data.completedRequests.filter(r => !r || (r.gameId || 'p5r') !== game);
        ['currentDays', ...MAPS].forEach(f => {
            out[f] = Object.fromEntries(Object.entries(obj(data[f])).filter(([k]) => (f === 'currentDays' ? k : gameOfKey(k)) !== game));
        });
        return out;
    }

    return {
        MAX_SLOTS, MAX_NAME, MAIN, GAMES, STATS, topLevel, emptyProgress, cleanProgress, capture, replace, carry, canCarry, statsText, progressOf, isEmpty, merge, without, counts, summary, newRecord,
        slotOf, cleanName, cleanRecord, nextName, add, rename, remove, beginSwitch, beginReset, beginUndo, finish, mergeBackup,
        toBackup, fromBackup, recordToBackup, recordFromBackup, withoutGame
    };
})();

/* ── Cloud Sync: what changed since last time ──────────────────────────────── */
/* A plain merge can only add, so a device that still has a tick would bring it back after it was removed on another
   one. Each device therefore remembers what it and the cloud agreed on (`agreed`), and sends only its changes since
   then, with the ones it took back in `removed`. All of these work on backups. Mirrors SyncTicks.kt on Android, and
   tests/sync-ticks-cases.json checks both.
   Entries are kept as { "p5r/main/0/ownedPersonas": { "p5r_Arsene": "1" } }: game, slot, run, field. */
const SyncTicks = (() => {
    const SERIES_PREFIX = /^p[345]_(?=(?:p3fes|p3p|p3r|p4g|p4|p5r|p5)_)/;
    const FAVORITES = ['favoritePersonas', 'favoriteEnemies'];
    const same = k => k;
    const NAME = {
        ownedPersonas: k => k.replace(SERIES_PREFIX, ''),
        completedRequests: r => (r.episodeAigis ? 'aigis:' : '') + legacyRequestName(r.name),
        completedQuests: same, pinnedSocialLinks: same, maxedSocialLinks: same,
        completedDayTasks: k => DayPlanner.migrateDayKey(k), dungeonSteps: same
    };
    /* A list this long that is suddenly empty was lost (a cleared or damaged storage), not un-ticked one by one. */
    const LOST = 10;
    const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
    const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    const has = (entries, group, name, value) => own(entries, group) && own(entries[group], name) && entries[group][name] === value;
    const gameOf = v => {
        const m = /^(p3fes|p3p|p3r|p4g|p4|p5r|p5)[_|]/.exec(typeof v === 'object' ? `${v?.gameId}_` : String(v).replace(SERIES_PREFIX, ''));
        return m ? m[1] : null;
    };

    function scopes(backup) {
        const out = {};
        Object.entries(obj(backup.playthroughs)).forEach(([game, r]) => (r?.slots || []).forEach(s => {
            out[`${game}/${s.id}/${s.run || 0}`] = true;
        }));
        // A game without any progress is left out of a backup
        Playthroughs.GAMES.forEach(game => { if (!own(backup.playthroughs, game)) out[`${game}/${Playthroughs.MAIN}/0`] = true; });
        return out;
    }

    /* The backup with only the entries keep(group, name, value) says yes to. */
    function filter(backup, keep) {
        const out = { ...backup }, active = {};
        const part = (src, scopeOf) => {
            const p = { ...src };
            Object.entries(NAME).forEach(([f, name]) => {
                if (Array.isArray(src[f])) p[f] = src[f].filter(v => { const at = scopeOf(v); return !at || keep(`${at}/${f}`, name(v), '1'); });
            });
            ['socialLinkRanks', 'socialStats'].forEach(f => {
                if (src[f]) p[f] = Object.fromEntries(Object.entries(src[f])
                    .filter(([k, v]) => { const at = scopeOf(k); return !at || keep(`${at}/${f}`, k, String(v)); }));
            });
            return p;
        };
        const playthroughs = {};
        Object.entries(obj(backup.playthroughs)).forEach(([game, r]) => {
            playthroughs[game] = { ...r, slots: (r.slots || []).map(s => {
                const at = `${game}/${s.id}/${s.run || 0}`;
                if (s.id === r.active) active[game] = at;
                const progress = part(obj(s.progress), () => at);
                if (progress.currentDay && !keep(`${at}/currentDay`, '', progress.currentDay)) progress.currentDay = null;
                return { ...s, progress };
            }) };
        });
        // The top-level fields repeat each game's active slot
        Object.assign(out, part(backup, v => active[gameOf(v)]), { playthroughs });
        if (backup.currentDays) out.currentDays = Object.fromEntries(Object.entries(backup.currentDays)
            .filter(([game, day]) => !active[game] || keep(`${active[game]}/currentDay`, '', day)));
        FAVORITES.forEach(f => { if (Array.isArray(backup[f])) out[f] = backup[f].filter(k => keep(f, k.replace(SERIES_PREFIX, ''), '1')); });
        return out;
    }

    function entries(backup) {
        const out = {};
        filter(backup, (group, name, value) => { (out[group] = out[group] || Object.create(null))[name] = value; return true; });
        return out;
    }

    /* What `held` has and the backup does not have any more, or has with another value. */
    function gone(held, backup) {
        const now = entries(backup), known = scopes(backup), out = {};
        Object.entries(held || {}).forEach(([group, names]) => {
            if (!FAVORITES.includes(group) && !own(known, group.slice(0, group.lastIndexOf('/')))) return;
            const all = Object.entries(names);
            if (all.length >= LOST && !own(now, group)) return;
            const missing = all.filter(([name, value]) => !has(now, group, name, value));
            if (missing.length) out[group] = Object.fromEntries(missing);
        });
        return out;
    }

    const pick = (held, test) => {
        const out = {};
        Object.entries(held || {}).forEach(([group, names]) => {
            const kept = Object.entries(names).filter(([name, value]) => test(group, name, value));
            if (kept.length) out[group] = Object.fromEntries(kept);
        });
        return out;
    };
    const join = (...all) => {
        const out = {};
        all.forEach(held => Object.entries(held || {}).forEach(([group, names]) => { out[group] = { ...out[group], ...names }; }));
        return out;
    };

    return {
        /* What to send: this device's changes since `agreed`. Everything when nothing was agreed yet. */
        outgoing(mine, agreed) {
            if (!agreed) return mine;
            const removed = gone(agreed, mine);
            return { ...filter(mine, (...e) => !has(agreed, ...e)), ...(Object.keys(removed).length ? { removed } : {}) };
        },
        /* What to take out here, because another device took it out of the cloud. */
        dropped(agreed, vault, now) {
            const here = entries(now);
            return pick(gone(agreed, vault), (...e) => has(here, ...e));
        },
        /* The cloud's backup without what was taken back here and has not reached the cloud yet. `mine` is what
           was sent a moment ago, so a tick removed during the sync stays removed. */
        incoming(vault, agreed, mine, now) {
            const back = [gone(agreed, now), gone(mine ? entries(mine) : null, now)];
            return filter(vault, (...e) => !back.some(b => has(b, ...e)));
        },
        /* What to remember for next time: what the cloud has and this device had too, and what still has to go here. */
        agree(vault, agreed, mine, after) {
            const cloud = entries(vault), here = entries(after), sent = mine ? entries(mine) : {};
            return join(
                pick(cloud, (...e) => has(here, ...e) || has(sent, ...e) || has(agreed || {}, ...e)),
                pick(gone(agreed, vault), (...e) => has(here, ...e))
            );
        },
        entries
    };
})();

/* ── Storage ───────────────────────────────────────────────────────────────── */
const PlaythroughStore = (() => {
    const KEY = 'playthroughs';
    const LIVE_LISTS = {
        ownedPersonas: 'owned_personas', requestKeys: 'completed_requests', pinnedSocialLinks: 'pinned_sl',
        maxedSocialLinks: 'maxed_sl', completedDayTasks: 'completed_days', dungeonSteps: 'dungeon_steps'
    };
    const LIVE_MAPS = { socialLinkRanks: 'sl_ranks', socialStats: 'social_stats', currentDays: 'current_days' };

    function all() {
        const raw = localStorage.getItem(KEY);
        if (!raw) return {};
        try {
            const parsed = JSON.parse(raw);
            const out = {};
            Playthroughs.GAMES.forEach(game => {
                const record = Playthroughs.cleanRecord(parsed[game], game);
                if (record) out[game] = record;
            });
            return out;
        } catch (_) {
            try { localStorage.setItem(`${KEY}_unreadable`, raw); } catch (e) { /* storage is full */ }
            return {};
        }
    }

    const record = game => all()[game] || Playthroughs.newRecord();
    const save = (game, value) => localStorage.setItem(KEY, JSON.stringify({ ...all(), [game]: value }));

    function live() {
        const out = {};
        Object.entries(LIVE_LISTS).forEach(([f, key]) => {
            const v = readJson(key, []);
            out[f] = (Array.isArray(v) ? v : []).filter(x => typeof x === 'string');
        });
        Object.entries(LIVE_MAPS).forEach(([f, key]) => {
            const v = readJson(key, {});
            out[f] = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
        });
        out.completedDayTasks = out.completedDayTasks.map(DayPlanner.migrateDayKey);
        return out;
    }

    const current = game => Playthroughs.capture(live(), game);

    function refreshState() {
        const data = live();
        S.ownedPersonas = plainTextSet(data.ownedPersonas);
        S.completedRequests = plainTextSet(data.requestKeys);
        S.pinnedSl = plainTextSet(data.pinnedSocialLinks);
        S.maxedSl = plainTextSet(data.maxedSocialLinks);
        S.slRanks = data.socialLinkRanks;
        S.socialStats = data.socialStats;
        S.completedDays = new Set(data.completedDayTasks);
        S.dungeonSteps = plainTextSet(data.dungeonSteps);
        S.currentDays = data.currentDays;
        S.plan.date = null;
        S.plan.month = null;
    }

    /* Saves the pending change, applies it, then marks it done. An interrupted change is repeated by ready(). */
    function run(game, next) {
        if (!next) return;
        save(game, next);
        const data = Playthroughs.replace(live(), game, next.pending.progress);
        Object.entries({ ...LIVE_LISTS, ...LIVE_MAPS }).forEach(([f, key]) => localStorage.setItem(key, JSON.stringify(data[f])));
        save(game, Playthroughs.finish(next));
        refreshState();
    }

    /* The game's record, after finishing a change that was cut short. */
    function ready(game) {
        const r = record(game);
        if (!r.pending) return r;
        run(game, r);
        return record(game);
    }

    const saveIf = (game, r) => { if (r) save(game, r); };
    const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join('');

    return {
        KEY, record, current,
        recover: () => Playthroughs.GAMES.forEach(ready),
        add: (game, name, what) => {
            const r = ready(game);
            saveIf(game, Playthroughs.add(r, newId(), name, what ? Playthroughs.carry(Playthroughs.progressOf(r, what.from, current(game)), what) : undefined));
        },
        rename: (game, id, name) => saveIf(game, Playthroughs.rename(ready(game), id, name)),
        remove: (game, id) => saveIf(game, Playthroughs.remove(ready(game), id)),
        switchTo: (game, id) => { const r = ready(game); run(game, Playthroughs.beginSwitch(r, id, current(game))); },
        reset: (game, what) => { const r = ready(game); run(game, Playthroughs.beginReset(r, current(game), what)); },
        undo: game => run(game, Playthroughs.beginUndo(ready(game))),

        /* The backup's playthroughs field. */
        async backup() {
            const stored = all(), out = {};
            for (const game of Playthroughs.GAMES) {
                if (!stored[game] && Playthroughs.isEmpty(current(game))) continue;
                const pool = await getGameRequestsPool(game);
                out[game] = Playthroughs.recordToBackup(record(game), current(game), game, pool);
            }
            return out;
        },

        /* Cloud Sync: takes out what another device un-ticked. `dropped` comes from SyncTicks. The cloud's values go in
           with the same write, so a rank or date that was moved back never shows as missing. */
        async settle(vault, dropped) {
            for (const game of Playthroughs.GAMES) {
                if (!Object.keys(dropped).some(g => g.startsWith(`${game}/`))) continue;
                const pool = await getGameRequestsPool(game);
                const file = Playthroughs.recordFromBackup((vault.playthroughs || {})[game], game, pool);
                for (const s of (file || Playthroughs.newRecord()).slots) {
                    const r = ready(game), mine = Playthroughs.slotOf(r, s.id);
                    const at = `${game}/${s.id}/${s.run || 0}/`;
                    if (!mine || (mine.run || 0) !== (s.run || 0)) continue;
                    const of = f => dropped[at + f] || {}, names = f => Object.keys(of(f));
                    const gone = Playthroughs.fromBackup({
                        ...Object.fromEntries(['ownedPersonas', 'completedQuests', 'pinnedSocialLinks', 'maxedSocialLinks', 'completedDayTasks', 'dungeonSteps'].map(f => [f, names(f)])),
                        completedRequests: names('completedRequests').map(n => n.startsWith('aigis:') ? { name: n.slice(6), episodeAigis: true } : { name: n }),
                        ...Object.fromEntries(['socialLinkRanks', 'socialStats'].map(f => [f, Object.fromEntries(Object.entries(of(f)).map(([k, v]) => [k, Number(v)]))])),
                        currentDay: of('currentDay')['']
                    }, game, pool);
                    const active = s.id === r.active, here = active ? current(game) : mine.progress || Playthroughs.emptyProgress();
                    const progress = Playthroughs.merge(Playthroughs.without(here, gone), s.progress || Playthroughs.emptyProgress());
                    if (active) run(game, { ...r, pending: { to: s.id, progress, clearUndo: false } });
                    else save(game, { ...r, slots: r.slots.map(x => x.id === s.id ? { ...x, progress } : x) });
                }
            }
        },

        /* Reads a backup's slots. Returns the top-level data still to restore, and finish() to restore the slots after it. */
        async prepareRestore(data) {
            const src = data.playthroughs && typeof data.playthroughs === 'object' ? data.playthroughs : {};
            const plans = [];
            let rest = data;
            for (const game of Playthroughs.GAMES) {
                if (!Object.prototype.hasOwnProperty.call(src, game)) continue;
                const file = Playthroughs.recordFromBackup(src[game], game, await getGameRequestsPool(game));
                if (!file) continue;
                const device = ready(game), before = current(game);
                if (!Playthroughs.mergeBackup(device, file, before).sameActive) rest = Playthroughs.withoutGame(rest, game);
                plans.push({ game, file, before });
            }
            return {
                data: rest,
                finish() {
                    return plans.flatMap(({ game, file, before }) => {
                        const { record: next, replaced, skipped } = Playthroughs.mergeBackup(ready(game), file, before);
                        if (next.pending) {
                            if (!replaced) next.pending.progress = Playthroughs.merge(current(game), next.pending.progress);
                            run(game, next);
                        } else {
                            save(game, next);
                        }
                        return skipped;
                    });
                }
            };
        }
    };
})();

try { PlaythroughStore.recover(); } catch (_) { /* storage is full, tried again on the next change or start */ }

// Another tab changed slots, so this tab must not save its copy of the old progress into the new slot
window.addEventListener('storage', e => {
    if (e.key === PlaythroughStore.KEY && e.newValue && !e.newValue.includes('"pending"')) location.reload();
});

/* ── Playthroughs dialog ───────────────────────────────────────────────────── */
const ptView = { game: null, mode: 'list', id: null, error: '' };

const ptLinkWord = game => game.startsWith('p5') ? 'confidant' : 'link';
const ptDate = day => day ? `${DayPlanner.monthName(day)} ${day.split('/')[1]}` : 'No date set';

function playthroughEntry() {
    const record = PlaythroughStore.record(S.game);
    const name = Playthroughs.slotOf(record, record.active).name;
    const progress = Playthroughs.summary(PlaythroughStore.current(S.game), ptLinkWord(S.game));
    return `<button type="button" class="hub-slot" onclick="openPlaythroughs()" aria-haspopup="dialog">
        <span class="hub-slot-main"><strong>${escHtml(name)}</strong><span>${escHtml(progress)}</span></span>
        <span class="hub-slot-action">Playthroughs</span>
    </button>`;
}

function openPlaythroughs() {
    let dialog = document.getElementById('playthroughDialog');
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'playthroughDialog';
        dialog.className = 'pt-dialog';
        dialog.setAttribute('aria-labelledby', 'ptTitle');
        dialog.addEventListener('click', onPlaythroughClick);
        dialog.addEventListener('submit', onPlaythroughSubmit);
        dialog.addEventListener('change', onPlaythroughChange);
        dialog.addEventListener('cancel', e => {
            if (ptView.mode === 'list') return;
            e.preventDefault();
            ptShow('list');
        });
        dialog.addEventListener('close', () => { if (S.screen === 'category') buildCategoryScreen(); });
        document.body.appendChild(dialog);
    }
    ptView.game = S.game;
    if (!dialog.open) dialog.showModal();
    ptShow('list');
}

function ptShow(mode, id = null) {
    Object.assign(ptView, { mode, id, error: '' });
    renderPlaythroughs();
}

function ptSlotRow(slot, record) {
    const game = ptView.game, active = slot.id === record.active;
    const progress = active ? PlaythroughStore.current(game) : slot.progress || Playthroughs.emptyProgress();
    const name = escHtml(slot.name);
    const button = (act, label) => `<button type="button" class="btn-quiet" data-pt="${act}" data-id="${slot.id}" aria-label="${label}, ${name}">${label}</button>`;
    return `<li class="pt-slot${active ? ' is-active' : ''}">
        <div class="pt-slot-head"><strong>${name}</strong>${active ? '<span>Active</span>' : ''}</div>
        <p>${escHtml(ptDate(progress.currentDay))}</p>
        <p>${escHtml(Playthroughs.summary(progress, ptLinkWord(game)))}</p>
        <div class="pt-actions">
            ${active ? '' : button('switch', 'Switch')}${active ? button('reset', 'New Game+') : ''}${active && slot.undo ? button('undo', 'Undo New Game+') : ''}
            ${button('recap', 'Recap card')}${button('rename', 'Rename')}${active ? '' : button('delete', 'Delete')}
        </div>
    </li>`;
}

function ptClearedList(game, progress) {
    const c = Playthroughs.counts(progress), word = ptLinkWord(game);
    const both = game === 'p3p' ? ', for both protagonists' : '';
    return `<ul class="pt-list">
        <li>Requests done: ${c.requests}${game === 'p3r' ? ', including Episode Aigis' : ''}</li>
        <li>Quest guide ticks: ${c.quests}</li>
        <li>Days done: ${c.days}</li>
        <li>Dungeon areas done: ${c.dungeonAreas}</li>
        <li>Current date: ${escHtml(ptDate(progress.currentDay))}</li>
        <li>Ranked or maxed ${word}s: ${c.links}${both}</li>
        <li>Pinned ${word}s: ${c.pinned}${both}</li>
    </ul>`;
}

/* What to take over into a new run, and from which playthrough. A new playthrough can also start with nothing. */
function ptCarry(record, now, adding) {
    const game = ptView.game;
    const from = record.slots.filter(s => Playthroughs.canCarry(Playthroughs.progressOf(record, s.id, now)));
    if (!from.length) return '';
    const first = adding ? '' : (from.find(s => s.id === record.active) || from[0]).id;
    const option = (id, label, sub) => `<label class="pt-check"><input type="radio" name="ptFrom" value="${id}" ${id === first ? 'checked' : ''}><span>${escHtml(label)}${sub ? `<small>${escHtml(sub)}</small>` : ''}</span></label>`;
    const choose = adding || from.length > 1 || from[0].id !== record.active;
    return `${choose ? `<fieldset class="pt-carry"><legend>${adding ? 'New Game+: carry over from' : 'Carry over from'}</legend>
            ${adding ? option('', 'Nothing, start fresh') : ''}
            ${from.map(s => option(s.id, s.name + (s.id === record.active ? ' (active)' : ''), Playthroughs.summary(Playthroughs.progressOf(record, s.id, now), ptLinkWord(game)))).join('')}
        </fieldset>` : ''}<fieldset class="pt-carry" id="ptWhat" data-from="${first}" ${first ? '' : 'hidden'}>${ptWhat(record, now, first, !choose)}</fieldset>`;
}

function ptWhat(record, now, from, named = false) {
    if (!from) return '';
    const p = Playthroughs.progressOf(record, from, now), stats = Playthroughs.statsText(p, ptView.game), n = p.ownedPersonas.length;
    const box = (id, on, label, sub) => `<label class="pt-check${on ? '' : ' is-off'}"><input type="checkbox" id="${id}" ${on ? 'checked' : 'disabled'}><span>${label}<small>${sub}</small></span></label>`;
    return `<legend>What to carry over${named ? ` from ${escHtml(Playthroughs.slotOf(record, from).name)}` : ''}</legend>
        ${box('ptStats', !!stats, 'Social stats', stats ? escHtml(stats) : 'None set in this playthrough')}
        ${box('ptPersonas', n > 0, 'Registered Personas', n ? `${n} registered` : 'None registered in this playthrough')}`;
}

/* The answers in the dialog. Null when nothing is carried over. */
function ptCarryChoice() {
    const from = document.getElementById('ptWhat')?.dataset.from;
    return from ? { from, stats: document.getElementById('ptStats').checked, personas: document.getElementById('ptPersonas').checked } : null;
}

function onPlaythroughChange(e) {
    if (e.target.name !== 'ptFrom') return;
    const box = document.getElementById('ptWhat'), from = e.target.value;
    box.dataset.from = from;
    box.hidden = !from;
    box.innerHTML = ptWhat(PlaythroughStore.record(ptView.game), PlaythroughStore.current(ptView.game), from);
}

function renderPlaythroughs() {
    const dialog = document.getElementById('playthroughDialog');
    const { game, mode, id } = ptView;
    const record = PlaythroughStore.record(game);
    const slot = Playthroughs.slotOf(record, id) || Playthroughs.slotOf(record, record.active);
    const name = escHtml(slot.name), word = ptLinkWord(game);
    const now = PlaythroughStore.current(game);
    const series = SERIES.find(s => s.id === game.slice(0, 2));
    const title = escHtml(series.games.find(g => g.id === game).title);
    const sum = p => escHtml(Playthroughs.summary(p || Playthroughs.emptyProgress(), word));
    const error = ptView.error ? `<p class="pt-error" role="alert">${escHtml(ptView.error)}</p>` : '';
    const heading = text => `<h2 id="ptTitle" tabindex="-1">${text}</h2>`;
    const ask = (question, body, label, act) => `${heading(question)}${body}${error}
        <div class="pt-foot"><button type="button" class="btn-quiet" data-pt="list">Cancel</button><button type="button" class="btn-primary" data-pt="${act}" data-id="${slot.id}">${label}</button></div>`;
    let html;
    if (mode === 'add' || mode === 'rename') {
        const adding = mode === 'add';
        html = `<form method="dialog">${heading(adding ? 'Add playthrough' : 'Rename playthrough')}
            <label for="ptName">Name</label>
            <input id="ptName" type="text" maxlength="${Playthroughs.MAX_NAME}" autocomplete="off" required value="${adding ? escHtml(Playthroughs.nextName(record)) : name}">
            ${adding ? ptCarry(record, now, true) : ''}${error}
            <div class="pt-foot"><button type="button" class="btn-quiet" data-pt="list">Cancel</button><button type="submit" class="btn-primary">${adding ? 'Add' : 'Save'}</button></div></form>`;
    } else if (mode === 'delete') {
        html = ask(`Delete ${name}?`, `<p>This deletes its saved progress: ${sum(slot.progress)}.${slot.undo ? ' Its New Game+ undo copy is deleted too.' : ''} This cannot be undone.</p>`, 'Delete', 'do-delete');
    } else if (mode === 'reset') {
        html = ask('Start New Game+?', `${ptCarry(record, now, false) || '<p>No stats or registered Personas are saved yet, so there is nothing to carry over.</p>'}
            <p>${name} in ${title} starts over. This is cleared:</p>${ptClearedList(game, now)}
            <p>You can undo this until the next reset of this playthrough.${slot.undo ? ' The undo copy from the last reset is replaced.' : ''}</p>`, 'Start New Game+', 'do-reset');
    } else if (mode === 'recap') {
        html = `${heading('Recap card')}<p>${name} in ${title}.</p><div id="ptRecap"><p class="hint" role="status">Making the card</p></div>
            <div class="pt-foot"><button type="button" class="btn-quiet" data-pt="list">Back</button><button type="button" class="${canShareRecap() ? 'btn-quiet' : 'btn-primary'}" data-pt="recap-save" disabled>Save picture</button>${canShareRecap() ? '<button type="button" class="btn-primary" data-pt="recap-share" disabled>Share</button>' : ''}</div>`;
    } else if (mode === 'undo') {
        html = ask('Undo New Game+?', `<p>This brings back: ${sum(slot.undo)}.</p><p>It replaces everything tracked since the reset: ${sum(now)}. That cannot be undone.</p>`, 'Undo New Game+', 'do-undo');
    } else {
        const full = record.slots.length >= Playthroughs.MAX_SLOTS;
        html = `${heading('Playthroughs')}<p>${title}. Each one keeps its own Personas, requests, ${word}s and days. Favorites and settings are shared.</p>
            <ul class="pt-slots">${record.slots.map(s => ptSlotRow(s, record)).join('')}</ul>${error}
            <div class="pt-foot"><button type="button" class="btn-quiet" data-pt="add" ${full ? 'disabled' : ''}>${full ? `Limit of ${Playthroughs.MAX_SLOTS} reached` : 'Add'}</button><button type="button" class="btn-primary" data-pt="close">Done</button></div>`;
    }
    dialog.style.setProperty('--game', series.color);
    dialog.style.setProperty('--game-ink', series.id === 'p4' ? '#0D0D12' : '#FFFFFF');
    dialog.innerHTML = `<div class="pt-body">${html}</div>`;
    if (mode === 'recap') paintRecap(game, slot, slot.id === record.active ? now : slot.progress || Playthroughs.emptyProgress());
    const input = document.getElementById('ptName');
    (input || document.getElementById('ptTitle')).focus();
    if (input) input.select();
}

function ptDo(action) {
    try {
        action();
        ptShow('list');
    } catch (_) {
        ptView.error = 'Could not save. This browser may be out of storage. Reload the page and try again.';
        renderPlaythroughs();
    }
}

function onPlaythroughClick(e) {
    const dialog = e.currentTarget;
    const el = e.target.closest('[data-pt]');
    if (!el) {
        if (e.target === dialog && ptView.mode === 'list') dialog.close();
        return;
    }
    const { pt, id } = el.dataset, game = ptView.game;
    if (pt === 'close') dialog.close();
    else if (pt === 'recap-save') saveRecap();
    else if (pt === 'recap-share') navigator.share({ files: [recapFile()] }).catch(() => {});
    else if (pt === 'switch') ptDo(() => PlaythroughStore.switchTo(game, id));
    else if (pt === 'do-delete') ptDo(() => PlaythroughStore.remove(game, id));
    else if (pt === 'do-undo') ptDo(() => PlaythroughStore.undo(game));
    else if (pt === 'do-reset') {
        const what = ptCarryChoice() || { stats: false, personas: false };
        ptDo(() => PlaythroughStore.reset(game, what));
    } else ptShow(pt, id || null);
}

function onPlaythroughSubmit(e) {
    e.preventDefault();
    const { mode, id, game } = ptView;
    const value = document.getElementById('ptName').value;
    if (!Playthroughs.cleanName(value)) {
        // Shown in place, so the choices below the name stay
        e.target.querySelector('.pt-error')?.remove();
        e.target.querySelector('.pt-foot').insertAdjacentHTML('beforebegin', '<p class="pt-error" role="alert">Use letters, numbers and simple punctuation</p>');
        document.getElementById('ptName').focus();
        return;
    }
    const what = ptCarryChoice();
    ptDo(() => mode === 'add' ? PlaythroughStore.add(game, value, what) : PlaythroughStore.rename(game, id, value));
}
