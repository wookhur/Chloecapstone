import { DATE_LOCALE, parseISO } from './dates';
import { displayName } from './names';
import type { Assignment, AssignmentConfirmation, Profile } from './types';

/**
 * Phase 5: a class post goes to a market, not straight onto calendars. A
 * student's row in assignment_confirmations is their pick, and its due_date
 * (when set) is their own date for it.
 */

/** One student's picks, by assignment id. */
export function picksFor(
  confirmations: AssignmentConfirmation[],
  studentId: string | null | undefined,
): Map<string, AssignmentConfirmation> {
  const map = new Map<string, AssignmentConfirmation>();
  if (!studentId) return map;
  for (const c of confirmations) if (c.student_id === studentId) map.set(c.assignment_id, c);
  return map;
}

/**
 * What a student's calendar shows: the assignments they picked, each at their
 * own date when they moved it. Copies, so the class's row is never changed.
 */
export function pickedAssignments(
  assignments: Assignment[],
  myClassIds: string[],
  picks: Map<string, AssignmentConfirmation>,
): Assignment[] {
  const mine = new Set(myClassIds);
  return assignments
    .filter((a) => mine.has(a.class_id) && picks.has(a.id))
    .map((a) => {
      const own = picks.get(a.id)?.due_date;
      return own && own !== a.due_date ? { ...a, due_date: own } : a;
    });
}

/**
 * The Market: the class assignments a student hasn't picked. Only work still
 * to come; last month's homework is nothing to pick.
 */
export function unpickedAssignments(
  assignments: Assignment[],
  myClassIds: string[],
  picks: Map<string, AssignmentConfirmation>,
  fromISO: string,
): Assignment[] {
  const mine = new Set(myClassIds);
  return assignments.filter(
    (a) => mine.has(a.class_id) && !picks.has(a.id) && a.due_date >= fromISO,
  );
}

/** How many students have an assignment on their calendar. */
export function takenCount(assignmentId: string, confirmations: AssignmentConfirmation[]): number {
  return confirmations.filter((c) => c.assignment_id === assignmentId).length;
}

/** "4 classmates have this". Nobody yet is the first person's claim, said quietly. */
export function takenLabel(count: number): string {
  if (count === 0) return 'No one yet';
  return count === 1 ? '1 classmate has this' : `${count} classmates have this`;
}

/** "Friday, December 18" */
export const fullDate = (iso: string) =>
  parseISO(iso).toLocaleDateString(DATE_LOCALE, { weekday: 'long', month: 'long', day: 'numeric' });

/**
 * "Moved from Friday, December 18" when this student's date differs from the
 * posted one, so nobody silently believes their date is the class's.
 */
export function movedFrom(
  posted: Assignment | undefined,
  pick: AssignmentConfirmation | undefined,
): string | null {
  if (!posted || !pick?.due_date || pick.due_date === posted.due_date) return null;
  return `Moved from ${fullDate(posted.due_date)}`;
}

/**
 * "Posted by Leo Fontaine", "Posted by Sr. Diaz (teacher)", "Posted by you".
 * Shared by the Market and the landing page's sample of it, so the landing can
 * never word a row differently from the screen it shows.
 */
export function postedByLabel(author: Profile | undefined, viewerId: string): string | null {
  if (!author) return null;
  if (author.id === viewerId) return 'Posted by you';
  return `Posted by ${displayName(author)}${author.role === 'teacher' ? ' (teacher)' : ''}`;
}
