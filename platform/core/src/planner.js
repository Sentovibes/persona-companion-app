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
  }
};

const ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const START_RE = /(?:Automatic on|Available starting(?: on)?|Earliest possible on|any time starting(?: on)?|Starting on) ([A-Z][a-z]+ \d{1,2})/i;
const BUSY_CATS = new Set(['story', 'event', 'exam']);

function wordDate(text) {
  const month = SHORT_MONTHS.indexOf(String(text || '').slice(0, 3).toLowerCase());
  return month < 0 ? null : DayPlanner.ordinal(`${month + 1}/${String(text).split(' ')[1] || ''}`);
}

const dayNames = text => new Set([...String(text || '').matchAll(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\b/g)].map(m => ABBR.indexOf(m[1])));

export const LinkAvailability = {
  scheduledDays(schedule, date) {
    const text = String(schedule || '').trim();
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
  },
  isAvailableOn(gameId, linkInfo, date) {
    const weekday = DayPlanner.weekday(gameId, date);
    if (weekday === null) return false;
    const today = DayPlanner.ordinal(date);
    const startMatch = START_RE.exec(linkInfo.trigger || linkInfo.requirements || '');
    const startAt = startMatch ? wordDate(startMatch[1]) : null;
    if (startAt !== null && today !== null && today < startAt) return false;
    const days = this.scheduledDays(linkInfo.schedule || linkInfo.availability, date);
    return days ? days.has(weekday) : false;
  },
  deadlineWarnings(gameId, date, deadlinesData, socialLinkRanks = {}, maxedSocialLinks = []) {
    if (!deadlinesData) return [];
    const today = DayPlanner.ordinal(date);
    if (today === null) return [];
    const warnings = [];
    for (const target of deadlinesData.targets || []) {
      const arcana = target.arcana || target.link;
      if (!arcana) continue;
      const key = `${gameId}_${arcana}`;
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
          note: target.note || ''
        });
      }
    }
    return warnings.sort((a, b) => a.daysLeft - b.daysLeft);
  },
  isBusyDay(guide) {
    return Boolean(guide && BUSY_CATS.has(DayPlanner.displayCategory(guide)));
  }
};
