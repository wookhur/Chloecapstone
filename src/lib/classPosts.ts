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
