const DATE_RE = /^\s*(\d{1,2})\/(\d{1,2})(?!\d)/;
const LEGACY_KEY = /^(p3fes|p3p|p3r|p4g|p4|p5r|p5)_[A-Za-z]+_(\d{1,2}\/\d{1,2})_.*$/;
const LENGTHS = [30, 31, 30, 31, 31, 30, 31, 30, 31, 31, 28, 31];
const MONTHS = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const daysBefore = index => LENGTHS.slice(0, index).reduce((a, b) => a + b, 0);

export const DayPlanner = {
  MONTHS,
  WEEKDAYS,
  ordinal(text) {
    const m = DATE_RE.exec(text || '');
    if (!m) return null;
    const month = Number(m[1]);
    const day = Number(m[2]);
    if (month < 1 || month > 12) return null;
    const index = (month + 8) % 12;
    return day >= 1 && day <= LENGTHS[index] ? daysBefore(index) + day : null;
  },
  normalize(text) {
    if (this.ordinal(text) === null) return null;
    const m = DATE_RE.exec(text);
    return `${Number(m[1])}/${Number(m[2])}`;
  },
  monthName(date) {
    const m = DATE_RE.exec(date || '');
    return m ? MONTHS[(Number(m[1]) + 8) % 12] : '';
  },
  weekday(gameId, date) {
    const at = this.ordinal(date);
    if (at === null) return null;
    const anchor = gameId.startsWith('p3') ? 3 : /^p[45]/.test(gameId) ? 5 : null;
    if (anchor === null) return null;
    if (gameId.startsWith('p4') && at > daysBefore(11)) return null;
    return (anchor + at - 1) % 7;
  },
  displayCategory(guide) {
    const category = (guide?.category || 'story').toLowerCase();
    return category === 'deadline' && /mission start/i.test(guide.title || '') ? 'unlock' : category;
  },
  buildTimeline(months, questions, crosswords) {
    const guides = new Map();
    (months || []).forEach(m => (m.days || []).forEach(d => {
      const date = this.normalize(d.date);
      if (date) guides.set(date, d);
    }));
    const guideMonths = new Set([...guides.keys()].map(d => this.monthName(d)));
    const days = new Map();
    const dayFor = date => {
      if (!days.has(date)) days.set(date, { date, month: this.monthName(date), guide: guides.get(date) || null, questions: [], crosswords: [] });
      return days.get(date);
    };
    guides.forEach((_, date) => dayFor(date));
    const join = (rows, dateOf, field) => (rows || []).forEach(row => {
      const date = this.normalize(dateOf(row));
      if (date && (!guideMonths.size || guideMonths.has(this.monthName(date)))) dayFor(date)[field].push(row);
    });
    join(questions, q => q.Date, 'questions');
    join(crosswords, c => c.date, 'crosswords');
    return [...days.values()].sort((a, b) => this.ordinal(a.date) - this.ordinal(b.date));
  },
  upcoming(timeline, from) {
    const today = this.ordinal(from);
    if (today === null) return [];
    const guided = timeline.filter(d => d.guide).map(d => ({
      at: this.ordinal(d.date), date: d.date, guide: d.guide, category: this.displayCategory(d.guide)
    }));
    const exams = new Set(guided.filter(d => d.category === 'exam').map(d => d.at));
    const deadline = guided.find(d => d.at > today && d.category === 'deadline');
    const exam = guided.find(d => d.at > today && exams.has(d.at) && !exams.has(d.at - 1) && !exams.has(d.at - 2));
    return [deadline, exam].filter(Boolean).map(d => ({
      date: d.date,
      category: d.category,
      title: d.guide.title.replace(/^DEADLINE: /, '').split(' (day ')[0],
      daysAway: d.at - today
    })).sort((a, b) => a.daysAway - b.daysAway);
  },
  dayKey(gameId, date) {
    return `${gameId}|${date}`;
  },
  migrateDayKey(key) {
    const m = LEGACY_KEY.exec(key);
    const date = m && DayPlanner.normalize(m[2]);
    return date ? DayPlanner.dayKey(m[1], date) : key;
  },
  nextDate(date) {
    const m = DATE_RE.exec(date || '');
    if (!m) return null;
    let month = Number(m[1]);
    let day = Number(m[2]);
    const idx = (month + 8) % 12;
    if (day < LENGTHS[idx]) return `${month}/${day + 1}`;
    const nextIdx = (idx + 1) % 12;
    const nextMonth = (nextIdx + 3) % 12 + 1;
    return `${nextMonth}/1`;
  },
  parseRequestDate(available) {
    const date = this.normalize(available);
    if (!date) return null;
    const rest = String(available).slice(DATE_RE.exec(available)[0].length).replace(/^[\s,†*]+|[\s,†*]+$/g, '');
    return { date, condition: rest || null };
  }
};

const ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const START_RE = /(?:Automatic on|Available starting(?: on)?|Earliest possible on|any time starting(?: on)?|Starting on) ([A-Z][a-z]+ \d{1,2})/i;
const SCHOOL_RE = /classroom|school|corridor|hallway|shujin|faculty|student council|practice building|laboratory/i;
const BUSY_CATS = new Set(['story', 'event', 'exam']);

/* Which halves of a day are yours. The guide marks this per date in `free`; a story, event or exam
   day without a mark is unknown, so neither half is offered but nothing is claimed about it either.
   docs/planner.js and DaySlots.kt match this. */
export const DaySlots = {
  of(guide) {
    const free = guide?.free;
    if (free) return { daytime: free === 'both' || free === 'day', evening: free === 'both' || free === 'evening', known: true };
    const open = !(guide && BUSY_CATS.has(DayPlanner.displayCategory(guide)));
    return { daytime: open, evening: open, known: open };
  },
  /* A link with no fixed time, or one that moves between the two, can use either half. */
  suits(slots, time) {
    const daytime = /daytime/i.test(time || '');
    const evening = /evening/i.test(time || '');
    if (daytime === evening) return slots.daytime || slots.evening;
    return daytime ? slots.daytime : slots.evening;
  },
  text(guide) {
    if (!guide) return '';
    const { daytime, evening, known } = this.of(guide);
    if (!known) return "The guide doesn't say if you get free time";
    if (daytime && evening) return 'Free in the daytime and evening';
    if (daytime) return 'Free in the daytime, evening is taken';
    if (evening) return 'Free in the evening, daytime is taken';
    return 'No free time';
  }
};
const GROUP_ORDER = { started: 0, canStart: 1, notTracked: 2 };

/* National holidays on each game's calendar (2009, 2011 and 2016 dates). */
const HOLIDAYS = {
    p3: new Set(['4/29', '5/3', '5/4', '5/5', '7/20', '9/21', '9/22', '9/23', '10/12', '11/3', '11/23', '12/23', '1/1', '1/11']),
    p4: new Set(['4/29', '5/3', '5/4', '5/5', '7/18', '9/19', '9/23', '10/10', '11/3', '11/23', '12/23', '1/1', '1/9']),
    p5: new Set(['4/29', '5/3', '5/4', '5/5', '7/18', '8/11', '9/19', '9/22', '10/10', '11/3', '11/23', '12/23', '1/1', '1/9'])
};

function wordDate(text) {
  const month = SHORT_MONTHS.indexOf(String(text || '').slice(0, 3).toLowerCase());
  return month < 0 ? null : DayPlanner.ordinal(`${month + 1}/${String(text).split(' ')[1] || ''}`);
}

const dayNames = text => new Set([...String(text || '').matchAll(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\b/g)].map(m => ABBR.indexOf(m[1])));

function noteFor(schedule, time) {
  const notes = [];
  if (/irregular/i.test(schedule)) notes.push('Irregular days');
  if (/rainy/i.test(`${time} ${schedule}`)) notes.push('Not in the rain');
  if (/Won't appear after Rank Up/i.test(schedule)) notes.push('Away for 2 days after a rank up');
  if (/Excluding Holidays|During Holidays/i.test(schedule)) notes.push('Not on holidays');
  if (/During School Days/i.test(schedule)) notes.push('School days only');
  return notes.join('. ');
}

function schoolWarning(timeline, today) {
  const exams = (timeline || []).filter(d => d.guide && d.guide.category === 'exam').map(d => DayPlanner.ordinal(d.date));
  const next = exams.filter(d => d > today).sort((a, b) => a - b)[0];
  if (next !== undefined && next - today <= 7) return 'May be closed before exams';
  const school = (timeline || []).filter(d => d.questions?.length || (d.guide && d.guide.category === 'exam'));
  const gap = (before, after) => {
    const last = Math.max(...school.filter(d => d.month === before).map(d => DayPlanner.ordinal(d.date)));
    const first = Math.min(...school.filter(d => d.month === after).map(d => DayPlanner.ordinal(d.date)));
    return Number.isFinite(last) && Number.isFinite(first) && today > last && today < first;
  };
  return gap('July', 'September') || gap('December', 'January') ? 'School may be out' : '';
}

const P5_CONFIDANT_UNLOCKS = {
  Magician: '4/15',
  Chariot: '4/12',
  Lovers: '4/15',
  Hierophant: '4/20',
  Death: '4/18',
  Moon: '5/6',
  Sun: '5/6',
  'Hanged-Man': '5/6',
  'Hanged Man': '5/6',
  Councillor: '5/13',
  Strength: '5/18',
  Temperance: '5/24',
  Faith: '5/30',
  Justice: '6/10',
  Emperor: '6/18',
  Fortune: '6/22',
  Devil: '6/23',
  Priestess: '6/24',
  Star: '6/25',
  Judgement: '7/9',
  Hermit: '8/31',
  Tower: '9/4',
  Empress: '10/30'
};

const P5_CONFIDANT_CUTOFFS = {
  Sun: '11/13',
  Councillor: '11/17',
  Justice: '11/17'
};

const P3P_MALE_UNLOCKS = {
  Magician: '4/23',
  Chariot: '4/24',
  Strength: '4/24',
  Hierophant: '4/25',
  Emperor: '4/27',
  Moon: '4/28',
  Hermit: '4/29',
  'Hanged-Man': '5/6',
  Justice: '5/7',
  Tower: '5/21',
  Temperance: '5/22',
  Devil: '5/28',
  Fortune: '6/17',
  Priestess: '6/19',
  Lovers: '7/24',
  Star: '8/5',
  Sun: '8/9',
  Empress: '11/21',
  Aeon: '1/8'
};

const P3P_FEMC_UNLOCKS = {
  Magician: '4/23',
  Chariot: '4/24',
  Hierophant: '4/25',
  Emperor: '4/27',
  'Hanged-Man': '5/6',
  Hermit: '5/8',
  Tower: '5/21',
  Temperance: '5/22',
  Star: '5/26',
  Devil: '5/28',
  Priestess: '6/19',
  Lovers: '7/24',
  Sun: '8/9',
  Strength: '8/11',
  Justice: '9/1',
  Moon: '9/7',
  Fortune: '11/9',
  Empress: '11/21',
  Aeon: '1/8'
};

const P3P_FEMC_CUTOFFS = {
  Moon: '10/4',
  Fortune: '12/31'
};

/* Persona 4 and Golden share a file: "Mon, Fri. Golden: Mon, Thu" is one schedule for each. */
export function editionOf(gameId, schedule) {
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

export const LinkAvailability = {
  editionOf,
  scheduledDays(schedule, date) {
    const text = String(schedule || '').trim();
    if (!text) return null;
    if (/^(every|any) day/i.test(text)) return new Set([0, 1, 2, 3, 4, 5, 6]);
    const base = text.split('. ')[0].replace(/\([^)]*\)/g, ' ').split(' - ')[0];
    const days = dayNames(base);
    const extra = /Also available during (.+?) until ([A-Z][a-z]+ \d{1,2})/.exec(text);
    if (extra) {
      const until = wordDate(extra[2]);
      const today = DayPlanner.ordinal(date);
      if (until !== null && today !== null && today <= until) dayNames(extra[1]).forEach(d => days.add(d));
    }
    return days.size ? days : null;
  },
  /* Whether a schedule covers a date: true, false, or null when it has no fixed days.
     Schedules name holidays apart from weekdays, as in "Mon, Thu - Classroom | Sundays & Holidays - Junes". */
  meetsOn(gameId, schedule, date) {
      const { text, sure } = scheduleOn(gameId, schedule, date);
      if (sure !== null) return sure;
      const weekday = DayPlanner.weekday(gameId, date);
      if (HOLIDAYS[gameId.slice(0, 2)]?.has(DayPlanner.normalize(date))) {
          if (/Excluding[^)]*Holidays|During School Days|^Weekdays - [^|]*$/i.test(text)) return false;
          if (/Holidays/i.test(text)) return true;
      }
      if (weekday === 0 && /Sundays? (?:& |and |\(and )?(?:Certain )?Holidays/i.test(text)) return true;
      const days = this.scheduledDays(text, date);
      return days ? weekday !== null && days.has(weekday) : null;
  },
  isAvailableOn(gameId, linkInfo, date) {
    const weekday = DayPlanner.weekday(gameId, date);
    if (weekday === null) return false;
    const today = DayPlanner.ordinal(date);
    const startMatch = START_RE.exec(linkInfo.trigger || linkInfo.requirements || '');
    const startAt = startMatch ? wordDate(startMatch[1]) : null;
    if (startAt !== null && today !== null && today < startAt) return false;
    return this.meetsOn(gameId, linkInfo.schedule || linkInfo.availability, date) === true;
  },
  forDay(gameId, dayEntry, timeline, linksObj, { rankOf = () => 0, isPinned = () => false, isHidden = () => false, deadlines = null, femc = false } = {}) {
    const slots = DaySlots.of(dayEntry?.guide);
    if (!slots.daytime && !slots.evening) return [];
    const today = DayPlanner.ordinal(dayEntry?.date);
    const weekday = DayPlanner.weekday(gameId, dayEntry?.date);
    if (today === null || weekday === null) return [];
    if (gameId === 'p5' && today > DayPlanner.ordinal('12/22')) return [];
    if (gameId === 'p4' && today > DayPlanner.ordinal('12/24') && today < DayPlanner.ordinal('3/20')) return [];
    const warning = schoolWarning(timeline, today);
    const cutoffByArcana = new Map();
    if (gameId === 'p5' || gameId === 'p5r') {
      for (const [a, dateStr] of Object.entries(P5_CONFIDANT_CUTOFFS)) {
        const d = DayPlanner.ordinal(dateStr);
        if (d !== null) cutoffByArcana.set(a, d);
      }
    }
    if (gameId === 'p3p' && femc) {
      for (const [a, dateStr] of Object.entries(P3P_FEMC_CUTOFFS)) {
        const d = DayPlanner.ordinal(dateStr);
        if (d !== null) cutoffByArcana.set(a, d);
      }
    }
    for (const t of deadlines?.targets || []) {
      if (t.protagonist === 'FEMC' && !femc) continue;
      if (t.protagonist === 'MALE' && femc) continue;
      const a = t.arcana || t.link;
      if (a === 'Faith') continue; // Faith resumes Ranks 6-10 in P5R 3rd semester
      const d = DayPlanner.ordinal(t.by || t.deadline);
      if (a && d !== null && (!cutoffByArcana.has(a) || d < cutoffByArcana.get(a))) {
        cutoffByArcana.set(a, d);
      }
    }
    const startByArcana = new Map();
    for (const s of deadlines?.starts || []) {
      if (s.protagonist === 'FEMC' && !femc) continue;
      if (s.protagonist === 'MALE' && femc) continue;
      const d = DayPlanner.ordinal(s.date);
      if (s.arcana && d !== null) startByArcana.set(s.arcana, d);
    }
    const entries = Object.entries(linksObj || {});
    const options = [];
    for (const [arcana, data] of entries) {
      if (isHidden(arcana)) continue;
      const details = data?.Details;
      if (!details) continue;
      const schedule = details.Schedule || '';
      if (this.meetsOn(gameId, schedule, dayEntry.date) !== true) continue;
      if (!DaySlots.suits(slots, details['Time of Day'])) continue;
      const except = /Except ([A-Z][a-z]+ \d{1,2})/.exec(schedule);
      if (except && wordDate(except[1]) === today) continue;
      const rank = rankOf(arcana);
      if (rank >= 10) continue;
      const startMatch = START_RE.exec(details.Trigger || '');
      let startAt = startMatch ? wordDate(startMatch[1]) : null;
      const baseArcana = arcana.split('(')[0].trim();
      if (startAt === null) {
        const ruleStart = startByArcana.get(arcana) ?? startByArcana.get(baseArcana) ?? null;
        if (ruleStart !== null) startAt = ruleStart;
      }
      if (startAt === null && (gameId === 'p5' || gameId === 'p5r')) {
        const knownStart = P5_CONFIDANT_UNLOCKS[arcana] || P5_CONFIDANT_UNLOCKS[baseArcana];
        if (knownStart) startAt = DayPlanner.ordinal(knownStart);
      }
      if (startAt === null && gameId === 'p3p') {
        const p3pMap = femc ? P3P_FEMC_UNLOCKS : P3P_MALE_UNLOCKS;
        const knownStart = p3pMap[arcana] || p3pMap[baseArcana];
        if (knownStart) startAt = DayPlanner.ordinal(knownStart);
      }
      if (rank === 0 && startAt !== null && today < startAt) continue;
      const cutoffAt = cutoffByArcana.get(arcana) ?? cutoffByArcana.get(baseArcana) ?? null;
      if (cutoffAt !== null && today > cutoffAt) continue;
      const pinned = Boolean(isPinned(arcana));
      const time = details['Time of Day'] || '';
      const atSchool = SCHOOL_RE.test(details.Location || '') || /Exams|School Days/i.test(schedule);
      options.push({
        arcana,
        rank,
        pinned,
        group: rank > 0 || pinned ? 'started' : startAt !== null ? 'canStart' : 'notTracked',
        time: /^Evening/i.test(time) ? 'Evening' : time.split('(')[0].trim(),
        location: details.Location || '',
        note: noteFor(scheduleOn(gameId, schedule, dayEntry.date).text, time) || undefined,
        warning: atSchool && warning ? warning : undefined
      });
    }
    const baseName = a => a.split('(')[0].trim();
    const tracked = new Set(entries.filter(([a]) => rankOf(a) > 0).map(([a]) => baseName(a)));
    return options
      .filter(o => !(o.rank === 0 && o.arcana.includes('(') && tracked.has(baseName(o.arcana))))
      .sort((a, b) => GROUP_ORDER[a.group] - GROUP_ORDER[b.group] || Number(b.pinned) - Number(a.pinned) ||
        Number(Boolean(a.warning)) - Number(Boolean(b.warning)) || b.rank - a.rank || a.arcana.localeCompare(b.arcana));
  },
  deadlineWarnings(gameId, date, deadlinesData, socialLinkRanks = {}, maxedSocialLinks = [], { femc = false } = {}) {
    if (!deadlinesData) return [];
    const today = DayPlanner.ordinal(date);
    if (today === null) return [];
    const warnings = [];
    for (const target of deadlinesData.targets || []) {
      if (target.protagonist === 'FEMC' && !femc) continue;
      if (target.protagonist === 'MALE' && femc) continue;
      const arcana = target.arcana || target.link;
      if (!arcana) continue;
      const key = gameId === 'p3p' ? `p3p_${femc ? 'femc' : 'male'}_${arcana}` : `${gameId}_${arcana}`;
      if (maxedSocialLinks.includes(key)) continue;
      const rank = socialLinkRanks[key] || 0;
      const wantRank = target.rank || 10;
      if (rank >= wantRank) continue;
      const deadlineAt = DayPlanner.ordinal(target.by || target.deadline);
      if (deadlineAt === null || deadlineAt < today) continue;
      const daysLeft = deadlineAt - today;
      const ranksNeeded = wantRank - rank;
      if (daysLeft <= ranksNeeded * 5) {
        warnings.push({
          arcana,
          currentRank: rank,
          targetRank: wantRank,
          deadline: target.by || target.deadline,
          daysLeft,
          note: target.note || target.why || ''
        });
      }
    }
    return warnings.sort((a, b) => a.daysLeft - b.daysLeft);
  },
  isBusyDay(guide) {
    const slots = DaySlots.of(guide);
    return !slots.daytime && !slots.evening;
  }
};
