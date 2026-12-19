/**
 * Phase 2 switches most of the app off so it is one thing: a calendar of your
 * classes' homework, and the screen where you pick those classes.
 *
 * Switched off, not deleted. With `full: false` these lose their nav links and
 * every link that leads into them, but their routes and code stay exactly as
 * they were:
 *
 *   - Dashboard (and the due-soon, meeting-request and weekly-digest panels on it)
 *   - Discussions, and the Discussions tab inside a course
 *   - To Do
 *   - Practice quizzes, and the Practice Quizzes tab inside a course
 *   - Counselor console
 *   - Parent / family view
 *   - Google Classroom import
 *
 * Set `full` to true and the whole app comes back as it was before Phase 2,
 * including the Dashboard as the home screen.
 */
export const FEATURES = {
  full: false as boolean,
};
