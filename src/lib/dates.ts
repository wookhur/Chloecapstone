// Date helpers for the homework feed filters and the calendar grid.
// All assignment dates are stored as YYYY-MM-DD strings.

export type Timeframe = 'today' | 'week' | 'month' | 'year' | 'upcoming';

export const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  today: 'Today',
  week: 'This week',
  month: 'This month',
  year: 'This year',
  upcoming: 'All upcoming',
};

/**
 * Format a Date as YYYY-MM-DD in the *local* timezone.
 * Never use toISOString() here — it converts to UTC, which shifts the date by a
 * day for most of the world and disagrees with parseISO()/monthGrid() below.
 */
export function toISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The one locale every date the app shows is written in. Passing undefined
 * instead follows the browser, so a Korean phone read "12월 19일 토요일" in an
 * otherwise English app. Pinned, the app reads the same on any device. US
 * order ("Sunday, December 13"): the school teaches a US curriculum.
 */
export const DATE_LOCALE = 'en-US';

export function today(): string {
  return toISODate(new Date());
}

/** Parse a YYYY-MM-DD string as a local date (avoids UTC off-by-one). */
export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Sunday-start week bounds for the week containing `ref`. */
function weekBounds(ref: Date): [Date, Date] {
  const start = new Date(ref);
  start.setDate(ref.getDate() - ref.getDay());
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return [start, end];
}

/**
 * True when `dueISO` falls within the given timeframe relative to now.
 * `today` and windowed frames are inclusive of the current day; `upcoming`
 * means anything due today or later.
 */
export function inTimeframe(dueISO: string, frame: Timeframe): boolean {
  const due = parseISO(dueISO);
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  switch (frame) {
    case 'today':
      return dueISO === today();
    case 'week': {
      const [start, end] = weekBounds(now);
      return due >= start && due <= end;
    }
    case 'month':
      return (
        due.getFullYear() === now.getFullYear() &&
        due.getMonth() === now.getMonth()
      );
    case 'year':
      return due.getFullYear() === now.getFullYear();
    case 'upcoming':
      return due >= now;
  }
}

export interface CalendarCell {
  date: Date;
  iso: string;
  inMonth: boolean;
  isToday: boolean;
  /** Before today. The grid dims these so the current week stands forward. */
  isPast: boolean;
}

/** Build a 6-row (42-cell) month grid, Sunday-first, for the given month. */
export function monthGrid(year: number, month: number): CalendarCell[] {
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay()); // back up to Sunday
  const todayISO = today();

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const iso = toISODate(date);
    cells.push({
      date,
      iso,
      inMonth: date.getMonth() === month,
      isToday: iso === todayISO,
      // YYYY-MM-DD strings sort the same way the dates do.
      isPast: iso < todayISO,
    });
  }
  return cells;
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Friendly relative label for a due date, e.g. "Today", "Tomorrow", "in 3 days". */
export function dueLabel(dueISO: string): string {
  const due = parseISO(dueISO);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffDays = Math.round((due.getTime() - now.getTime()) / 86_400_000);
  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return 'Due tomorrow';
  if (diffDays === -1) return 'Due yesterday';
  if (diffDays < 0) return `Overdue by ${-diffDays} days`;
  if (diffDays < 7) return `Due in ${diffDays} days`;
  return `Due ${MONTH_NAMES[due.getMonth()].slice(0, 3)} ${due.getDate()}`;
}

export const WEEKDAY_LABELS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

/**
 * Every date between `startISO` and `endISO` (inclusive) that falls on the given
 * weekday. Used to turn "every Friday until winter break" into real dated rows,
 * so the rest of the app keeps treating assignments as simple dated items.
 */
export function weeklyDates(startISO: string, endISO: string, weekday: number): string[] {
  const start = parseISO(startISO);
  const end = parseISO(endISO);
  if (end < start) return [];

  const cursor = new Date(start);
  // Advance to the first matching weekday on or after the start date.
  cursor.setDate(cursor.getDate() + ((weekday - cursor.getDay() + 7) % 7));

  const dates: string[] = [];
  // A school year is ~40 weeks; the cap stops a bad range spinning forever.
  while (cursor <= end && dates.length < 60) {
    dates.push(toISODate(cursor));
    cursor.setDate(cursor.getDate() + 7);
  }
  return dates;
}

/** The Sunday that starts the week containing `iso`, as YYYY-MM-DD. */
export function startOfWeek(iso: string): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() - d.getDay());
  return toISODate(d);
}

/** `iso` moved by a whole number of days, as YYYY-MM-DD. */
export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** The seven days of the week that starts on `startISO`, as calendar cells. */
export function weekCells(startISO: string): CalendarCell[] {
  const todayISO = today();
  return Array.from({ length: 7 }, (_, i) => {
    const iso = addDays(startISO, i);
    return { date: parseISO(iso), iso, inMonth: true, isToday: iso === todayISO, isPast: iso < todayISO };
  });
}

export type Repeat = 'none' | 'weekly' | 'fortnightly';

/**
 * The dates a repeating item lands on: `startISO`'s weekday, every week or
 * every other week, up to `endISO`. Built on weeklyDates(), so the same
 * 60-date cap applies. `capped` says the range asked for more than that.
 */
export function repeatDates(
  startISO: string,
  endISO: string,
  repeat: Repeat,
): { dates: string[]; capped: boolean } {
  if (repeat === 'none' || !endISO) return { dates: [startISO], capped: false };
  const weekly = weeklyDates(startISO, endISO, parseISO(startISO).getDay());
  const capped = weekly.length === 60 && addDays(weekly[59], 7) <= endISO;
  const dates = repeat === 'weekly' ? weekly : weekly.filter((_, i) => i % 2 === 0);
  return { dates, capped };
}
