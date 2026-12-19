# Homework Hub — Phase 2: make it one app

Repo: `github.com/wookhur/Chloecapstone` · Live: duesis.com
Written for Claude Code. Phase 1 (the calendar restyle) is done and live.

---

## 1. The problem

The calendar looks right now. The app around it does not, and the reason is
structural rather than visual.

**It is shaped like every other LMS.** Dashboard, course cards, announcements,
discussions, a To Do list, per-course tabs. That shape was copied from the
category, not derived from what this school needs — which is why it reads as
generic however well the CSS is written.

**Five nav items, three of which show the same homework.** Dashboard, Courses,
Calendar, Discussions, To Do.

**And the dashboard is a display case for data that never arrives.** "Recent
announcements", "2 due", course cards — all of it exists only if teachers post
assignments into the app. They don't. That was the original false premise, and
the dashboard is where it is most visible: in real use those panels are empty,
and they are full in the demo only because the sample data pretends otherwise.

So this phase is not a redesign. It is a **reduction**: one screen, two nav
items, everything else switched off.

---

## 2. The decisions

Already made — build these, don't re-open them.

### Home is the calendar

After sign-in, land on `/calendar`, not `/dashboard`. Opening the app shows a
calendar.

### Nav goes from five to two

Keep: **Calendar**, **Classes**.

Classes stays because a student must pick their courses for the calendar to have
anything in it. Nothing else earns a slot yet.

### Everything else is switched off, not deleted

Behind **one** flag — a single exported constant, e.g. `FEATURES.full` in
`src/lib/features.ts`, default `false`:

- Dashboard
- Discussions
- To Do
- Practice quizzes
- Counselor console
- Parent/family view
- Google Classroom import
- Weekly email digest (the UI; leave the Supabase function alone)

Routes stay registered and the code stays in the repo — only the nav links and
entry points disappear. Setting the flag to `true` brings the whole app back
exactly as it is today. Nothing is deleted, and the student can see precisely
what changed.

Any course-detail tabs belonging to a switched-off feature go with it.

---

## 3. Fix: overdue work must not fade

Phase 1 dims every past day to 55%, pills included. That was my mistake: an
assignment that is **overdue and not ticked off** is the most urgent thing on
the calendar, and right now it is the faintest.

Correct behaviour:

- Past days: dim as now — **except** assignments that are past due and not
  marked done. Those stay at full opacity.
- Give them one quiet signal that reads as attention, not alarm: text in
  `#C0392F` on the existing pastel, or a 2px left edge in that red. Pick one,
  not both.
- Done work dims normally wherever it sits. The existing strike-through stays.
- Personal events in the past dim normally. This is about homework only.

A test should cover it: a past-due unfinished assignment is not at 0.55, a done
one is.

---

## 4. Polish, now that the calendar is the whole app

### The page needs no "Calendar" heading

If the calendar is the app, a page title saying `Calendar` is noise. Drop the
h1 and the subtitle. **The month name becomes the heading** — size it up a
little (`--text-xl`) now that it carries the page.

### Desktop header matches the phone one

Phones already have: month on the left, `Today` and `‹ ›` on the right. Give
desktop the same arrangement instead of `‹ Prev · December 2026 Today · Next ›`
spread across the full width. One pattern, two sizes.

### What remains above the grid

Month row, course filter chips, and the two actions (`+ Add event`, Export).
That is all. Keep the phone trimming from Phase 1.

---

## 5. Guardrails

- Work on a branch named `phase-2-one-app`. Push it; do **not** merge to `main`
  or the deploy branch, and do not deploy to duesis.com. This gets looked at
  first. (A Netlify deploy preview on the branch is fine if one appears by
  itself.)
- Do not touch the database schema, auth, or `subjectColor()`.
- The full test suite must still pass with the flag `false`, and the switched-off
  tests should be skipped rather than deleted — they come back with the flag.
- Screenshot `/calendar?demo` at 390×844 and 1440×900 when done.

---

## 6. Done when

- Signing in lands on the calendar
- Two nav items
- One flag flips the old app back on, whole
- Overdue unfinished work is visible, not faded
- No page title above the month
- Desktop and phone headers share one pattern
- Tests pass; no console errors
- Pushed to `phase-2-one-app`, nothing deployed

---

## 7. Context worth keeping

The real unsolved problem is still **how homework gets into the app at all**.
No teacher will type it in. The answer is almost certainly that students enter
it and classmates see it — one person adds "Unit 4 quiz, Friday", the rest of
the class gets it, with a confirmation count so one mistake doesn't mislead
everyone.

That is the next phase and it needs a schema change. This phase just clears the
room for it.
