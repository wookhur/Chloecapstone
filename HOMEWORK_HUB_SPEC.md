# Homework Hub — the plan, and Phase 2

Repo: `github.com/wookhur/Chloecapstone` · Live: duesis.com
Written for Claude Code. **Build Phase 2 only.** Phase 3 and 4 are here so the
direction is on record, not to be started.

---

## 0. Where this is going

Two things will make a student use this instead of what they already use:

1. **It is TickTick's calendar, free.** TickTick charges about $36/year for its
   calendar view. Ours is the same idea and costs nothing.
2. **Homework is already in it.** One student adds an assignment, the rest of
   the class sees it. TickTick cannot do this at all — it has no concept of a
   class.

Everything below serves one of those two. Anything that serves neither is out,
however good a feature it is on its own.

**Phase 2** clears the room — the app currently looks like a half-built Canvas,
and that is the wrong shape for either goal.
**Phase 3** closes the gap with TickTick.
**Phase 4** builds the thing TickTick can't.

---

# PHASE 2 — make it one app (build this)

## 1. The problem

The calendar looks right. The app around it does not, and the reason is
structural rather than visual.

**It is shaped like every other LMS.** Dashboard, course cards, announcements,
discussions, a To Do list, per-course tabs. That shape was copied from the
category, not derived from what this school needs — which is why it reads as
generic however well the CSS is written.

**Five nav items, three of which show the same homework.**

**And the dashboard is a display case for data that never arrives.** "Recent
announcements", "2 due", course cards — all of it exists only if teachers post
assignments into the app. They don't. In real use those panels are empty; they
are full in the demo only because the sample data pretends otherwise.

So this phase is a **reduction**: one screen, two nav items, everything else
switched off. It is also what makes the app a task-and-calendar app rather than
a course-management app, which is the shape Phase 3 needs.

## 2. The decisions

Already made — build these, don't re-open them.

### Home is the calendar

After sign-in, land on `/calendar`, not `/dashboard`.

### Nav goes from five to two

Keep **Calendar** and **Classes**. Classes stays because a student must pick
their courses for the calendar to have anything in it.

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
- Weekly email digest (the UI only; leave the Supabase function alone)

Routes stay registered and the code stays in the repo — only the nav links and
entry points disappear. Setting the flag to `true` brings the whole app back
exactly as it is today. Nothing is deleted, and the student can see precisely
what changed.

Course-detail tabs belonging to a switched-off feature go with it.

## 3. Fix: overdue work must not fade

Phase 1 dims every past day to 55%, pills included. That was a mistake: an
assignment that is **overdue and not ticked off** is the most urgent thing on
the calendar, and right now it is the faintest.

- Past days dim as now — **except** assignments past due and not marked done.
  Those stay at full opacity.
- Give them one quiet signal: text in `#C0392F` on the existing pastel, **or** a
  2px left edge in that red. One, not both.
- Done work dims normally wherever it sits; the existing strike-through stays.
- Past personal events dim normally. This is about homework only.

Test it: a past-due unfinished assignment is not at 0.55, a done one is.

## 4. Polish, now that the calendar is the whole app

**No "Calendar" page title.** If the calendar is the app, a heading saying
Calendar is noise. Drop the h1 and subtitle; **the month name becomes the
heading** — size it to `--text-xl`.

**Desktop header matches the phone one.** Month on the left, `Today` and `‹ ›`
on the right, instead of `‹ Prev · December 2026 Today · Next ›` spread across
the width. One pattern, two sizes.

**Above the grid, that leaves:** month row, course filter chips, `+ Add event`,
Export. Keep the phone trimming from Phase 1.

## 5. Guardrails

- Branch `phase-2-one-app`. Push it; do **not** merge to `main` or the deploy
  branch, and do not deploy to duesis.com.
- Don't touch the database schema, auth, or `subjectColor()`.
- Full suite passes with the flag `false`; tests for switched-off features are
  skipped, not deleted.
- Screenshot `/calendar?demo` at 390×844 and 1440×900 when done.

## 6. Done when

- Sign-in lands on the calendar
- Two nav items
- One flag flips the old app back on, whole
- Overdue unfinished work is visible, not faded
- No page title above the month
- Desktop and phone headers share one pattern
- Tests pass, no console errors
- Pushed to `phase-2-one-app`, nothing deployed

---

# PHASE 3 — close the gap with TickTick (not yet)

Timeboxed to two weeks. When the two weeks are up, move to Phase 4 with whatever
is done — the differentiator must not be the thing that gets cut.

In priority order:

1. **Week view.** Homework runs on weeks; a month grid alone is cramped. A
   month/week toggle on the existing header.
2. **Natural-language entry.** "Math §4.3 due Friday" in one line instead of a
   four-field form. This matters more than it looks: in Phase 4 students post
   homework *for each other*, and nobody does that if it takes four fields.
3. **Repeating assignments.** `weeklyDates()` in `src/lib/dates.ts` already
   does the hard part — this is mostly UI.
4. **Reminders.** `src/lib/reminders.ts` already exists; tidy rather than build.

**Deliberately not copied:** Pomodoro timer, habit tracker, kanban, Eisenhower
matrix. They work the same whether or not homework is in the app, and each one
costs a nav slot we just cleared. Nav stays at two — all four items above live
inside the calendar.

---

# PHASE 4 — the part TickTick can't do (not yet)

Students enter the homework and their classmates see it. One person adds "Unit 4
quiz, Friday", everyone in that class section gets it, with a confirmation count
("3 classmates confirmed") so one person's mistake doesn't mislead the class.

Needs a schema change, and a line in the product stating plainly that it shares
**due dates, not answers** — which matters if the school ever asks.

This is the only reason to build this app rather than tell students to buy
TickTick.

---

# PHASE 2b — fix what Phase 2 got wrong on phones (build this next)

Seen at 390×844 on the `phase-2-one-app` branch. Three problems, all on phones;
desktop stays as it is.

## 1. The loudest thing on screen is the least important action

`+ Add event` is a black filled button — darker than the month heading, darker
than today's blue circle. Opening a homework calendar, the eye lands first on a
button for adding a personal event.

It is also redundant: the day list below the grid **already has its own `+ Add`**
for the selected day, which is the better place anyway because it knows which
day you mean.

On phones:

- Remove `+ Add event` and Export from the row above the grid entirely.
- Put Export on the month row as an icon button, after the `‹ ›` arrows.
- Adding events happens through the day list's existing `+ Add`.

That leaves the course chips alone on their own full-width row, which also fixes
the second problem.

## 2. The chip row reads as broken rather than scrollable

With two buttons crowded against it, only one and a half chips are visible and
nothing signals that the row scrolls. Once the buttons move (above), the chips
get the full width and the cut-off chip at the right edge reads as "more this
way", which is the standard affordance.

## 3. Overdue work is invisible on a phone

Phase 2 gave overdue assignments a 2px red left edge. A phone shows dots, not
bars, so the fix never reaches it — at 5px the overdue dot is indistinguishable
from any other.

Fix: **when a day has overdue, unfinished work, its date number turns `#C0392F`
at weight 500.** The dot stays as it is. A coloured numeral is readable at a
glance; a 5px dot is not.

Today's blue circle wins if a day is somehow both.

## 4. The grid says little and takes two thirds of the screen

42 cells of mostly-empty space get ~340px, while the day list — the only part
that says what is actually due — gets about 80px and is clipped by the tab bar.
On a phone that is backwards: the list is the content, the grid is the index.

Target: **at 390×844, at least two day-list rows are fully visible without
scrolling.** Find the budget however works best — a shorter cell (52px is
generous), tighter gaps above the grid. Don't shrink tap targets below 44px, and
don't drop a week from the grid.

Judge it with the demo banner present, as the current screenshots do; that is the
worst case and production has no banner.

## Done when

- No filled dark button above the grid on a phone
- Chips have the row to themselves and visibly scroll
- A day with overdue work shows a red date number
- Two day-list rows are visible at 390×844 without scrolling
- Desktop is unchanged — check a 1440 screenshot
- Tests pass with the flag off and on; add a test for the red date number
- Committed to `phase-2-one-app`, still not deployed
