/* Day planner, link availability, link ranks, ultimates, crosswords and fusion tree.
   Mirrors the Android app: DayPlanner.kt, LinkAvailability.kt and ArcanaUnlockUtils.kt.
   Loaded after app.js and shares its state object S. */

/* ── Dates ─────────────────────────────────────────────────────────────────── */
const DayPlanner = (() => {
    const DATE = /^\s*(\d{1,2})\/(\d{1,2})(?!\d)/;
    const LEGACY_KEY = /^(p3fes|p3p|p3r|p4g|p4|p5r|p5)_[A-Za-z]+_(\d{1,2}\/\d{1,2})_.*$/;
    const LENGTHS = [30, 31, 30, 31, 31, 30, 31, 30, 31, 31, 28, 31]; // April to March
    const MONTHS = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March'];
    const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const daysBefore = index => LENGTHS.slice(0, index).reduce((a, b) => a + b, 0);

    /* Days since the school year started in April, or null for text that is not a date. */
    function ordinal(text) {
        const m = DATE.exec(text || '');
        if (!m) return null;
        const month = Number(m[1]);
        const day = Number(m[2]);
        if (month < 1 || month > 12) return null;
        const index = (month + 8) % 12;
        return day >= 1 && day <= LENGTHS[index] ? daysBefore(index) + day : null;
    }

    function normalize(text) {
        if (ordinal(text) === null) return null;
        const m = DATE.exec(text);
        return `${Number(m[1])}/${Number(m[2])}`;
    }

    function monthName(date) {
        const m = DATE.exec(date || '');
        return m ? MONTHS[(Number(m[1]) + 8) % 12] : '';
    }

    /* Anchored on April 1. No class or exam in the data falls on a Sunday with these anchors. */
    function weekday(gameId, date) {
        const at = ordinal(date);
        if (at === null) return null;
        const anchor = gameId.startsWith('p3') ? 3 : /^p[45]/.test(gameId) ? 5 : null;
        if (anchor === null) return null;
        if (gameId.startsWith('p4') && at > daysBefore(11)) return null; // leap year not modelled
        return (anchor + at - 1) % 7;
    }

    function displayCategory(guide) {
        const category = (guide?.category || 'story').toLowerCase();
        return category === 'deadline' && /mission start/i.test(guide.title || '') ? 'unlock' : category;
    }

    function buildTimeline(months, questions, crosswords, tvQuizzes) {
        const guides = new Map();
        months.forEach(m => (m.days || []).forEach(d => {
            const date = normalize(d.date);
            if (date) guides.set(date, d);
        }));
        // Answer files are shared, so vanilla P4 and P5 would otherwise gain Golden and Royal months.
        const guideMonths = new Set([...guides.keys()].map(monthName));
        const days = new Map();
        const dayFor = date => {
            if (!days.has(date)) days.set(date, { date, month: monthName(date), guide: guides.get(date) || null, questions: [], crosswords: [], tvQuizzes: [] });
            return days.get(date);
        };
        guides.forEach((_, date) => dayFor(date));
        const join = (rows, dateOf, field) => rows.forEach(row => {
            const date = normalize(dateOf(row));
            if (date && guideMonths.has(monthName(date))) dayFor(date)[field].push(row);
        });
        join(questions, q => q.Date, 'questions');
        join(crosswords, c => c.date, 'crosswords');
        join(tvQuizzes || [], t => t.date, 'tvQuizzes');
        return [...days.values()].sort((a, b) => ordinal(a.date) - ordinal(b.date));
    }

    function parseRequestDate(available) {
        const date = normalize(available);
        if (!date) return null;
        const rest = String(available).slice(DATE.exec(available)[0].length).replace(/^[\s,†*]+|[\s,†*]+$/g, '');
        return { date, condition: rest || null };
    }

    /* The next real deadline and the next exam block. */
    function upcoming(timeline, from) {
        const today = ordinal(from);
        if (today === null) return [];
        const guided = timeline.filter(d => d.guide).map(d => ({ at: ordinal(d.date), date: d.date, guide: d.guide, category: displayCategory(d.guide) }));
        const exams = new Set(guided.filter(d => d.category === 'exam').map(d => d.at));
        const deadline = guided.find(d => d.at > today && d.category === 'deadline');
        // A one-day gap still counts as the same exam block (P4G sits out 10/16).
        const exam = guided.find(d => d.at > today && exams.has(d.at) && !exams.has(d.at - 1) && !exams.has(d.at - 2));
        return [deadline, exam].filter(Boolean).map(d => ({
            date: d.date,
            category: d.category,
            title: d.guide.title.replace(/^DEADLINE: /, '').split(' (day ')[0],
            daysAway: d.at - today
        })).sort((a, b) => a.daysAway - b.daysAway);
    }

    /* Sunday-first squares with null padding. Empty when the weekday is unknown. */
    function monthGrid(gameId, month, timeline) {
        const index = MONTHS.indexOf(month);
        if (index < 0) return [];
        const number = (index + 3) % 12 + 1;
        const first = weekday(gameId, `${number}/1`);
        if (first === null) return [];
        const byDate = new Map(timeline.map(d => [d.date, d]));
        const cells = Array(first).fill(null);
        for (let day = 1; day <= LENGTHS[index]; day++) {
            const date = `${number}/${day}`;
            cells.push({ day, date, planned: byDate.get(date) || null });
        }
        return cells;
    }

    /* Calendar filters, in the order the chips show them. DayPlanner.kt matches this. */
    const CALENDAR_FILTERS = ['all', 'deadline', 'exam', 'unlock', 'story', 'answers'];
    const CALENDAR_FILTER_LABELS = { all: 'Everything', deadline: 'Deadlines', exam: 'Exams', unlock: 'Unlocks', story: 'Story & events', answers: 'Answers' };
    const BUSY = new Set(['story', 'event', 'exam']);

    function matchesFilter(cell, filter) {
        const planned = cell && cell.planned;
        if (!planned) return false;
        if (filter === 'all') return true;
        if (filter === 'answers') return planned.questions.length > 0 || planned.crosswords.length > 0 || (planned.tvQuizzes || []).length > 0;
        if (!planned.guide) return false;
        const category = displayCategory(planned.guide);
        return filter === 'story' ? category === 'story' || category === 'event' : category === filter;
    }

    /* Which halves of a day are yours. The guide marks this per date in `free`; a story, event or exam
       day without a mark is unknown, so neither half is offered but nothing is claimed about it either.
       DaySlots.kt and platform/core/src/planner.js match this. */
    function daySlots(guide) {
        const free = guide && guide.free;
        if (free) return { daytime: free === 'both' || free === 'day', evening: free === 'both' || free === 'evening', known: true };
        const open = !(guide && BUSY.has(displayCategory(guide)));
        return { daytime: open, evening: open, known: open };
    }

    /* A link with no fixed time, or one that moves between the two, can use either half. */
    function slotSuits(slots, time) {
        const daytime = /daytime/i.test(time || '');
        const evening = /evening/i.test(time || '');
        if (daytime === evening) return slots.daytime || slots.evening;
        return daytime ? slots.daytime : slots.evening;
    }

    function slotText(guide) {
        if (!guide) return '';
        const { daytime, evening, known } = daySlots(guide);
        if (!known) return "The guide doesn't say if you get free time";
        if (daytime && evening) return 'Free in the daytime and evening';
        if (daytime) return 'Free in the daytime, evening is taken';
        if (evening) return 'Free in the evening, daytime is taken';
        return 'No free time';
    }

    /* Guide days after `from` (or the whole game), how many leave free time, and what is coming. */
    function calendarSummary(timeline, from) {
        const start = from ? ordinal(from) ?? -Infinity : -Infinity;
        const ahead = timeline.filter(d => d.guide && (ordinal(d.date) ?? -Infinity) > start);
        const categories = ahead.map(d => displayCategory(d.guide));
        return {
            daysLeft: categories.length,
            freeDays: ahead.filter(d => { const s = daySlots(d.guide); return s.daytime || s.evening; }).length,
            deadlines: categories.filter(c => c === 'deadline').length,
            examDays: categories.filter(c => c === 'exam').length
        };
    }

    const dayKey = (gameId, date) => `${gameId}|${date}`;

    function migrateDayKey(key) {
        const m = LEGACY_KEY.exec(key);
        const date = m && normalize(m[2]);
        return date ? dayKey(m[1], date) : key;
    }

    return { ordinal, normalize, monthName, weekday, displayCategory, buildTimeline, parseRequestDate, upcoming, monthGrid, matchesFilter, calendarSummary, daySlots, slotSuits, slotText, CALENDAR_FILTERS, CALENDAR_FILTER_LABELS, dayKey, migrateDayKey, MONTHS, WEEKDAYS };
})();

/* ── Link availability ─────────────────────────────────────────────────────── */
const LinkAvailability = (() => {
    const ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const START = /(?:Automatic on|Available starting(?: on)?|Earliest possible on|any time starting(?: on)?|Starting on) ([A-Z][a-z]+ \d{1,2})/i;
    const SCHOOL = /classroom|school|corridor|hallway|shujin|faculty|student council|practice building|laboratory/i;
    const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

    /* National holidays on each game's calendar (2009, 2011 and 2016 dates). */
    const HOLIDAYS = {
        p3: new Set(['4/29', '5/3', '5/4', '5/5', '7/20', '9/21', '9/22', '9/23', '10/12', '11/3', '11/23', '12/23', '1/1', '1/11']),
        p4: new Set(['4/29', '5/3', '5/4', '5/5', '7/18', '9/19', '9/23', '10/10', '11/3', '11/23', '12/23', '1/1', '1/9']),
        p5: new Set(['4/29', '5/3', '5/4', '5/5', '7/18', '8/11', '9/19', '9/22', '10/10', '11/3', '11/23', '12/23', '1/1', '1/9'])
    };

    function wordDate(text) {
        const month = MONTHS.indexOf(text.slice(0, 3).toLowerCase());
        return month < 0 ? null : DayPlanner.ordinal(`${month + 1}/${text.split(' ')[1] || ''}`);
    }

    const dayNames = text => new Set([...text.matchAll(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\b/g)].map(m => ABBR.indexOf(m[1])));

    /* Weekdays a schedule names, or null when it has no fixed days ("Weekdays - School Roof"). */
    function scheduledDays(schedule, date) {
        const text = (schedule || '').trim();
        if (!text) return null;
        if (/^(every|any) day/i.test(text)) return new Set([0, 1, 2, 3, 4, 5, 6]);
        const days = dayNames(text.split('(')[0].split(' - ')[0].split('/')[0].split('. ')[0]);
        const extra = /Also available during (.+?) until ([A-Z][a-z]+ \d{1,2})/.exec(text);
        if (extra) {
            const until = wordDate(extra[2]);
            const today = DayPlanner.ordinal(date);
            if (until !== null && today !== null && today <= until) dayNames(extra[1]).forEach(d => days.add(d));
        }
        return days.size ? days : null;
    }

    /* Persona 4 and Golden share a file: "Mon, Fri. Golden: Mon, Thu" is one schedule for each. */
    function editionOf(gameId, schedule) {
        const [original, golden] = String(schedule || '').split('. Golden: ');
        return golden && gameId === 'p4g' ? golden : original;
    }

    /* Which part of a schedule counts on a date. Some change with the calendar or the edition, written so people can
       read them too: "Mon, Fri. From 9/20 to 11/17: Tue, Wed. Also on 6/21. Not on 9/28. Golden: Mon, Thu".
       `sure` is true or false when the date itself is named. */
    function scheduleOn(gameId, schedule, date) {
        const full = editionOf(gameId, schedule);
        const today = DayPlanner.ordinal(date);
        const names = pattern => [...full.matchAll(pattern)].some(m => m[1].split(',').some(d => DayPlanner.ordinal(d.trim()) === today));
        if (today !== null && names(/Not on (\d[\d/, ]*)/g)) return { text: full, sure: false };
        if (today !== null && names(/Also on (\d[\d/, ]*)/g)) return { text: full, sure: true };
        let text = full.split(/\. (?:From \d|Also on \d|Not on \d)/)[0];
        for (const [, from, to, days] of full.matchAll(/From (\d+\/\d+)(?: to (\d+\/\d+))?: ([^.]+)/g)) {
            if (today !== null && today >= DayPlanner.ordinal(from) && (!to || today <= DayPlanner.ordinal(to))) text = days;
        }
        return { text, sure: /^away/i.test(text) ? false : null };
    }

    /* Whether a schedule covers a date: true, false, or null when it has no fixed days.
       Schedules name holidays apart from weekdays, as in "Mon, Thu - Classroom | Sundays & Holidays - Junes". */
    function meetsOn(gameId, schedule, date) {
        const { text, sure } = scheduleOn(gameId, schedule, date);
        if (sure !== null) return sure;
        const weekday = DayPlanner.weekday(gameId, date);
        if (HOLIDAYS[gameId.slice(0, 2)]?.has(DayPlanner.normalize(date))) {
            if (/Excluding[^)]*Holidays|During School Days|^Weekdays - [^|]*$/i.test(text)) return false;
            if (/Holidays/i.test(text)) return true;
        }
        if (weekday === 0 && /Sundays? (?:& |and |\(and )?(?:Certain )?Holidays/i.test(text)) return true;
        const days = scheduledDays(text, date);
        return days ? weekday !== null && days.has(weekday) : null;
    }

    function startOrdinal(trigger) {
        const m = START.exec(trigger || '');
        return m ? wordDate(m[1]) : null;
    }

    /* The one date a schedule rules out ("Except Jan 25"), if any. */
    function exceptOrdinal(schedule) {
        const m = /Except ([A-Z][a-z]+ \d{1,2})/.exec(schedule || '');
        return m ? wordDate(m[1]) : null;
    }

    function noteFor(schedule, time) {
        const notes = [];
        if (/irregular/i.test(schedule)) notes.push('Irregular days');
        if (/rainy/i.test(`${time} ${schedule}`)) notes.push('Not in the rain');
        if (/Won't appear after Rank Up/i.test(schedule)) notes.push('Away for 2 days after a rank up');
        if (/Excluding Holidays|During Holidays/i.test(schedule)) notes.push('Not on holidays');
        if (/During School Days/i.test(schedule)) notes.push('School days only');
        return notes.join('. ');
    }

    /* Break dates are not in the data, so a gap between known school days is only a hint. */
    function schoolWarning(timeline, today) {
        const exams = timeline.filter(d => d.guide && d.guide.category === 'exam').map(d => DayPlanner.ordinal(d.date));
        const next = exams.filter(d => d > today).sort((a, b) => a - b)[0];
        if (next !== undefined && next - today <= 7) return 'May be closed before exams';
        const school = timeline.filter(d => d.questions.length || (d.guide && d.guide.category === 'exam'));
        const gap = (before, after) => {
            const last = Math.max(...school.filter(d => d.month === before).map(d => DayPlanner.ordinal(d.date)));
            const first = Math.min(...school.filter(d => d.month === after).map(d => DayPlanner.ordinal(d.date)));
            return Number.isFinite(last) && Number.isFinite(first) && today > last && today < first;
        };
        return gap('July', 'September') || gap('December', 'January') ? 'School may be out' : '';
    }

    const baseName = arcana => arcana.split('(')[0].trim();
    const ORDER = { started: 0, canStart: 1, notTracked: 2 };

    /* Start dates from link_deadlines.json for links whose own data has none, by arcana. */
    function startsFor(rules, protagonist) {
        const out = {};
        (rules?.starts || []).forEach(s => { if (!s.protagonist || s.protagonist === protagonist) out[s.arcana] = s; });
        return out;
    }

    function forDay(gameId, day, timeline, links, rankOf, isPinned, starts = {}) {
        if (!day?.guide) return [];
        const slots = DayPlanner.daySlots(day.guide);
        if (!slots.daytime && !slots.evening) return [];
        const today = DayPlanner.ordinal(day.date);
        const weekday = DayPlanner.weekday(gameId, day.date);
        if (today === null || weekday === null) return [];
        const warning = schoolWarning(timeline, today);
        const options = [];
        links.forEach(([arcana, data]) => {
            const details = data.Details;
            if (!details) return;
            const schedule = details.Schedule || '';
            if (meetsOn(gameId, schedule, day.date) !== true) return;
            if (!DayPlanner.slotSuits(slots, details['Time of Day'])) return;
            if (exceptOrdinal(schedule) === today) return;
            const rank = rankOf(arcana);
            if (rank >= 10) return;
            const extra = starts[arcana];
            let start = startOrdinal(details.Trigger);
            if (start === null && extra) start = DayPlanner.ordinal(extra.date);
            const pinned = isPinned(arcana);
            // Not started and not yet possible to start: leave it out
            if (rank === 0 && !pinned && start !== null && today < start) return;
            const time = details['Time of Day'] || '';
            const atSchool = SCHOOL.test(details.Location || '') || /Exams|School Days/i.test(schedule);
            options.push({
                arcana, rank, pinned,
                group: rank > 0 || pinned ? 'started' : start !== null ? 'canStart' : 'notTracked',
                time: /^Evening/i.test(time) ? 'Evening' : time.split('(')[0].trim(),
                location: details.Location || '',
                note: noteFor(scheduleOn(gameId, schedule, day.date).text, time),
                warning: atSchool ? warning : '',
                requirement: rank === 0 ? details.Trigger || extra?.condition || '' : ''
            });
        });
        // P4 offers two versions of some links. Once one is tracked the other is not an option.
        const tracked = new Set(links.filter(([a]) => rankOf(a) > 0).map(([a]) => baseName(a)));
        return options
            .filter(o => !(o.rank === 0 && o.arcana.includes('(') && tracked.has(baseName(o.arcana))))
            .sort((a, b) => ORDER[a.group] - ORDER[b.group] || b.pinned - a.pinned ||
                !!a.warning - !!b.warning || b.rank - a.rank || a.arcana.localeCompare(b.arcana));
    }

    function irregularCount(links, date, rankOf) {
        return links.filter(([arcana, data]) => {
            const rank = rankOf(arcana);
            return data.Details && rank > 0 && rank < 10 && !scheduledDays(data.Details.Schedule, date);
        }).length;
    }

    return { scheduledDays, editionOf, scheduleOn, meetsOn, startOrdinal, startsFor, exceptOrdinal, schoolWarning, forDay, irregularCount };
})();

/* ── Can a link still be finished? ─────────────────────────────────────────── */
/* Counts every day that could work, so "not enough" is only said when even that falls short.
   Mirrors LinkForecast.kt. */
const LinkForecast = (() => {
    const CLOSED = new Set(['story', 'exam']);
    const SHOW_TARGET_DAYS = 45;
    const MISSED_DAYS = 7;

    /* An unmarked event day might still leave time, so it counts here. */
    function possibleSlots(guide) {
        const slots = DayPlanner.daySlots(guide);
        const maybe = !slots.known && !CLOSED.has(DayPlanner.displayCategory(guide));
        return maybe ? { daytime: true, evening: true } : slots;
    }

    function forDay(gameId, date, timeline, links, rankOf, isPinned, rules, protagonist) {
        const today = DayPlanner.ordinal(date);
        if (today === null || !rules) return [];
        const open = timeline.filter(d => d.guide)
            .map(d => ({ date: d.date, at: DayPlanner.ordinal(d.date), weekday: DayPlanner.weekday(gameId, d.date), slots: possibleSlots(d.guide) }))
            .filter(d => d.slots.daytime || d.slots.evening);
        const found = [];
        links.forEach(([arcana, data]) => {
            const details = data.Details;
            if (!details || /any ?time/i.test(details['Time of Day'] || '')) return;
            const rank = rankOf(arcana);
            if (rank >= 10) return;
            const tracked = rank > 0 || isPinned(arcana);
            const target = rules.targets.find(t => t.arcana === arcana && (!t.protagonist || t.protagonist === protagonist) && rank < t.rank);
            const goal = target ? target.rank : 10;
            const by = target ? target.by : rules.lastDay;
            const end = DayPlanner.ordinal(by);
            if (!target && !tracked) return;
            if (today > end) {
                if (target && today - end <= MISSED_DAYS) found.push({ arcana, status: 'missed', rank, goal, by, days: 0, needed: goal - rank, why: target.why });
                return;
            }
            const start = rank === 0 ? LinkAvailability.startOrdinal(details.Trigger) : null;
            const days = open.filter(d => {
                if (d.at < today || d.at > end || (start !== null && d.at < start)) return false;
                if (!DayPlanner.slotSuits(d.slots, details['Time of Day'])) return false;
                return d.weekday === null || LinkAvailability.meetsOn(gameId, details.Schedule, d.date) !== false;
            }).length;
            // The story finishes a link whose needed rank is reached, such as Councillor after rank 9
            if (!days && rules.targets.some(t => t.arcana === arcana && rank >= t.rank)) return;
            const needed = goal - rank;
            const status = days < needed ? 'out' : days < needed * 2 ? 'tight' : 'ok';
            if (status === 'ok' && !(target && end - today <= SHOW_TARGET_DAYS)) return;
            found.push({ arcana, status, rank, goal, by, days, needed, why: target ? target.why : '' });
        });
        return found.sort((a, b) => DayPlanner.ordinal(a.by) - DayPlanner.ordinal(b.by) || (a.days - a.needed) - (b.days - b.needed) || a.arcana.localeCompare(b.arcana));
    }

    function describe(f) {
        const days = `${f.days} day${f.days === 1 ? '' : 's'}`;
        const ranks = `${f.needed} rank${f.needed === 1 ? '' : 's'}`;
        if (f.status === 'missed') return `Rank ${f.goal} was due by ${f.by}`;
        return `${f.status === 'out' ? 'Not enough days: ' : ''}${days} left for ${ranks}, by ${f.by}`;
    }

    return { forDay, describe };
})();

/* ── Saved progress ────────────────────────────────────────────────────────── */
const PLANNER_GAMES = ['p3fes', 'p3p', 'p3r', 'p4', 'p4g', 'p5', 'p5r'];
const readJson = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; }
};

function loadPlannerState() {
    // A value of the wrong shape counts as no progress, so it cannot stop every screen from loading
    const map = (key, good) => Object.fromEntries(Object.entries(readJson(key, {})).filter(([, v]) => good(v)));
    S.slRanks = map('sl_ranks', v => Number.isFinite(Number(v)));
    S.socialStats = map('social_stats', v => Number.isInteger(v) && v >= 2 && v <= 6);
    S.completedDays = new Set([...plainTextSet(readJson('completed_days', []))].map(DayPlanner.migrateDayKey));
    S.dungeonSteps = plainTextSet(readJson('dungeon_steps', []));
    S.currentDays = map('current_days', v => typeof v === 'string' && /^\d{1,2}\/\d{1,2}$/.test(v));
}
loadPlannerState();
S.plan = { game: null, protagonist: null, data: null, date: null, month: null, list: false, others: false, year: false, filter: 'all' };

function slRankByKey(key) {
    if (S.maxedSl.has(key)) return 10;
    const rank = Number(S.slRanks[key]) || 0;
    return Math.min(10, Math.max(0, rank));
}

function slRank(arcana) { return slRankByKey(getSlPrefKey(S.game, arcana)); }

function setSlRankByKey(key, value) {
    const rank = Math.min(10, Math.max(0, Math.round(value)));
    if (rank === 0) delete S.slRanks[key]; else S.slRanks[key] = rank;
    saveLocal('sl_ranks', JSON.stringify(S.slRanks));
    if (rank === 10) {
        S.maxedSl.add(key);
        S.pinnedSl.delete(key);
        saveLocal('pinned_sl', JSON.stringify([...S.pinnedSl]));
    } else {
        S.maxedSl.delete(key);
    }
    saveLocal('maxed_sl', JSON.stringify([...S.maxedSl]));
}

/* A social stat's level. Level 1 is where everyone starts and is not saved. */
function setSocialStat(key, level) {
    if (level < 2) delete S.socialStats[key]; else S.socialStats[key] = level;
    saveLocal('social_stats', JSON.stringify(S.socialStats));
}

function stepSlRank(arcana, by) {
    const key = getSlPrefKey(S.game, arcana);
    setSlRankByKey(key, slRankByKey(key) + by);
    const series = SERIES.find(s => s.id === S.series);
    if (document.getElementById('slContent')) renderSlList(series?.color || '#2196F3');
    buildSlDetailScreen();
    document.querySelector(`[data-rank-step="${by}"]:not(:disabled)`)?.focus({ preventScroll: true });
}

function renderRankStepper(arcana) {
    const rank = slRank(arcana);
    return `<div class="rank-stepper" role="group" aria-label="Rank">
        <span class="rank-value">${rank === 10 ? 'Rank 10 (Max)' : `Rank ${rank} of 10`}</span>
        <span class="rank-track" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`).join('')}</span>
        <button type="button" class="step-btn" data-rank-step="-1" aria-label="Lower rank" ${rank === 0 ? 'disabled' : ''} onclick="stepSlRank('${esc(arcana)}', -1)">${ICONS.minus}</button>
        <button type="button" class="step-btn" data-rank-step="1" aria-label="Raise rank" ${rank === 10 ? 'disabled' : ''} onclick="stepSlRank('${esc(arcana)}', 1)">${ICONS.plus}</button>
    </div>`;
}

function setCurrentDay(gameId, date) {
    const normalized = DayPlanner.normalize(date);
    if (!normalized) return;
    S.currentDays[gameId] = normalized;
    saveLocal('current_days', JSON.stringify(S.currentDays));
}

function setDayDone(gameId, date, done) {
    const key = DayPlanner.dayKey(gameId, date);
    if (done) S.completedDays.add(key); else S.completedDays.delete(key);
    saveLocal('completed_days', JSON.stringify([...S.completedDays]));
}

/* Backup fields use the same names and formats as the Android app. */
function plannerBackupFields() {
    return {
        completedDayTasks: [...S.completedDays],
        dungeonSteps: [...S.dungeonSteps],
        currentDays: { ...S.currentDays },
        socialLinkRanks: { ...S.slRanks },
        socialStats: { ...S.socialStats },
        todayPrefs: allTodayPrefs()
    };
}

/* Restoring never lowers a rank, un-maxes a link or moves a date back. */
function restorePlannerBackup(data) {
    let restored = 0;
    if (Array.isArray(data.completedDayTasks)) {
        data.completedDayTasks.forEach(key => {
            if (!isPlainText(key)) return;
            S.completedDays.add(DayPlanner.migrateDayKey(key));
            restored++;
        });
        saveLocal('completed_days', JSON.stringify([...S.completedDays]));
    }
    const steps = plainTextSet(data.dungeonSteps);
    if (steps.size) {
        steps.forEach(key => S.dungeonSteps.add(key));
        restored += steps.size;
        saveLocal('dungeon_steps', JSON.stringify([...S.dungeonSteps]));
    }
    Object.entries(data.currentDays || {}).forEach(([gameId, date]) => {
        const incoming = DayPlanner.ordinal(String(date));
        if (!PLANNER_GAMES.includes(gameId) || incoming === null) return;
        const current = DayPlanner.ordinal(S.currentDays[gameId]);
        if (current === null || incoming > current) setCurrentDay(gameId, String(date));
        restored++;
    });
    Object.entries(data.socialLinkRanks || {}).forEach(([key, value]) => {
        const rank = Number(value);
        if (!isPlainText(key) || !Number.isInteger(rank) || rank < 1 || rank > 10) return;
        if (rank > slRankByKey(key)) setSlRankByKey(key, rank);
        restored++;
    });
    PLANNER_GAMES.forEach(game => Object.entries(Playthroughs.cleanProgress({ socialStats: data.socialStats }, game).socialStats).forEach(([key, level]) => {
        if (level > (S.socialStats[key] || 1)) setSocialStat(key, level);
        restored++;
    }));
    return restored + restoreTodayPrefs(data.todayPrefs);
}

/* ── Icons ─────────────────────────────────────────────────────────────────── */
const lineIcon = (body, size = 16) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICONS = {
    deadline: lineIcon('<path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>'),
    exam: lineIcon('<path d="m2 10 10-5 10 5-10 5-10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>'),
    unlock: lineIcon('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>'),
    event: lineIcon('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    story: lineIcon('<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2ZM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7Z"/>'),
    check: lineIcon('<path d="M20 6 9 17l-5-5"/>'),
    prev: lineIcon('<path d="m15 18-6-6 6-6"/>', 20),
    next: lineIcon('<path d="m9 18 6-6-6-6"/>', 20),
    plus: lineIcon('<path d="M12 5v14M5 12h14"/>'),
    minus: lineIcon('<path d="M5 12h14"/>'),
    swap: lineIcon('<path d="M17 3l4 4-4 4M21 7H7M7 21l-4-4 4-4M3 17h14"/>', 14)
};
const CATEGORY_LABELS = { deadline: 'Deadline', exam: 'Exams', unlock: 'Unlock', event: 'Event', story: 'Story', tip: 'Tip', free: 'Free day' };

/* ── Planner data ──────────────────────────────────────────────────────────── */
async function plannerFetch(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(response.statusText || `HTTP ${response.status}`);
    return response.json();
}

async function loadCrosswords() {
    // The puzzles are Royal's; the original P5 has a different set
    if (S.game !== 'p5r') return [];
    if (!S.crosswords) S.crosswords = await plannerFetch('./data/classroom/p5_crossword_answers.json');
    return S.crosswords;
}

async function loadTvQuizzes() {
    if (!S.game.startsWith('p5')) return [];
    if (!S.tvQuizzes) S.tvQuizzes = (await plannerFetch('./data/classroom/p5_tv_quiz_answers.json')).quizzes || [];
    return S.tvQuizzes;
}

function linkPath() {
    return S.game === 'p3p'
        ? `./data/social-links/p3p_${S.settings.p3pProtagonist === 'FEMC' ? 'femc' : 'male'}_social_links.json`
        : SL_PATHS[S.game];
}

async function loadPlan() {
    const game = S.game;
    const protagonist = S.settings.p3pProtagonist;
    if (S.plan.data && S.plan.game === game && S.plan.protagonist === protagonist) return S.plan.data;
    const [guides, classroom, crosswords, links, requests, deadlines, tvQuizzes, dungeons, endings] = await Promise.all([
        S.guidesData.day || plannerFetch('./data/guides/day_guides.json'),
        S.rawData[`classroom_${game}`] || plannerFetch(CLASSROOM_PATHS[game]),
        loadCrosswords(),
        plannerFetch(linkPath()),
        plannerFetch(REQUEST_PATHS[game]),
        plannerFetch('./data/guides/link_deadlines.json').catch(() => ({})),
        loadTvQuizzes().catch(() => []),
        loadDungeons(game).catch(() => []),
        plannerFetch('./data/guides/endings.json').catch(() => ({})),
        loadSocialStats()
    ]);
    S.guidesData.day = guides;
    const expanded = game === 'p5r' || game === 'p4g';
    const questions = flattenClassroom(classroom).filter(q => q.Answer && (expanded || !(q['P5R Exclusive'] || q['P4G Exclusive'])));
    const months = guides.find(g => g.gameId === game)?.months || [];
    const data = {
        months,
        timeline: DayPlanner.buildTimeline(months, questions, crosswords, tvQuizzes),
        links: linkEntries(links, game),
        requests: requestsForGame(normalizeListData(requests, 'requests'), game),
        rules: deadlines[game] || null,
        dungeons,
        endings: endings[game] || []
    };
    if (S.game !== game) return data;
    const sameGame = S.plan.game === game;
    S.plan = { game, protagonist, data, date: sameGame ? S.plan.date : null, month: sameGame ? S.plan.month : null, list: S.plan.list, others: false, year: sameGame && S.plan.year, route: sameGame && S.plan.route, filter: sameGame ? S.plan.filter || 'all' : 'all' };
    return data;
}

/* ── Planner screen ────────────────────────────────────────────────────────── */
function openToday() {
    S.guideTab = 'day';
    navigate('guides');
}

function viewedDayIndex(timeline) {
    const wanted = DayPlanner.ordinal(S.plan.date || S.currentDays[S.game]) || 0;
    const index = timeline.findIndex(d => DayPlanner.ordinal(d.date) >= wanted);
    return index < 0 ? timeline.length - 1 : index;
}

async function renderDayGuides(container, color) {
    const game = S.game;
    container.innerHTML = `<div class="planner-skeleton" role="status" aria-label="Loading day planner"><i></i><i></i></div>`;
    let data;
    try {
        data = await loadPlan();
    } catch (e) {
        if (S.game !== game || S.guideTab !== 'day') return;
        container.innerHTML = `<div class="empty-state">The day planner could not load (${escHtml(e.message)}). Check your connection, then try again.
            <div style="margin-top:12px"><button type="button" class="btn-quiet" onclick="buildGuidesScreen()">Try again</button></div></div>`;
        return;
    }
    if (S.game !== game || S.screen !== 'guides' || S.guideTab !== 'day') return;
    if (!data.timeline.length) {
        container.innerHTML = `<div class="empty-state">No calendar guide is available for this game yet.</div>`;
        return;
    }
    paintPlanner(container, data, color);
}

function repaintPlanner(scrollToToday) {
    const container = document.getElementById('guidesContent');
    const series = SERIES.find(s => s.id === S.series);
    if (!container || !S.plan.data) return;
    const focusKey = document.activeElement?.dataset?.k;
    const top = container.scrollTop;
    paintPlanner(container, S.plan.data, series?.color || '#2196F3');
    container.scrollTop = top;
    const target = focusKey && [...container.querySelectorAll('[data-k]')].find(el => el.dataset.k === focusKey && !el.disabled);
    if (target) target.focus({ preventScroll: true });
    const card = container.querySelector('.today-card');
    if (scrollToToday && card && card.getBoundingClientRect().top < container.getBoundingClientRect().top) {
        card.scrollIntoView({ block: 'start' });
    }
}

function paintPlanner(container, data, color) {
    const { months, timeline } = data;
    const index = viewedDayIndex(timeline);
    const day = timeline[index];
    const month = months.find(m => m.month === (S.plan.month || day.month)) || months[0];
    const ink = S.series === 'p4' ? '#0D0D12' : '#FFFFFF';
    const whole = !!(S.plan.year || S.plan.route);
    container.innerHTML = `
        <div class="planner" style="--game:${color};--game-ink:${ink}">
            <div class="planner-months" role="group" aria-label="Month">
                <button type="button" class="month-btn" data-plan="year" data-k="year" aria-pressed="${whole}">Whole game</button>
                ${months.map(m => `<button type="button" class="month-btn" data-plan="month" data-v="${escHtml(m.month)}" data-k="m-${escHtml(m.month)}" aria-pressed="${!whole && m === month}">${escHtml(m.month)}</button>`).join('')}
            </div>
            ${whole ? `<div class="planner-months" role="group" aria-label="Whole game">
                <button type="button" class="month-btn" data-plan="calendar" data-k="calendar" aria-pressed="${!S.plan.route}">Calendar</button>
                <button type="button" class="month-btn" data-plan="route" data-k="route" aria-pressed="${!!S.plan.route}">Route</button>
            </div>` : ''}
            ${S.plan.route ? renderRoutePlan(data) : S.plan.year ? renderYearCalendar(data) : `<div class="planner-grid">
                ${renderTodayCard(data, day, index)}
                ${renderMonthPanel(data, month, day)}
            </div>`}
        </div>`;
    container.querySelector('.month-btn[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

const daysLabel = n => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;

function plannerSection(title, body, action) {
    return `<section class="today-section">
        <div class="today-section-head"><h3>${title}</h3>${action || ''}</div>
        ${body}
    </section>`;
}

function renderTodayCard(data, day, index) {
    const { timeline, requests } = data;
    const saved = S.currentDays[S.game];
    const isToday = saved === day.date;
    const weekday = DayPlanner.weekday(S.game, day.date);
    const status = isToday ? 'Today in your playthrough' : saved ? 'Browsing' : 'Find the day you are on';
    const prev = timeline[index - 1];
    const next = timeline[index + 1];
    const done = S.completedDays.has(DayPlanner.dayKey(S.game, day.date));
    const sections = [];
    const prefs = todayPrefs();
    const shows = id => TodayPlan.shows(prefs, id);

    if (shows('ending')) sections.push(renderEndingSection(data, day));
    const events = shows('upcoming') ? DayPlanner.upcoming(timeline, day.date) : [];
    if (events.length) {
        sections.push(plannerSection('Coming up', `<ul class="event-list">${events.map(e => {
            const hidden = S.settings.noSpoilersMode && e.category === 'deadline';
            return `<li><div><strong>${hidden ? 'Story deadline' : escHtml(e.title)}</strong><span>${e.category === 'deadline' ? 'Deadline' : 'Starts'} ${e.date}</span></div>
                <b class="${e.daysAway <= 3 ? 'soon' : ''}">${daysLabel(e.daysAway)}</b></li>`;
        }).join('')}</ul>`));
    }

    const answer = (question, text) => `<div class="answer"><p>${escHtml(question || 'Question not available')}</p><strong>${escHtml(text)}</strong></div>`;
    const go = (action, label) => `<button type="button" class="link-btn" data-plan="${action}" data-k="${action}">${label}</button>`;
    if (day.questions.length && shows('answers')) {
        const exam = day.questions.some(q => (q.Kind || '').toLowerCase() === 'exam');
        sections.push(plannerSection(exam ? 'Exam answers' : 'Class answer', day.questions.map(q => answer(q.Question, q.Answer)).join(''), go('classroom', 'All answers')));
    }
    if (day.crosswords.length && shows('crosswords')) {
        sections.push(plannerSection('Crossword', day.crosswords.map(c => answer(c.clue, c.answer)).join(''), go('crosswords', 'All puzzles')));
    }
    if (day.tvQuizzes.length && shows('answers')) {
        sections.push(plannerSection('TV quiz tonight', day.tvQuizzes.map(t => answer(
            t.question || "Leblanc TV quiz show. Watch it at night; it doesn't use your time slot.",
            `${t.choice ? t.choice + ': ' : ''}${t.answer} (${t.reward || 'Knowledge +1'})`)).join(''), go('tvquiz', 'All quizzes')));
    }

    const place = shows('dungeon') && DungeonGuide.current(S.game, data.dungeons.filter(d => !hidesDungeon(S.game, d)), day.date, S.dungeonSteps);
    if (place) {
        const left = place.daysLeft === null ? '' : place.daysLeft === 0 ? 'Last day' : `${place.daysLeft} ${place.daysLeft === 1 ? 'day' : 'days'} left`;
        sections.push(plannerSection('Dungeon', `<ul class="event-list"><li><div><strong>${escHtml(place.dungeon.name)}</strong><span>${place.done ? `${place.done} of ${place.total} areas done. Next: ${escHtml(place.next)}` : `${place.total} areas`}</span></div>
            <b class="${place.daysLeft !== null && place.daysLeft <= 3 ? 'soon' : ''}">${left}</b></li></ul>`,
            `<button type="button" class="link-btn" data-plan="dungeon" data-v="${escHtml(place.dungeon.name)}" data-k="dungeon">${place.done ? 'Go on' : 'Open guide'}</button>`));
    }

    if (shows('route')) sections.push(renderRouteToday(data, day));
    if (shows('forecast')) sections.push(renderForecastSection(data, day, prefs));
    if (shows('links')) sections.push(renderLinksSection(data, day, prefs));

    const today = DayPlanner.ordinal(day.date);
    const due = requests.map(r => {
        const at = DayPlanner.ordinal(r.deadline);
        const open = DayPlanner.parseRequestDate(r.available);
        const left = at === null ? -1 : at - today;
        return open && DayPlanner.ordinal(open.date) <= today && left >= 0 && left <= 7 && !S.completedRequests.has(requestKey(S.game, r)) ? { r, left } : null;
    }).filter(Boolean).sort((a, b) => a.left - b.left);
    if (due.length && shows('requests')) {
        sections.push(plannerSection('Requests due soon', due.slice(0, 4).map(({ r, left }) => requestRow(r, `Due ${r.deadline}, ${daysLabel(left).toLowerCase()}`)).join(''), go('requests', 'All requests')));
    }
    const opening = requests.map(r => ({ r, open: DayPlanner.parseRequestDate(r.available) })).filter(x => x.open?.date === day.date);
    if (opening.length && shows('requests')) {
        const more = opening.length > 4 ? `<p class="hint">${opening.length - 4} more in Requests</p>` : '';
        sections.push(plannerSection(`${opening.length} request${opening.length === 1 ? '' : 's'} from today`,
            opening.slice(0, 4).map(({ r, open }) => requestRow(r, open.condition ? `Needs: ${open.condition}` : '')).join('') + more, go('requests', 'All requests')));
    }

    const changed = TodayPlan.count(prefs);
    const finished = !next && done;
    const actions = isToday
        ? `<button type="button" class="btn-primary" data-plan="end" data-k="main" ${finished ? 'disabled' : ''}>${finished ? 'Guide finished' : next ? 'End day' : 'Finish guide'}</button>`
        : `<button type="button" class="btn-primary" data-plan="set" data-k="main">I'm on this day</button>
           ${saved ? `<button type="button" class="btn-quiet" data-plan="back" data-k="back">Back to today</button>` : ''}`;

    return `<article class="today-card ${isToday ? 'is-today' : ''}">
        <header class="today-head">
            <button type="button" class="step-btn" data-plan="view" data-v="${prev ? prev.date : ''}" data-k="prev" aria-label="Previous day" ${prev ? '' : 'disabled'}>${ICONS.prev}</button>
            <div aria-live="polite"><h2>${day.month} ${day.date.split('/')[1]}</h2>
                <p>${weekday === null ? '' : `${DayPlanner.WEEKDAYS[weekday]}. `}${status}</p></div>
            <button type="button" class="step-btn" data-plan="view" data-v="${next ? next.date : ''}" data-k="next" aria-label="Next day" ${next ? '' : 'disabled'}>${ICONS.next}</button>
        </header>
        <div class="today-tools"><button type="button" class="link-btn" data-plan="prefs" data-k="prefs" aria-haspopup="dialog">Customize Today${changed ? ` (${changed})` : ''}</button></div>
        ${day.guide ? `<div class="today-guide">${shows('guide') ? `<h3>${escHtml(day.guide.title)}</h3><p>${escHtml(day.guide.description)}</p>` : ''}<p class="today-slots">${escHtml(DayPlanner.slotText(day.guide))}</p></div>` : ''}
        ${sections.join('')}
        <div class="today-actions">${actions}</div>
    </article>`;
}

function requestRow(request, note) {
    const done = S.completedRequests.has(requestKey(S.game, request));
    return `<button type="button" class="check-row" data-plan="request" data-v="${escHtml(requestKey(S.game, request))}" data-k="r-${escHtml(requestKey(S.game, request))}" aria-pressed="${done}">
        <span class="check-box">${done ? ICONS.check : ''}</span>
        <span><span class="check-title">${escHtml(request.name)}</span>${note ? `<span class="check-note">${escHtml(note)}</span>` : ''}</span>
    </button>`;
}

/* Uses the saved day, not the day being viewed. */
function visibleLinks(data) {
    const links = data.links.filter(([arcana]) => !(slRank(arcana) === 0 && hidesLink(S.game, arcana)));
    const shown = new Set(TodayPlan.visible(links.map(([a]) => a), todayPrefs(), a => S.pinnedSl.has(getSlPrefKey(S.game, a)), planEnding(data), S.settings.p3pProtagonist));
    return links.filter(([arcana]) => shown.has(arcana));
}

function renderForecastSection(data, day, prefs) {
    const ending = planEnding(data), protagonist = S.settings.p3pProtagonist;
    const all = LinkForecast.forDay(S.game, day.date, data.timeline, visibleLinks(data), slRank, wantedLinks(data), TodayPlan.rules(data.rules, ending), protagonist);
    const found = TodayPlan.warnings(all, prefs, data.rules, ending, protagonist);
    if (!found.length) return '';
    const row = f => {
        const name = getSlCharacterName(S.game, f.arcana);
        return `<button type="button" class="link-row has-pic" data-plan="link" data-v="${escHtml(f.arcana)}" data-k="f-${escHtml(f.arcana)}">
            ${linkAvatar(f.arcana)}
            <span class="link-top"><strong>${escHtml(name ? `${name}, ${f.arcana}` : f.arcana)}</strong><span>Rank ${f.rank} of ${f.goal}${prefs.romance === f.arcana ? ', romance' : ''}</span></span>
            <span class="link-line ${f.status === 'ok' || f.status === 'tight' ? '' : 'warn'}">${escHtml(LinkForecast.describe(f))}</span>
            ${f.why && !S.settings.noSpoilersMode ? `<span class="link-line">${escHtml(f.why)}</span>` : ''}
        </button>`;
    };
    const more = found.length > 5 ? `<button type="button" class="link-btn" data-plan="forecast" data-k="forecast" aria-expanded="${!!S.plan.forecast}">${S.plan.forecast ? 'Show fewer' : `Show ${found.length - 5} more`}</button>` : '';
    return plannerSection('Running out of time', found.slice(0, S.plan.forecast ? found.length : 5).map(row).join('') + more);
}

function renderLinksSection(data, day, prefs) {
    const visible = visibleLinks(data);
    const starts = LinkAvailability.startsFor(data.rules, S.settings.p3pProtagonist);
    const options = LinkAvailability.forDay(S.game, day, data.timeline, visible, slRank, wantedLinks(data), starts);
    if (!options.length) return '';
    const word = S.series === 'p5' ? 'Confidant' : 'Social Link';
    const started = options.filter(o => o.group === 'started');
    const others = options.filter(o => o.group !== 'started');
    const irregular = LinkAvailability.irregularCount(visible, day.date, slRank);
    const row = o => {
        const name = getSlCharacterName(S.game, o.arcana);
        const where = [o.time, o.location].filter(Boolean).join(', ');
        return `<button type="button" class="link-row has-pic" data-plan="link" data-v="${escHtml(o.arcana)}" data-k="l-${escHtml(o.arcana)}">
            ${linkAvatar(o.arcana)}
            <span class="link-top"><strong>${escHtml(name ? `${name}, ${o.arcana}` : o.arcana)}</strong><span>${escHtml(linkStatus(o.arcana, o.rank, prefs))}</span></span>
            ${where ? `<span class="link-line">${escHtml(where)}</span>` : ''}
            ${o.note ? `<span class="link-line">${escHtml(o.note)}</span>` : ''}
            ${o.warning ? `<span class="link-line warn">${escHtml(o.warning)}</span>` : ''}
            ${blockedByStats(o.arcana, o.rank)}
            ${o.requirement ? `<span class="link-line">${escHtml(o.requirement)}</span>` : ''}
        </button>`;
    };
    const body = [
        started.length ? started.map(row).join('') : `<p class="hint">None of the ${word.toLowerCase()}s you track usually meet today. Set a rank or pin one to see it here.</p>`,
        irregular ? `<p class="hint">${irregular} more you track ${irregular === 1 ? 'has' : 'have'} no fixed days. Check in game.</p>` : '',
        others.length ? `<button type="button" class="link-btn" data-plan="others" data-k="others" aria-expanded="${S.plan.others}">${S.plan.others ? 'Hide not started' : `Show ${others.length} not started`}</button>` : '',
        others.length && S.plan.others ? others.map(row).join('') : ''
    ].join('');
    return plannerSection(`${word}s usually free`, body);
}

function renderMonthPanel(data, month, viewed) {
    const cells = DayPlanner.monthGrid(S.game, month.month, data.timeline);
    const asList = S.plan.list || !cells.length;
    const days = month.days || [];
    const doneCount = days.filter(d => S.completedDays.has(DayPlanner.dayKey(S.game, DayPlanner.normalize(d.date)))).length;
    const pct = days.length ? Math.round(doneCount / days.length * 100) : 0;
    return `<section class="month-panel">
        <div class="month-head">
            <h2>${escHtml(month.month)}</h2>
            ${cells.length ? `<button type="button" class="btn-quiet" data-plan="layout" data-k="layout">${S.plan.list ? 'Calendar' : 'List'}</button>` : ''}
        </div>
        <p class="month-overview">${escHtml(days.length && days.every(d => hidesDay(S.game, d)) ? 'The overview stays hidden until you reach this month.' : month.overview || '')}</p>
        <div class="month-progress"><span>${doneCount} of ${days.length} days done</span><div class="req-progress-bar"><div class="req-progress-fill" style="width:${pct}%;background:var(--game)"></div></div></div>
        ${asList ? renderDayList(days) : renderCalendar(month.month, cells, viewed)}
    </section>`;
}

/* Every month at once, with filters and what is left from your day. */
function renderYearCalendar(data) {
    const saved = S.currentDays[S.game];
    const filter = DayPlanner.CALENDAR_FILTERS.includes(S.plan.filter) ? S.plan.filter : 'all';
    const sum = DayPlanner.calendarSummary(data.timeline, saved);
    const coming = DayPlanner.upcoming(data.timeline, saved || data.timeline[0]?.date || '');
    const chips = DayPlanner.CALENDAR_FILTERS.map(f => `<button type="button" class="month-btn" data-plan="filter" data-v="${f}" data-k="f-${f}" aria-pressed="${f === filter}">${DayPlanner.CALENDAR_FILTER_LABELS[f]}</button>`).join('');
    const months = data.months.map(m => {
        const cells = DayPlanner.monthGrid(S.game, m.month, data.timeline);
        if (!cells.length) return '';
        const count = filter === 'all' ? '' : cells.filter(c => DayPlanner.matchesFilter(c, filter)).length;
        return `<section class="month-panel year-month">
            <div class="month-head"><h2>${escHtml(m.month)}</h2>${count === '' ? '' : `<span class="year-count">${count} day${count === 1 ? '' : 's'}</span>`}</div>
            ${renderCalendar(m.month, cells, { date: null }, filter)}
        </section>`;
    }).join('');
    return `<section class="today-card year-summary">
            <h2>${saved ? `From your day, ${escHtml(saved)}` : 'The whole game'}</h2>
            <p>${sum.daysLeft} days left · ${sum.freeDays} with free time · ${sum.deadlines} deadline${sum.deadlines === 1 ? '' : 's'} · ${sum.examDays} exam days</p>
            ${coming.map(e => `<p class="year-next">${S.settings.noSpoilersMode && e.category === 'deadline' ? 'Story deadline' : escHtml(e.title)}: ${escHtml(e.date)}, ${e.daysAway === 1 ? 'tomorrow' : `in ${e.daysAway} days`}</p>`).join('')}
            ${saved ? '' : '<p class="hint">Set your current day in Today to count from it.</p>'}
        </section>
        <div class="planner-months year-filters" role="group" aria-label="Show">${chips}</div>
        <div class="year-grid">${months}</div>`;
}

function renderCalendar(month, cells, viewed, filter = 'all') {
    const saved = S.currentDays[S.game];
    const legend = new Set();
    let answers = false;
    const squares = cells.map(cell => {
        if (!cell) return '<span></span>';
        const category = cell.planned?.guide ? DayPlanner.displayCategory(cell.planned.guide) : '';
        const shown = filter === 'all' || DayPlanner.matchesFilter(cell, filter);
        const icon = shown && filter !== 'answers' ? ICONS[category] || '' : '';
        const hasAnswers = shown && !!cell.planned && (cell.planned.questions.length > 0 || cell.planned.crosswords.length > 0);
        const done = S.completedDays.has(DayPlanner.dayKey(S.game, cell.date));
        const isToday = cell.date === saved;
        if (icon) legend.add(category);
        answers = answers || hasAnswers;
        const label = [`${month} ${cell.day}`, icon ? CATEGORY_LABELS[category] : '', hasAnswers ? 'Answers' : '', done ? 'Completed' : '', isToday ? 'Today' : '', cell.planned ? '' : 'No guide entry'].filter(Boolean).join(', ');
        return `<button type="button" class="cal-cell ${isToday ? 'is-today' : ''} ${done ? 'is-done' : ''} ${shown ? '' : 'is-dim'}" data-plan="view" data-v="${cell.date}" data-k="c-${cell.date}" aria-label="${label}" ${cell.date === viewed.date ? 'aria-current="date"' : ''} ${cell.planned ? '' : 'disabled'}>
            <span class="cal-num">${cell.day}</span>
            <span class="cal-marks">${done ? `<i class="mark-done">${ICONS.check}</i>` : `${icon ? `<i class="mark-${category}">${icon}</i>` : ''}${hasAnswers ? '<i class="mark-dot"></i>' : ''}`}</span>
        </button>`;
    }).join('');
    const key = [...legend].map(c => `<li><i class="mark-${c}">${ICONS[c]}</i>${CATEGORY_LABELS[c]}</li>`).join('') + (answers ? '<li><i class="mark-dot"></i>Answers</li>' : '');
    return `<div class="cal-week" aria-hidden="true">${DayPlanner.WEEKDAYS.map(d => `<span>${d.slice(0, 3)}</span>`).join('')}</div>
        <div class="cal-grid">${squares}</div>
        ${key ? `<ul class="cal-legend">${key}</ul>` : ''}`;
}

/* No Spoilers Mode: days after yours that tell the story. With no day set, nothing is known to be ahead. */
const STORY_DAYS = new Set(['story', 'deadline', 'unlock', 'event']);
function hidesDay(gameId, day) {
    const today = DayPlanner.ordinal(S.currentDays[gameId]), at = DayPlanner.ordinal(DayPlanner.normalize(day.date));
    return S.settings.noSpoilersMode && today !== null && at !== null && at > today;
}

function renderDayList(days) {
    const saved = S.currentDays[S.game];
    return `<ul class="day-list">${days.map(d => {
        const date = DayPlanner.normalize(d.date);
        const category = DayPlanner.displayCategory(d);
        const done = S.completedDays.has(DayPlanner.dayKey(S.game, date));
        const hidden = STORY_DAYS.has(category) && hidesDay(S.game, d);
        return `<li class="${done ? 'is-done' : ''} ${date === saved ? 'is-today' : ''}">
            <button type="button" class="day-open" data-plan="view" data-v="${date}" data-k="d-${date}">
                <span class="day-date">${date}</span>
                <span class="day-body"><span class="day-title">${hidden ? 'Hidden until this day' : escHtml(d.title)}</span><span class="day-cat mark-${category}">${CATEGORY_LABELS[category] || 'Story'}</span>${hidden ? '' : `<span class="day-desc">${escHtml(d.description)}</span>`}</span>
            </button>
            <button type="button" class="step-btn day-check" data-plan="done" data-v="${date}" data-k="x-${date}" aria-pressed="${done}" aria-label="Mark ${date} done">${ICONS.check}</button>
        </li>`;
    }).join('')}</ul>`;
}

document.addEventListener('click', event => {
    const el = event.target.closest('[data-plan]');
    if (!el || el.disabled || !S.plan.data) return;
    const value = el.dataset.v;
    const { timeline } = S.plan.data;
    const day = timeline[viewedDayIndex(timeline)];
    switch (el.dataset.plan) {
        case 'month': S.plan.month = value; S.plan.year = S.plan.route = false; repaintPlanner(); break;
        case 'layout': S.plan.list = !S.plan.list; repaintPlanner(); break;
        case 'route': S.plan.route = true; S.plan.year = false; repaintPlanner(); break;
        case 'calendar': S.plan.year = true; S.plan.route = false; repaintPlanner(); break;
        case 'route-all': S.plan.routeAll = !S.plan.routeAll; repaintPlanner(); break;
        case 'route-pace': saveRoutePrefs({ pace: value }); repaintPlanner(); break;
        case 'route-dungeon': saveRoutePrefs({ dungeonDays: Number(value) }); repaintPlanner(); break;
        case 'route-skip': {
            const { skip } = routePrefs();
            saveRoutePrefs({ skip: skip.includes(value) ? skip.filter(a => a !== value) : [...skip, value] });
            repaintPlanner();
            break;
        }
        case 'year': S.plan.year = !(S.plan.year || S.plan.route); S.plan.route = false; repaintPlanner(); break;
        case 'filter': S.plan.filter = value; repaintPlanner(); break;
        case 'forecast': S.plan.forecast = !S.plan.forecast; repaintPlanner(); break;
        case 'others': S.plan.others = !S.plan.others; repaintPlanner(); break;
        case 'prefs': openTodayPrefs(); break;
        case 'view': S.plan.date = value; S.plan.month = null; S.plan.year = S.plan.route = false; repaintPlanner(true); break;
        case 'back': S.plan.date = null; S.plan.month = null; repaintPlanner(true); break;
        case 'set': setCurrentDay(S.game, day.date); S.plan.date = null; S.plan.month = null; repaintPlanner(true); break;
        case 'end': {
            setDayDone(S.game, day.date, true);
            const next = timeline[viewedDayIndex(timeline) + 1];
            if (next) setCurrentDay(S.game, next.date);
            S.plan.date = null; S.plan.month = null;
            repaintPlanner(true);
            break;
        }
        case 'done': setDayDone(S.game, value, !S.completedDays.has(DayPlanner.dayKey(S.game, value))); repaintPlanner(); break;
        case 'request':
            if (S.completedRequests.has(value)) S.completedRequests.delete(value); else S.completedRequests.add(value);
            saveLocal('completed_requests', JSON.stringify([...S.completedRequests]));
            repaintPlanner();
            break;
        case 'link':
            S.slData = S.plan.data.links; S.slQuery = '';
            navigate('sociallinks');
            openSlDetail(value);
            break;
        case 'classroom': S.listMode = 'classroom'; S.classroomFilter = 'all'; navigate('list'); break;
        case 'crosswords': S.listMode = 'classroom'; S.classroomFilter = 'crosswords'; navigate('list'); break;
        case 'tvquiz': S.listMode = 'classroom'; S.classroomFilter = 'tvquiz'; navigate('list'); break;
        case 'dungeon': S.guideTab = 'dungeon'; navigate('guides'); openDungeon(value); break;
        case 'requests': S.listMode = 'requests'; navigate('requests'); break;
    }
});

/* Summary line for the game hub. */
function todaySummary() {
    const saved = S.currentDays[S.game];
    if (!saved) return 'Set your in-game date to see answers, links and deadlines for each day';
    const weekday = DayPlanner.weekday(S.game, saved);
    return `${DayPlanner.monthName(saved)} ${saved.split('/')[1]}${weekday === null ? '' : `, ${DayPlanner.WEEKDAYS[weekday]}`}`;
}

/* ── Crosswords ────────────────────────────────────────────────────────────── */
function renderCrosswords(q, el, filterBarHtml) {
    if (!S.crosswords) {
        el.innerHTML = filterBarHtml + `<div class="planner-skeleton" role="status" aria-label="Loading crosswords"><i></i></div>`;
        loadCrosswords().then(() => {
            if (S.screen === 'list' && S.listMode === 'classroom' && S.classroomFilter === 'crosswords') setClassroomFilter('crosswords');
        }).catch(e => { el.innerHTML = filterBarHtml + `<div class="empty-state">Crosswords could not load (${escHtml(e.message)}). Check your connection and reopen this tab.</div>`; });
        return;
    }
    const has = text => foldText(text).includes(q);
    const list = S.crosswords.filter(c => !q || has(c.clue) || has(c.answer) || has(c.date) || `#${c.number}` === q || c.subClues.some(s => has(s.clue) || has(s.answer)));
    el.innerHTML = filterBarHtml + (list.length ? list.map(c => `
        <div class="qa-card">
            <div class="qa-date">${escHtml(c.date)}, puzzle ${c.number}</div>
            <div class="qa-question">${escHtml(c.clue)}</div>
            <div class="qa-answer">${escHtml(c.answer)}</div>
            ${c.subClues.length ? `<details class="qa-more"><summary>Helper clues (${c.subClues.length})</summary>${c.subClues.map(s => `<div class="qa-sub"><span>${escHtml(s.clue)}</span><strong>${escHtml(s.answer)}</strong></div>`).join('')}</details>` : ''}
        </div>`).join('') : `<div class="empty-state">No crossword matches that search</div>`);
}

/* ── TV quiz (P5/P5R, Leblanc TV) ─────────────────────────────────────────── */
function renderTvQuizzes(q, el, filterBarHtml) {
    if (!S.tvQuizzes) {
        el.innerHTML = filterBarHtml + `<div class="planner-skeleton" role="status" aria-label="Loading TV quiz answers"><i></i></div>`;
        loadTvQuizzes().then(() => {
            if (S.screen === 'list' && S.listMode === 'classroom' && S.classroomFilter === 'tvquiz') setClassroomFilter('tvquiz');
        }).catch(e => { el.innerHTML = filterBarHtml + `<div class="empty-state">TV quiz answers could not load (${escHtml(e.message)}). Check your connection and reopen this tab.</div>`; });
        return;
    }
    const has = text => foldText(text).includes(q);
    const list = S.tvQuizzes.filter(t => !q || has(t.question) || has(t.answer) || has(t.date));
    el.innerHTML = filterBarHtml
        + `<p class="qa-note">Watch the quiz show on the Leblanc TV on these Thursdays. A correct answer gives Knowledge +1 and does not use your time slot.</p>`
        + (list.length ? list.map(t => `
        <div class="qa-card">
            <div class="qa-date">${escHtml(t.date)} · ${escHtml(t.reward || 'Knowledge +1')}</div>
            ${t.question ? `<div class="qa-question">${escHtml(t.question)}</div>` : ''}
            <div class="qa-answer">${t.choice ? escHtml(t.choice) + '. ' : ''}${escHtml(t.answer)}</div>
            ${t.alsoWorded?.length ? `<div class="qa-sub"><span>Also worded: ${t.alsoWorded.map(escHtml).join(' / ')}</span></div>` : ''}
            ${t.note ? `<div class="qa-sub"><span>${escHtml(t.note)}</span></div>` : ''}
        </div>`).join('') : `<div class="empty-state">No TV quiz matches that search</div>`);
}

/* ── Ultimate personas ─────────────────────────────────────────────────────── */
function requiredMaxArcana(p) {
    const m = /Maxed\s+(?:Social Link|Confidant):\s*([A-Za-z ]+?)\s+Rank\s+10/i.exec(p.unlock || '');
    return m ? m[1].trim() : null;
}

// Link data uses "Hanged-Man", "Hanged Man" and "Strength (Soccer)"; unlock text uses "Hanged" and "Strength".
function canonicalArcana(arcana) {
    const base = arcana.split('(')[0].replace(/-/g, ' ').trim().toLowerCase();
    return base === 'hanged man' ? 'hanged' : base === 'wheel of fortune' ? 'fortune' : base;
}

function isArcanaMaxed(arcana) {
    const prefix = getSlPrefKey(S.game, '').toLowerCase();
    const wanted = canonicalArcana(arcana);
    return [...S.maxedSl].some(key => key.toLowerCase().startsWith(prefix) && canonicalArcana(key.slice(prefix.length)) === wanted);
}

function ultimateBadge(p) {
    const arcana = requiredMaxArcana(p);
    if (!arcana) return '';
    if (isArcanaMaxed(arcana)) return '<span class="ult-badge ult-open">Unlocked</span>';
    // P4 and P4G have no Judgement link to mark as maxed.
    const untracked = (S.game === 'p4' || S.game === 'p4g') && canonicalArcana(arcana) === 'judgement';
    return `<span class="ult-badge ${untracked ? '' : 'ult-locked'}">Max ${escHtml(arcana)}</span>`;
}

function sortUltimates(items) {
    const weight = ([name, p]) => isPersonaOwned(S.game, name) ? 2 : isArcanaMaxed(requiredMaxArcana(p)) ? 0 : 1;
    return [...items].sort((a, b) => weight(a) - weight(b) || (a[1].level ?? a[1].lvl ?? 0) - (b[1].level ?? b[1].lvl ?? 0));
}

/* ── Fusion tree ───────────────────────────────────────────────────────────── */
const TREE_DEPTH = 4;

function treeRecipes(name, isRoot) {
    const tree = S.fusion.tree;
    const key = `${isRoot ? 'root' : 'node'}:${name}`;
    if (!tree.cache[key]) {
        let recipes = calcFusionRecipes(name);
        // Triangle searches are slow, so only the target itself uses them.
        if (!recipes.length && isRoot && TRIANGLE_GAMES.has(S.game)) recipes = calcTriangleRecipes(name);
        tree.cache[key] = recipes;
    }
    const cost = combo => combo.reduce((sum, i) => sum + (isPersonaOwned(S.game, i.name) ? 0 : estimatePersonaCost(i.data.level ?? i.data.lvl ?? 0)), 0);
    return [...tree.cache[key]].sort((a, b) => cost(a) - cost(b));
}

function buildTreeNode(name, depth, seen) {
    const p = S.fusion.personaMap[name];
    const owned = isPersonaOwned(S.game, name);
    const leaf = { name, p, owned, children: [], total: 0, index: 0, cost: owned ? 0 : estimatePersonaCost(p.level ?? p.lvl ?? 0) };
    if (owned || depth >= TREE_DEPTH || seen.has(name)) return leaf;
    const recipes = treeRecipes(name, depth === 0);
    if (!recipes.length) return leaf;
    const index = (S.fusion.tree.picks[name] || 0) % recipes.length;
    const path = new Set(seen).add(name);
    const children = recipes[index].map(i => buildTreeNode(i.name, depth + 1, path));
    return { ...leaf, children, total: recipes.length, index, cost: children.reduce((sum, c) => sum + c.cost, 0) };
}

function selectTreeTarget(name) {
    S.fusion.tree = { target: name, picks: {}, cache: S.fusion.tree?.cache || {} };
    S.fusion.mode = 'tree';
    buildFusionScreen();
    syncHash();
}

function swapTreeRecipe(name) {
    S.fusion.tree.picks[name] = (S.fusion.tree.picks[name] || 0) + 1;
    renderFusionTree();
    [...document.querySelectorAll('[data-swap]')].find(el => el.dataset.swap === name)?.focus({ preventScroll: true });
}

function clearTreeTarget() {
    S.fusion.tree = null;
    buildFusionScreen();
    syncHash();
}

function renderTreeNode(node) {
    const p = node.p;
    return `<li><div class="tree-node ${node.owned ? 'is-owned' : ''}">
            <button type="button" class="tree-name" onclick="jumpToPersona('${esc(node.name)}')"><strong>${escHtml(node.name)}</strong>
                <span>${escHtml(p.arcana || p.race || '')}, Lv. ${p.level ?? p.lvl ?? '?'}${!node.owned && !node.children.length ? `, about ¥${node.cost.toLocaleString()}` : ''}</span></button>
            ${node.owned ? '<span class="owned-badge">Owned</span>' : ultimateBadge(p)}
            ${node.total > 1 ? `<button type="button" class="btn-quiet tree-swap" data-swap="${escHtml(node.name)}" onclick="swapTreeRecipe('${esc(node.name)}')" aria-label="Next recipe for ${escHtml(node.name)}">${ICONS.swap}${node.index + 1}/${node.total}</button>` : ''}
        </div>${node.children.length ? `<ul>${node.children.map(renderTreeNode).join('')}</ul>` : ''}</li>`;
}

function renderFusionTree() {
    const series = SERIES.find(s => s.id === S.series);
    const color = series?.color || '#2196F3';
    const placeholder = document.getElementById('fusionDetailPlaceholder');
    const pane = document.getElementById('fusionDetailContent');
    const target = S.fusion.tree?.target;
    if (!target || !S.fusion.personaMap[target]) return renderFusionList();
    pane?.classList.remove('is-list');
    const root = buildTreeNode(target, 0, new Set());
    const html = `<div class="fusion-tree">
        <div class="tree-head"><div><h2>${escHtml(target)}</h2>
            <p>${root.owned ? 'You already own this persona' : root.children.length ? `About ¥${root.cost.toLocaleString()} to summon the rest. Estimated from level.` : 'No recipe found. It may need a special or conditional fusion.'}</p></div>
            ${readFusionList().targets.includes(target) ? '<button type="button" class="btn-quiet" onclick="clearTreeTarget()">To the list</button>'
                : `<button type="button" class="btn-quiet" onclick="S.fusion.tree = null; addToFusionList('${esc(target)}')">Add to list</button>`}</div>
        <ul class="tree-root">${renderTreeNode(root)}</ul>
        <p class="hint">Branches stop at personas you own, at repeats, and after ${TREE_DEPTH} levels.</p>
    </div>`;
    if (isTablet()) {
        renderFusionPersonaList(color);
        placeholder.style.display = 'none';
        pane.style.display = 'flex';
        document.getElementById('fusionDetailTitle').textContent = 'Fusion tree';
        document.getElementById('fusionRecipeContent').innerHTML = html;
    } else {
        document.getElementById('fusionContent').innerHTML = html;
    }
}
