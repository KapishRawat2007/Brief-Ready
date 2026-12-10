const MONTH_MAP = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const WEEKDAY_MAP = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

const DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year, month) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

function maxDaysInMonthAnyYear(month) {
  if (month === 2) return 29;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

function isValidYMD(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > daysInMonth(year, month)) return false;
  return true;
}

function toUTCDate(ymd) {
  return new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day));
}

function toISO(ymd) {
  const y = String(ymd.year).padStart(4, '0');
  const m = String(ymd.month).padStart(2, '0');
  const d = String(ymd.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function compareYMD(a, b) {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

function addDays(ymd, deltaDays) {
  const dt = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day + deltaDays));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

function addMonthsClamped(ymd, deltaMonths) {
  const zeroBasedMonth = ymd.month - 1 + deltaMonths;
  const targetYear = ymd.year + Math.floor(zeroBasedMonth / 12);
  const targetMonth = (((zeroBasedMonth % 12) + 12) % 12) + 1;
  const clampedDay = Math.min(ymd.day, daysInMonth(targetYear, targetMonth));
  return { year: targetYear, month: targetMonth, day: clampedDay };
}

function getWeekdayUTC(ymd) {
  return toUTCDate(ymd).getUTCDay();
}

export function formatFullDateUTC(ymd) {
  return DATE_FORMATTER.format(toUTCDate(ymd));
}

export function formatShortDateUTC(ymd) {
  return SHORT_DATE_FORMATTER.format(toUTCDate(ymd));
}

export function parseReferenceDate(referenceDate) {
  if (!referenceDate) return null;

  if (typeof referenceDate === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDate.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    return isValidYMD(year, month, day) ? { year, month, day } : null;
  }

  if (typeof referenceDate === 'object') {
    const { year, month, day } = referenceDate;
    return isValidYMD(year, month, day) ? { year, month, day } : null;
  }

  return null;
}

function buildResolved(startYMD, endYMD, refYMD, assumption) {
  const startDisplay = formatFullDateUTC(startYMD);
  const display = endYMD ? `${startDisplay} to ${formatFullDateUTC(endYMD)}` : startDisplay;
  const inPast = compareYMD(startYMD, refYMD) < 0;

  return {
    startISO: toISO(startYMD),
    endISO: endYMD ? toISO(endYMD) : null,
    display,
    basis: `Calculated from ${formatFullDateUTC(refYMD)} (request received date)`,
    assumption,
    inPast,
  };
}

function stripLeadingPreposition(text) {
  return text
    .trim()
    .replace(/^(?:by|before|until|on|due(?:\s+on)?|deadline(?:\s+is)?)\s+/i, '')
    .trim();
}

/**
 * Resolve a client date quote against a reference date using UTC/integer arithmetic.
 * Returns:
 *   - resolved object (`{ startISO, endISO, display, basis, assumption, inPast }`)
 *   - `{ invalid: true }` when a calendar date is structurally invalid (e.g. 31 February)
 *   - `null` when the phrase is not resolvable (e.g. vague words or missing referenceDate)
 */
export function resolveDate(quote, referenceDate) {
  if (!quote || typeof quote !== 'string') return null;
  const ref = parseReferenceDate(referenceDate);
  if (!ref) return null;

  const core = stripLeadingPreposition(quote).toLowerCase();

  // Vague terms are never resolved
  if (/^(?:asap|soon|urgent|quickly|quick|fast|end\s+of\s+(?:the\s+)?week)$/i.test(core)) {
    return null;
  }

  // today / tonight
  if (core === 'today' || core === 'tonight') {
    return buildResolved(ref, null, ref, false);
  }

  // tomorrow / day after tomorrow
  if (core === 'tomorrow') {
    return buildResolved(addDays(ref, 1), null, ref, false);
  }
  if (core === 'day after tomorrow') {
    return buildResolved(addDays(ref, 2), null, ref, false);
  }

  // in/within N days / weeks / months
  const durationMatch = /^(?:within|in)\s+(\d+)\s+(days?|weeks?|months?)$/i.exec(core);
  if (durationMatch) {
    const amount = Number(durationMatch[1]);
    const unit = durationMatch[2].toLowerCase();
    if (unit.startsWith('day')) {
      return buildResolved(addDays(ref, amount), null, ref, false);
    }
    if (unit.startsWith('week')) {
      return buildResolved(addDays(ref, amount * 7), null, ref, false);
    }
    if (unit.startsWith('month')) {
      return buildResolved(addMonthsClamped(ref, amount), null, ref, false);
    }
  }

  // end of (the | this | next) month
  const endMonthMatch = /^end\s+of\s+(the\s+|this\s+|next\s+)?month$/i.exec(core);
  if (endMonthMatch) {
    const modifier = (endMonthMatch[1] || '').trim().toLowerCase();
    const targetBase = modifier === 'next' ? addMonthsClamped({ year: ref.year, month: ref.month, day: 1 }, 1) : ref;
    const endDay = {
      year: targetBase.year,
      month: targetBase.month,
      day: daysInMonth(targetBase.year, targetBase.month),
    };
    return buildResolved(endDay, null, ref, false);
  }

  // this week / next week (Monday to Sunday)
  if (core === 'this week' || core === 'next week') {
    const refDow = getWeekdayUTC(ref);
    const daysSinceMonday = (refDow + 6) % 7;
    const thisMonday = addDays(ref, -daysSinceMonday);
    const start = core === 'next week' ? addDays(thisMonday, 7) : thisMonday;
    const end = addDays(start, 6);
    return buildResolved(start, end, ref, true);
  }

  // [this | next] <weekday>
  const weekdayMatch = /^(?:(this|next)\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.exec(core);
  if (weekdayMatch) {
    const modifier = weekdayMatch[1] ? weekdayMatch[1].toLowerCase() : '';
    const targetDow = WEEKDAY_MAP[weekdayMatch[2].toLowerCase()];
    const refDow = getWeekdayUTC(ref);

    if (modifier === 'next') {
      const daysSinceMonday = (refDow + 6) % 7;
      const nextMonday = addDays(ref, -daysSinceMonday + 7);
      const offsetFromMonday = (targetDow + 6) % 7;
      return buildResolved(addDays(nextMonday, offsetFromMonday), null, ref, true);
    }

    let delta = (targetDow - refDow + 7) % 7;
    if (delta === 0) delta = 7;
    return buildResolved(addDays(ref, delta), null, ref, true);
  }

  // ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(core);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidYMD(year, month, day)) {
      return { invalid: true };
    }
    return buildResolved({ year, month, day }, null, ref, false);
  }

  // Numeric DD/MM/YYYY or DD-MM-YY (day-first Indian convention)
  const numericMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(core);
  if (numericMatch) {
    const first = Number(numericMatch[1]);
    const second = Number(numericMatch[2]);
    let year = Number(numericMatch[3]);
    if (year < 100) year += 2000;

    let day;
    let month;
    let assumption = false;

    if (first > 12) {
      day = first;
      month = second;
    } else if (second > 12) {
      month = first;
      day = second;
    } else {
      day = first;
      month = second;
      assumption = true;
    }

    if (!isValidYMD(year, month, day)) {
      return { invalid: true };
    }
    return buildResolved({ year, month, day }, null, ref, assumption);
  }

  // Day + Month [Year], e.g. "15 December", "15th Dec 2026", "31 February"
  const dayFirstMonthMatch =
    /^(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{4}))?$/i.exec(core);
  if (dayFirstMonthMatch) {
    const day = Number(dayFirstMonthMatch[1]);
    const month = MONTH_MAP[dayFirstMonthMatch[2].toLowerCase()];
    const explicitYear = dayFirstMonthMatch[3] ? Number(dayFirstMonthMatch[3]) : null;
    return resolveNamedMonthDate(day, month, explicitYear, ref);
  }

  // Month + Day [Year], e.g. "December 15", "Dec 15, 2026"
  const monthFirstMatch =
    /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/i.exec(core);
  if (monthFirstMatch) {
    const month = MONTH_MAP[monthFirstMatch[1].toLowerCase()];
    const day = Number(monthFirstMatch[2]);
    const explicitYear = monthFirstMatch[3] ? Number(monthFirstMatch[3]) : null;
    return resolveNamedMonthDate(day, month, explicitYear, ref);
  }

  return null;
}

function resolveNamedMonthDate(day, month, explicitYear, ref) {
  if (explicitYear !== null) {
    if (!isValidYMD(explicitYear, month, day)) {
      return { invalid: true };
    }
    return buildResolved({ year: explicitYear, month, day }, null, ref, false);
  }

  if (day < 1 || day > maxDaysInMonthAnyYear(month)) {
    return { invalid: true };
  }

  // Without explicit year:
  // - If same month as reference date and earlier day (e.g. "5 December" on "10 Dec 2026"),
  //   keep ref.year so inPast flags clearly for confirmation.
  // - If earlier month than reference date, advance to next year (nearest occurrence on or after ref).
  let year = month < ref.month ? ref.year + 1 : ref.year;
  while (!isValidYMD(year, month, day)) {
    year += 1;
  }

  return buildResolved({ year, month, day }, null, ref, true);
}
