/* Route planner: who to see each day and evening so as many links as possible finish in time.
   It recalculates from your saved day and ranks, so missing a day just gives a new plan.
   Mirrored in utils/RoutePlanner.kt; tests/route-planner-fixtures.json keeps them in step. */

const RoutePlanner = (() => {
    const SLOTS = ['daytime', 'evening'];
    const MAX_RANK = 10;
    /* Progress a visit gives, and what a rank costs. Casual play needs three visits for two ranks. */
    const VISIT = 2;
    const PACES = { best: 2, casual: 3 };
    const DUNGEON_DAYS = [0, 2, 4];
    const ARCANA = 'Magician|Priestess|Empress|Emperor|Hierophant|Lovers|Chariot|Justice|Hermit|Fortune|Strength|Hanged[- ]Man|Death|Temperance|Devil|Tower|Star|Moon|Sun|Judgement|Aeon|Jester|Faith|Councillor';
    const NEEDS = new RegExp(`\\b(${ARCANA})(?:'s Social Link)?(?: \\([^)]*\\))? Rank (\\d+)`, 'gi');

    const baseName = arcana => arcana.split('(')[0].trim();
    const plain = arcana => baseName(arcana).toLowerCase().replace(/-/g, ' ');

    /* Other links that must reach a rank before this one can start. */
    function needsFrom(text) {
        return [...String(text || '').matchAll(NEEDS)].map(m => ({ arcana: plain(m[1]), rank: Number(m[2]) }));
    }

    /* Weekdays a link can be met. Loose links have no fixed days in the data, so they are planned on any day and marked. */
    function meets(gameId, schedule, date) {
        const weekday = DayPlanner.weekday(gameId, date);
        // "Tue, Fri (Manual) / Thu, Sun (Auto)": both halves give ranks
        const text = /\(Auto\)/.test(schedule) ? schedule.replace(/\([^)]*\)/g, '').replace('/', ',') : schedule;
        const met = LinkAvailability.meetsOn(gameId, text, date);
        if (met !== null) return { met, loose: /irregular/i.test(schedule) };
        if (/^weekdays/i.test(schedule)) return { met: weekday > 0 && weekday < 6, loose: false };
        if (/^club days/i.test(schedule)) return { met: weekday !== 0, loose: true };
        return { met: true, loose: true };
    }

    /* What each rank asks for, and the day it opens ("Locked until 8/28"), from the rank list. */
    function rankNotes(data, rules, arcana) {
        const notes = {}, gates = {};
        const read = (key, value) => {
            const n = /^Rank (\d+)/.exec(key), text = value?.Requirements;
            if (!n || typeof text !== 'string' || /^If you chose/i.test(text)) return;
            const rank = Number(n[1]);
            if (rank in notes) return;
            notes[rank] = text;
            const gate = /(?:Locked until|Available Starting) (\d{1,2}\/\d{1,2})/i.exec(text);
            if (gate) gates[rank] = DayPlanner.ordinal(gate[1]);
        };
        Object.entries(data).forEach(([key, value]) => read(key, value));
        Object.entries(data['Rank Up Progression'] || {}).forEach(([key, value]) => read(key, value));
        (rules?.gates || []).filter(g => g.arcana === arcana).forEach(g => { gates[g.rank] = DayPlanner.ordinal(g.from); });
        return { notes, gates };
    }

    const applies = (rule, protagonist) => !rule.protagonist || rule.protagonist === protagonist;

    function plan(gameId, from, timeline, links, rankOf, options = {}) {
        const { rules = null, protagonist = null, isPinned = () => false, skip = [], pace = 'best', dungeonDays = 2 } = options;
        const cost = PACES[pace] || PACES.best;
        const today = DayPlanner.ordinal(from);
        const lastDay = DayPlanner.ordinal(rules?.lastDay || '') ?? Infinity;
        if (today === null || !timeline.length) return null;
        const starts = LinkAvailability.startsFor(rules, protagonist);
        const days = timeline.filter(d => d.guide && DayPlanner.ordinal(d.date) >= today && DayPlanner.ordinal(d.date) <= lastDay)
            .map(d => ({ date: d.date, at: DayPlanner.ordinal(d.date), weekday: DayPlanner.weekday(gameId, d.date), slots: { ...DayPlanner.daySlots(d.guide) } }));

        // Who can be planned
        const noTime = [], jobs = [], variants = new Set();
        const trackedBases = new Set(links.filter(([a]) => rankOf(a) > 0).map(([a]) => baseName(a)));
        links.forEach(([arcana, data]) => {
            const details = data.Details;
            const rank = rankOf(arcana);
            if (!details || rank >= MAX_RANK) return;
            if (rank === 0 && arcana.includes('(') && (trackedBases.has(baseName(arcana)) || variants.has(baseName(arcana)))) return;
            const target = (rules?.targets || []).find(t => t.arcana === arcana && applies(t, protagonist));
            const { notes, gates } = rankNotes(data, rules, arcana);
            const deadline = Math.min(target && !target.continues ? DayPlanner.ordinal(target.by) : lastDay, lastDay);
            // Ranks that only open after the last day come from the story
            const late = Object.keys(gates).map(Number).filter(r => gates[r] > deadline);
            const goal = Math.min(target && !target.continues ? target.rank : MAX_RANK, ...late.map(r => r - 1));
            if (rank >= goal) return;
            const time = details['Time of Day'] || '';
            if (!/daytime|evening/i.test(time)) { noTime.push(arcana); return; }
            if (arcana.includes('(')) variants.add(baseName(arcana));
            if (skip.includes(arcana)) return;
            const extra = starts[arcana] || starts[baseName(arcana)];
            const start = rank > 0 ? null : LinkAvailability.startOrdinal(details.Trigger) ?? (extra ? DayPlanner.ordinal(extra.date) : null);
            jobs.push({
                arcana, rank, goal, target, start, time,
                schedule: details.Schedule || '',
                condition: rank > 0 ? '' : extra?.condition || details.Trigger || '',
                needs: rank > 0 ? [] : needsFrom(`${details.Trigger || ''} ${extra?.condition || ''}`),
                wholeDay: /entire day/i.test(time),
                wait: /Won't appear after Rank Up/i.test(details.Schedule || '') ? 4 : 0,
                deadline, notes, gates,
                closed: (rules?.closed || []).filter(c => c.arcana === arcana).map(c => [DayPlanner.ordinal(c.from), DayPlanner.ordinal(c.to)]),
                pinned: !!isPinned(arcana), loose: false, usable: new Set(), before: []
            });
        });

        const p3 = gameId.startsWith('p3');
        const couldMeet = (job, day, slot) => {
            if (job.start !== null && day.at < job.start || day.at > job.deadline) return false;
            if (job.closed.some(([a, b]) => day.at >= a && day.at <= b)) return false;
            const except = LinkAvailability.exceptOrdinal(job.schedule);
            if (except !== null && except === day.at) return false;
            const { met, loose } = meets(gameId, job.schedule, day.date);
            job.loose = loose;
            if (!met) return false;
            const schoolOnly = p3 && /Exams/i.test(job.schedule) || /School Days/i.test(job.schedule);
            if (schoolOnly && LinkAvailability.schoolWarning(timeline, day.at)) return false;
            const byDay = /daytime/i.test(job.time), byNight = /evening/i.test(job.time);
            return slot === 'daytime' ? byDay : byNight;
        };

        // Keep some time for dungeons: the days with the fewest people to see. Tartarus only takes the evening.
        const reserved = [];
        const byMonth = new Map();
        const keeps = p3 ? ['evening'] : SLOTS;
        days.forEach(day => {
            if (!keeps.every(s => day.slots[s])) return;
            const month = day.date.split('/')[0];
            const people = jobs.filter(j => keeps.some(s => couldMeet(j, day, s))).length;
            if (!byMonth.has(month)) byMonth.set(month, []);
            byMonth.get(month).push({ day, people });
        });
        byMonth.forEach(list => {
            list.sort((a, b) => a.people - b.people || a.day.at - b.day.at)
                .slice(0, Math.min(dungeonDays, Math.floor(list.length / 5)))
                .forEach(({ day }) => { keeps.forEach(s => { day.slots[s] = false; }); reserved.push(day); });
        });
        reserved.sort((a, b) => a.at - b.at);

        const turns = days.flatMap(day => SLOTS.filter(s => day.slots[s]).map(slot => ({ day, slot })));
        jobs.forEach(job => {
            job.before = [0];
            turns.forEach((turn, k) => {
                const ok = couldMeet(job, turn.day, turn.slot) && !(job.wholeDay && !(turn.day.slots.daytime && turn.day.slots.evening));
                if (ok) job.usable.add(k);
                job.before.push(job.before[k] + (ok ? 1 : 0));
            });
            job.endTurn = turns.findIndex(t => t.day.at > job.deadline);
            if (job.endTurn < 0) job.endTurn = turns.length;
            job.targetTurn = job.endTurn;
            if (job.target?.continues) {
                const by = DayPlanner.ordinal(job.target.by);
                job.targetTurn = turns.findIndex(t => t.day.at > by);
                if (job.targetTurn < 0) job.targetTurn = turns.length;
            }
        });

        const visitsFor = (ranks, progress) => Math.ceil(Math.max(0, ranks * cost - progress) / VISIT);

        function run(first) {
            const rank = jobs.map(j => j.rank), progress = jobs.map(() => 0), last = jobs.map(() => null), finish = jobs.map(() => null);
            const rankOfPlain = name => {
                let best = 0;
                jobs.forEach((j, i) => { if (plain(j.arcana) === name) best = Math.max(best, rank[i]); });
                links.forEach(([a]) => { if (plain(a) === name) best = Math.max(best, rankOf(a)); });
                return best;
            };
            const isDead = (j, i, k) => j.target?.continues && rank[i] < j.target.rank && k >= j.targetTurn;
            const spare = (i, k) => {
                const j = jobs[i];
                const early = j.target?.continues && rank[i] < j.target.rank;
                const end = early ? j.targetTurn : j.endTurn;
                return j.before[Math.max(end, k)] - j.before[k] - visitsFor((early ? j.target.rank : j.goal) - rank[i], progress[i]);
            };
            const visits = [];
            let bothTaken = null;
            turns.forEach((turn, k) => {
                if (bothTaken === turn.day) return;
                let best = -1, bestKey = null;
                jobs.forEach((j, i) => {
                    if (!j.usable.has(k) || rank[i] >= j.goal || isDead(j, i, k)) return;
                    if (j.wholeDay && turn.slot === 'evening') return;
                    if (j.wait && last[i] !== null && turn.day.at - last[i] < j.wait) return;
                    if (turn.day.at < (j.gates[rank[i] + 1] ?? -Infinity)) return;
                    if (rank[i] === 0 && j.needs.some(n => rankOfPlain(n.arcana) < n.rank)) return;
                    let room = spare(i, k);
                    // Someone else may be waiting on this link
                    jobs.forEach((other, o) => {
                        if (rank[o] > 0 || !first.has(o)) return;
                        other.needs.forEach(n => {
                            if (n.arcana === plain(j.arcana) && rank[i] < n.rank) room = Math.min(room, spare(o, k) - visitsFor(n.rank - rank[i], progress[i]));
                        });
                    });
                    const key = [first.has(i) ? 0 : 1, room, j.endTurn, i];
                    if (best < 0 || compare(key, bestKey) < 0) { best = i; bestKey = key; }
                });
                if (best < 0) return;
                progress[best] += VISIT;
                let up = false;
                while (progress[best] >= cost && rank[best] < jobs[best].goal) { progress[best] -= cost; rank[best]++; up = true; }
                if (up) last[best] = turn.day.at;
                if (rank[best] >= jobs[best].goal) finish[best] = turn.day.date;
                if (jobs[best].wholeDay) bothTaken = turn.day;
                visits.push({ date: turn.day.date, slot: turn.slot, arcana: jobs[best].arcana, rank: rank[best], up, loose: jobs[best].loose, note: up ? jobs[best].notes[rank[best]] || '' : '' });
            });
            return { visits, rank, finish };
        }

        // Plan for everyone, then stop insisting on whoever falls furthest short until the rest fit
        const first = new Set(jobs.map((_, i) => i));
        jobs.forEach((j, i) => { if (j.before[j.endTurn] < visitsFor(j.goal - j.rank, 0)) first.delete(i); });
        let best = null, bestDone = -1, bestRanks = -1;
        for (;;) {
            const result = run(first);
            const done = result.finish.filter(Boolean).length;
            const ranks = result.rank.reduce((a, b) => a + b, 0);
            if (done > bestDone || done === bestDone && ranks > bestRanks) { best = result; bestDone = done; bestRanks = ranks; }
            let drop = -1, dropKey = null;
            first.forEach(i => {
                if (result.finish[i]) return;
                const key = [jobs[i].pinned ? 1 : 0, result.rank[i] - jobs[i].goal, jobs[i].rank, -i];
                if (drop < 0 || compare(key, dropKey) < 0) { drop = i; dropKey = key; }
            });
            if (drop < 0) break;
            first.delete(drop);
        }

        const used = new Set(best.visits.map(v => `${v.date} ${v.slot}`));
        const whole = new Set(jobs.filter(j => j.wholeDay).map(j => j.arcana));
        best.visits.forEach(v => { if (whole.has(v.arcana)) used.add(`${v.date} evening`); });
        const open = turns.filter(t => !used.has(`${t.day.date} ${t.slot}`));
        return {
            visits: best.visits,
            links: jobs.map((j, i) => ({
                arcana: j.arcana, rank: j.rank, goal: j.goal, reaches: best.rank[i], finish: best.finish[i], loose: j.loose,
                by: ordinalDate(timeline, j.deadline) || rules?.lastDay || '', condition: j.condition
            })),
            noTime,
            dungeon: reserved.map(d => d.date),
            openDaytimes: open.filter(t => t.slot === 'daytime').length,
            openEvenings: open.filter(t => t.slot === 'evening').length,
            open: open.map(t => ({ date: t.day.date, slot: t.slot }))
        };
    }

    const ordinalDate = (timeline, at) => timeline.find(d => DayPlanner.ordinal(d.date) === at)?.date;

    function compare(a, b) {
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
        return 0;
    }

    return { plan, needsFrom, PACES, DUNGEON_DAYS };
})();
