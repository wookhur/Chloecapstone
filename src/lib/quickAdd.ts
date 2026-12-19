import * as chrono from 'chrono-node';
import { toISODate } from './dates';
import type { ClassInfo } from './types';

/**
 * One-line entry: "Math §4.3 due Friday" → a title, a date and, where one can
 * be matched, a course. Dates come from chrono-node rather than hand-rolled
 * rules. Courses are matched only against the student's own classes.
 *
 * Nothing here commits anything: the page shows the result under the box and
 * the student can correct the date and the course before adding it.
 */
export interface QuickParse {
  title: string;
  /** YYYY-MM-DD. */
  date: string;
  /** False when no date was found and `date` is the fallback. */
  dateFound: boolean;
  classId: string | null;
}

/** Everyday words for each subject, beyond the subject's own name. */
const SUBJECT_WORDS: Record<string, string[]> = {
  Math: ['math', 'maths'],
  Science: ['science', 'sci'],
  English: ['english', 'ela'],
  History: ['history'],
  'World Language': ['language'],
  'Computer Science': ['computer science', 'cs', 'coding'],
  Arts: ['art', 'arts'],
  'PE / Health': ['pe', 'health', 'gym'],
};

/** Short forms students write for words that appear in class names. */
const ABBREVIATIONS: Record<string, string[]> = {
  algebra: ['alg'],
  biology: ['bio'],
  calculus: ['calc'],
  chemistry: ['chem'],
  economics: ['econ'],
  geometry: ['geo'],
  government: ['gov'],
  history: ['hist'],
  literature: ['lit'],
  physics: ['phys'],
  psychology: ['psych'],
  spanish: ['span'],
  statistics: ['stats'],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = (phrase: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(phrase)}(?=$|[^\\p{L}\\p{N}])`, 'iu');

/**
 * The words that name a class: its full name ("Algebra II"), its name without
 * a trailing level ("Algebra"), short forms of its words ("alg"), and its
 * subject's words ("math"). A name is
 * specific to one class; a subject word may fit several.
 */
function namesFor(c: ClassInfo): { phrase: string; specific: boolean }[] {
  const base = c.name.replace(/\s+([IVX]+|\d+|AP|Honors)$/i, '').trim();
  const subject = [c.subject.toLowerCase(), ...(SUBJECT_WORDS[c.subject] ?? [])];
  const short = c.name
    .toLowerCase()
    .split(/\s+/)
    .flatMap((w) => ABBREVIATIONS[w] ?? []);
  return [
    { phrase: c.name, specific: true },
    ...(base && base !== c.name ? [{ phrase: base, specific: true }] : []),
    ...short.map((phrase) => ({ phrase, specific: true })),
    ...subject.map((phrase) => ({ phrase, specific: false })),
  ];
}

/** The course the text names, and the words that named it, if exactly one fits. */
export function matchCourse(
  text: string,
  classes: ClassInfo[],
): { cls: ClassInfo; phrase: string } | null {
  const hits: { cls: ClassInfo; phrase: string; specific: boolean }[] = [];
  for (const cls of classes) {
    for (const n of namesFor(cls)) {
      const m = text.match(wordRe(n.phrase));
      if (m) hits.push({ cls, phrase: m[0].slice(m[1].length), specific: n.specific });
    }
  }
  if (hits.length === 0) return null;
  // A class's own name beats a subject word, and a longer name beats a shorter.
  const best = Math.max(...hits.map((h) => (h.specific ? 1000 : 0) + h.phrase.length));
  const top = hits.filter((h) => (h.specific ? 1000 : 0) + h.phrase.length === best);
  const ids = new Set(top.map((h) => h.cls.id));
  // "Science" with two science classes: don't guess between them.
  return ids.size === 1 ? top[0] : null;
}

const tidy = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/^[\s,:;·\-–—]+|[\s,:;·\-–—]+$/g, '')
    .trim();

export function parseQuickAdd(
  text: string,
  classes: ClassInfo[],
  fallbackDate: string,
  now: Date = new Date(),
): QuickParse {
  let rest = text;

  // The date: chrono finds the phrase; "due", "on" or "by" in front of it go too.
  const found = chrono.parse(rest, now, { forwardDate: true });
  // When there's more than one, the last is usually the due date
  // ("Tuesday's reading, due Friday").
  const hit = found[found.length - 1];
  let date = fallbackDate;
  if (hit) {
    date = toISODate(hit.start.date());
    const before = rest.slice(0, hit.index).replace(/\b(due|on|by|for)\s*$/i, '');
    rest = before + ' ' + rest.slice(hit.index + hit.text.length);
  }

  const course = matchCourse(rest, classes);
  if (course) rest = rest.replace(wordRe(course.phrase), '$1');

  return {
    // "Math due Friday" leaves nothing else, so the course is the title.
    title: tidy(rest) || course?.cls.name || '',
    date,
    dateFound: Boolean(hit),
    classId: course?.cls.id ?? null,
  };
}

/** What gets saved: the course rides in the title, so it shows on the grid. */
export function quickTitle(title: string, cls: ClassInfo | undefined): string {
  if (!cls || title === cls.name) return title;
  return `${title} · ${cls.name}`;
}
