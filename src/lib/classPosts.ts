import type { Assignment, Profile } from './types';

/**
 * Phase 4: an assignment a student posted for their class. There is no flag
 * column; it is an ordinary assignment whose author is a student.
 */
export function studentPoster(
  a: Assignment,
  profileById: (id: string) => Profile | undefined,
): Profile | undefined {
  const author = a.created_by ? profileById(a.created_by) : undefined;
  return author?.role === 'student' ? author : undefined;
}

/** How many classmates, besides the poster, have said "I have this too". */
export function othersConfirmed(
  assignmentId: string,
  confirmations: { assignment_id: string }[],
): number {
  return confirmations.filter((c) => c.assignment_id === assignmentId).length;
}

/**
 * The poster counts as the first confirmation: they obviously have it. So
 * Leo's post with Zoe's confirmation reads "2 classmates confirmed", and with
 * nobody else's it is unconfirmed, one person's claim.
 */
export function confirmedLabel(others: number): string {
  return others === 0 ? 'Unconfirmed' : `${others + 1} classmates confirmed`;
}
