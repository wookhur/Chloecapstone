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

# PHASE 3 — close the gap with TickTick (build this)

Phase 2 and 2b are done and on `phase-2-one-app`. This continues from there.

The pitch is "TickTick's paid calendar, free." Right now that's only half true:
we match the month view and the look, and we're missing four things students
actually use. These four, in this order. Nothing else from TickTick.

**Guardrails, same as before**

- Work on `phase-2-one-app` (Phase 2 and 2b are already on it). When all four
  items below are done and the checks pass, **merge it to `main` and deploy to
  duesis.com** — the student sees this live before Tuesday, so shipping is the
  point. Push `main` and `claude/file-repo-push-8z5tyn` both, as before, and
  confirm the live bundle changed before saying it's up.
- Don't touch the database schema, auth, or `subjectColor()`. Everything here
  works with the tables that exist. (The schema change belongs to Phase 4.)
- `FEATURES.full` must still flip the old app back on, whole. Tests pass with the
  flag both ways.
- Nav stays at two. All four items below live inside the calendar page — if
  something seems to need a third nav item, stop and ask.
- One commit per numbered item. Screenshot `/calendar?demo` at 390×844 and
  1440×900 after each.
- Desktop and phone both matter. Phase 2b's phone budget holds: at 390×844 with
  the demo banner, two day-list rows stay visible and tap targets stay ≥44px.

---

## 1. Week view

A month grid shows 42 days and says almost nothing about any of them. Homework
runs on weeks.

- A **Month / Week toggle** on the right of the existing month row, left of
  `Today` and the arrows. A segmented control, not two buttons.
- Week view shows the seven days of one week as **columns on desktop**, each
  column listing that day's assignments as the same pastel bars, with no
  "+N more" cap — there is room.
- **On a phone, week view is a list, not a grid**: seven day headings stacked
  down the page, each with its items as full-width rows (reuse the day-list row
  from Phase 2b). Seven 50px columns would repeat the mistake Phase 1 made.
- `‹ ›` step by week in week view and by month in month view. `Today` jumps to
  the week or month containing today, whichever view is open.
- The chosen view **persists** across reloads (localStorage, one key).
- Today, past-day dimming, the overdue red edge and the done strike-through all
  behave exactly as they do in month view.

## 2. Natural-language entry

Today adding anything means four fields. In Phase 4 students post homework *for
each other*, and nobody does that four fields at a time — so this is really
Phase 4's groundwork, not a convenience.

- One text box above the grid: *"Math §4.3 due Friday"* → parsed into title,
  date, and course where it can be matched.
- Use **chrono-node** for the date; don't hand-roll date parsing.
- Match a course by name or subject word against the student's own enrolled
  classes only (`myClassIds`). No match → no course, which is fine.
- **Show the parse before it commits**: under the box, a line like
  `Fri 9 Jan · Algebra II · "§4.3"` with the date and course as the chips the
  student can correct. Never silently guess a date wrong.
- No date found → default to today and say so in that preview line.
- The existing four-field form stays, behind a "More options" link. This replaces
  the fast path, not the precise one.
- Keep it to the calendar page. This is not a global command bar.

## 3. Repeating assignments

`weeklyDates(startISO, endISO, weekday)` in `src/lib/dates.ts` already does the
work and is already used by the teacher bulk tool. This is mostly UI.

- In the add flow (both the NL box's "More options" and the form): a **Repeat**
  control — none / every week / every two weeks — plus an end date.
- Cap it at the existing 60-occurrence limit `weeklyDates()` enforces; say what
  will be created before creating it ("creates 12 items, Jan 9 – Mar 27").
- Creating writes **real dated rows**, as the teacher tool already does. No new
  recurrence table, no new column — that keeps the schema untouched and keeps
  every other screen working unchanged.
- Deleting one occurrence deletes only that one. That's the honest consequence of
  dated rows, and it's acceptable; don't build a series-delete.

## 4. Reminders

`src/lib/reminders.ts` exists and already does browser notifications. Tidy and
surface it rather than build something new.

- A single toggle on the calendar page: **"Remind me the night before"**, off by
  default.
- Turning it on asks for notification permission at that moment, not on page
  load. Permission denied → the toggle goes back off and says so plainly in one
  line; never leave it looking on when it can't fire.
- Fires for unfinished assignments only — ticked-off work is not news.
- This is a browser notification on a device the student has the app open on. It
  is **not** email or push, and the UI must not imply it is. One line under the
  toggle saying so is enough.

---

**Deliberately not copied:** Pomodoro timer, habit tracker, kanban board,
Eisenhower matrix. Each works exactly the same whether or not homework is in the
app, so none of them is a reason to switch to us — and each would cost a nav slot
Phase 2 just cleared.

## Done when

- Month / Week toggle works on both sizes, phone week view is a list, choice persists
- One-line entry parses date and course, shows the parse before committing
- Repeat creates the right dated rows and says how many first
- The reminder toggle asks permission when flipped and never lies about state
- Nav is still two items; `FEATURES.full` still restores the old app whole
- Tests pass with the flag off and on, with a test for each of the four
- No console errors; phone fold budget from 2b still holds
- Merged to `main`, both branches pushed, and **live on duesis.com** — verified
  by the `/assets/index-*.js` bundle name changing, not assumed

---

# PHASE 4 — the part TickTick can't do (build this)

This is the only reason to build this app rather than tell students to buy
TickTick. Everything up to here made the calendar worth opening; this is the
part that makes it worth opening *instead of* TickTick.

**Guardrails — read these first, they differ from Phase 3**

- Build on `phase-4-class-shared`, then **merge to `main` and deploy** when the
  checks pass, same as Phase 3. Push `main` and `claude/file-repo-push-8z5tyn`
  both, and confirm the live bundle changed before saying it's up. This is
  shown in one go on Tuesday, so it ships.
- **The one thing a deploy can't do by itself:** this needs a table that
  doesn't exist yet. Find out whether the live site has Supabase configured —
  if the site shows the sign-in gate rather than the demo banner, it does.
  Either way, put the SQL that has to be run in `supabase/`, and end the report
  with it quoted in full and a plain statement of whether the live site needs
  it run before class posting works there. Don't bury that.
- **Degrade, never crash.** If the table isn't there yet, class posting is
  unavailable and says so in one line; the rest of the calendar works exactly
  as it does today. Shipping the code before the SQL is run must be harmless.
- The schema change goes in `supabase/schema.sql` as new SQL, and the matching
  policies in `supabase/rls-auth.sql`. Don't edit or reorder what's there.
- Everything must still work in demo mode, which has no database at all.
- Nav stays at two. This lives inside the calendar page.
- One commit per numbered item; screenshot at 390×844 and 1440×900 when done.

## 0. First, say what this is

Before any code: one line in the product, where a student adds something for
the class, saying plainly that this shares **due dates, not answers**. Short,
not a policy paragraph. It is there because a school that hears "students post
the homework" will ask, and the honest answer is already the design.

## 1. The schema: one new table, one new policy

Keep it to the smallest change that works.

- `assignments` needs **no new column**. `created_by` already points at a
  profile, so a student-posted assignment is one whose author's role is
  `student`. That's the whole distinction.
- Add **one** table, `assignment_confirmations`: `assignment_id`, `student_id`,
  `created_at`, unique on the pair. One row means "I have this too."
- Policies: a student may insert an assignment only for a class they are
  enrolled in, and may update or delete only one they created. Anyone enrolled
  may confirm, once, and may remove their own confirmation.
- Write the SQL so it can be run on the existing database without dropping
  anything. Say in the report exactly what has to be run, and where.

## 2. Posting for the class

The one-line box already parses "Math §4.3 due Friday". Today it makes a
personal event. Now it can make either.

- Two choices where the box commits: **Just me** and **My class**. Default to
  Just me — the quieter mistake is a private note, not a wrong date sent to
  thirty people.
- My class is available only when the parse matched one of the student's own
  courses, since a class assignment needs a class. No course matched → the
  choice is unavailable, with one line saying why.
- A class post writes a real `assignments` row for that class, so it appears on
  every enrolled student's calendar exactly like a teacher's.
- The poster's name shows on it. Nobody posts something careless under a name
  nobody can see.

## 3. Confirmation, because one person can be wrong

- An assignment posted by a student shows **who posted it** and a confirm
  control: "I have this too". The count sits next to it: "3 classmates
  confirmed".
- An unconfirmed student post (count 0) is marked as such, quietly — it is
  information, not an alarm. One classmate confirming is what turns it from
  one person's claim into the class's.
- The person who posted it counts as the first confirmation; they obviously
  have it.
- Teacher-posted assignments show no confirm control: there is nothing to
  corroborate.

## 4. Fixing and removing

- The poster can edit the title and the due date, and can delete it. Nobody
  else can. An edit is a correction, so it changes what every classmate sees —
  that is the point.
- Deleting removes it for the class. Confirmations go with it.
- A student's own tick (done) is untouched by any of this: it stays private.

## Done when

- The "due dates, not answers" line is on screen where class posts are made
- One new table and its policies, as SQL that runs on the existing database
- The box can post to a class, defaulting to Just me, and says why when it can't
- A class post shows its author and its confirmation count, and can be confirmed
- Only the poster can edit or delete; deleting takes confirmations with it
- Works in demo mode, where there is no database, and degrades to one honest
  line if the table is missing rather than breaking the page
- Tests with the flag off and on; no console errors; phone budget from 2b holds
- Merged to `main`, both branches pushed, **live on duesis.com** — verified by
  the bundle name changing
- The report ends with the SQL to run and whether the live site needs it

---

# PHASE 2b — fix what Phase 2 got wrong on phones (DONE, on `phase-2-one-app`)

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

---

# PHASE 5 — the assignment market, and drag (build this)

Phase 4 put class posts straight onto every classmate's calendar. That was the
wrong default for two reasons, and this phase fixes both with one idea.

1. **Drag was impossible.** An assignment belongs to the whole class, so a
   student dragging "Unit 4 quiz" to Friday moved it for thirty people. Drag
   had to be cut.
2. **A wrong post spreads before anyone can judge it.** The confirmation count
   arrived as a warning label on something already sitting in your week.

The fix: **a class post goes to a market, not to a calendar.** You browse what
your classes have posted, see how many classmates took it, and pick the ones
that apply to you. What you pick becomes *your copy* — so dragging it moves
only your date, and a post nobody picks bothers nobody.

The confirmation count stops being a warning and becomes a rating you see
*before* you take it.

**Guardrails**

- Build on `phase-5-market`, then **merge to `main` and deploy** when the
  checks pass, same as Phase 4. Push `main` and `claude/file-repo-push-8z5tyn`
  both, and confirm the live bundle changed before saying it's up.
- **The schema change is one column**, not a new table. Put the SQL in
  `supabase/market.sql` and append it to `schema.sql`; end the report with it
  quoted in full and say plainly whether the live site needs it run. The live
  site **is** on Supabase (it shows the sign-in gate), and
  `supabase/class-posting.sql` has already been run there.
- **Degrade, never crash.** If the column isn't there yet, the market is
  unavailable and says so in one line; the rest of the calendar works.
- Everything must still work in demo mode, which has no database.
- One commit per numbered item. Screenshot at 390×844 and 1440×900.
- **Items 1–4 are the phase. Item 5 (drag) is last and droppable** — if it
  isn't solid, ship 1–4 and say so. A half-working drag is worse than none.

## 1. The schema: one new column

`assignment_confirmations` already means "this classmate has this too". Under
this phase that is the same row as "this is on my calendar", so reuse it.

- Add one nullable column, `due_date date`. Null means "the date it was posted
  with"; a value means "the date I moved it to".
- The poster now gets a row of their own when they post (it is on their
  calendar too). Backfill one row per existing student-posted assignment for
  its author, so nothing already posted loses its author's copy.
- No new table, no new policy shape. The existing policies already say a
  student may insert and delete only their own row; update needs the same rule
  adding, since dragging is an update.

## 2. The calendar shows only what you picked

- A student's calendar shows: assignments they have a row for, plus their own
  personal events. Nothing else.
- The date it uses is `due_date` when set, otherwise the assignment's.
- When a student has moved an item off its posted date, say so quietly on the
  item's card: "Moved from Friday, December 18". They should never silently
  believe the class date is their date.
- Teachers are unchanged: they see their classes' assignments as they always
  have. This whole phase is a student's view.

## 3. The market

A third nav item: **Calendar · Market · Classes**.

- Lists, grouped by course, every assignment posted to the student's classes
  that they have not picked. Newest first within a course.
- Each row: title, course, the posted due date, who posted it, and how many
  classmates have taken it ("4 classmates have this"). A teacher's post is
  marked as the teacher's and sorts above student posts in its course.
- One button per row: **Add**. It adds the row and the item appears on the
  calendar at the posted date.
- Per course, one **Add all** — the student who just wants everything should
  not have to tap eleven times.
- Picked items stay reachable: a "Picked" filter shows what you have taken, so
  a student who added something by mistake can remove it. Removing takes it off
  your calendar only.
- A post with nobody on it yet is marked "No one yet", quietly — it is the
  first person's claim, not an alarm.

## 4. Nobody should sit at an empty calendar

Opt-in's one real risk is a student opening the app to nothing. Three guards:

- The Market nav item carries a count of unpicked assignments.
- An empty (or thin) calendar says what is waiting: "7 assignments from your
  classes are in the Market", linking there.
- A student who has just picked classes lands on the Market, not the calendar,
  the first time — there is nothing on the calendar yet by definition.

## 5. Drag to change your own date (last; droppable)

Now safe, because the date being dragged is the student's own.

- **Desktop:** drag an assignment or event to another day in the month or week
  grid. It writes `due_date` on the student's row (or the event's date) and
  nothing else. Dragging a teacher-posted assignment you picked is fine — it is
  your copy.
- **Phones: do not fake drag.** Touch-dragging inside a scrolling grid is
  unreliable. Instead the item's row opens with a date control, so changing a
  date on a phone is two taps and always works.
- A dragged item keeps the "Moved from …" line from item 2, and the card has a
  one-tap way back to the posted date.
- Nothing a student drags is ever visible to a classmate.

## Done when

- One new column and its SQL, runnable on the existing database, plus the
  author backfill
- A student's calendar shows only picked assignments and their own events
- The Market lists unpicked class assignments with poster and take-count, and
  Add / Add all / remove all work
- Moving an item shows where it moved from, and the class never sees it
- The empty-calendar guards are in place and the Market nav shows a count
- Drag works on desktop, and phones get a date control instead
- Works in demo mode; degrades to one honest line if the column is missing
- Tests with the flag off and on; no console errors; phone fold budget holds
- Merged to `main`, both branches pushed, live on duesis.com, bundle changed
- The report ends with the SQL and whether the live site needs it run

---

# PHASE 6 — make it look designed, not generated (build this)

The app is restrained in the right ways already: no gradients, no emoji, no drop
shadows, hairlines rather than boxes, a warm off-white rather than pure white,
and overdue shown as a red edge instead of red text. None of that changes.

What makes it read as generated is narrower than it looks, and all of it is CSS
and copy:

1. **Every page opens with a title and an explanatory paragraph.** On a 390px
   phone the Market spends the top 40% of the first screen explaining itself.
   Real products put that sentence in the empty state, not above the content
   forever.
2. **The tools outweigh the content.** The first things the eye lands on are a
   filled blue "All my courses" pill and a full-width empty input box. What is
   actually due is pale and truncated.
3. **Everything is the same.** One border, one radius, 13px for every secondary
   line. Past the month title there is no typographic hierarchy, and the date
   numerals shift width as the month changes.
4. **The typeface is the system default**, which is half of the "unfinished"
   feeling on its own.

**Guardrails**

- Build on `phase-6-type`, then **merge to `main` and deploy** when the checks
  pass. Push `main` and `claude/file-repo-push-8z5tyn` both, and confirm the
  live bundle changed.
- **CSS, copy and markup only.** No schema change, no repository change, no
  behaviour change. Nothing a test asserts about *what the app does* may move.
- Every existing test must still pass. Update a test only where it asserts copy
  this phase deliberately removes, and say which in the report.
- The phone fold budget from Phase 2b holds: at 390×844 with the demo banner
  showing, the first grid row and two day-list rows stay above the tab bar.
- One commit per numbered item. Screenshot at 390×844 and 1440×900 when done.

## 1. One typeface, self-hosted

- Install **Geist** and **Geist Mono** as npm dependencies (`@fontsource-variable/geist`
  and `@fontsource-variable/geist-mono`, or the non-variable `@fontsource/…`
  packages if the variable ones aren't published) and import them in
  `src/main.tsx`. Self-hosted and bundled: no request to a font CDN, nothing to
  go wrong on school wifi, nothing to fail in the Netlify build.
- `--font-sans` becomes Geist followed by **the existing stack unchanged**, so a
  font that fails to load degrades to exactly today's look rather than to Times.
- Add `--font-mono` for Geist Mono. It is for numerals only (item 2), not for body text.
- Latin subset only if that is a one-line option. Report what the fonts add to
  the bundle, gzipped.

## 2. Numerals that sit still, and one display size

- Calendar day numbers, the Market's counts, and the nav badge use `--font-mono`
  with `font-variant-numeric: tabular-nums`, so 11 and 28 take the same width
  and the grid stops shimmering when the month changes.
- The month title is the one display-sized thing on the page: weight 600,
  `letter-spacing: -0.02em`. Nothing else on the page goes above ~15px.
- Secondary lines (the "Algebra II · Overdue" under an item, the Market's meta
  line) drop to 12px with `letter-spacing: 0.005em`, so they read as a caption
  rather than as smaller body text.

## 3. No page opens with a paragraph

- **Market:** delete the standing paragraph under the heading. The To pick ·
  N / Picked · N switch already says what the page is. Move the explanation into
  the empty state, where it is actually useful.
- **Classes (the class picker):** keep only the sentence carrying the count
  ("You've selected 4"); the rest goes into the state a student sees before they
  have picked anything.
- **Keep** the "Class posts share due dates, not answers." line. That one is
  doing real work, and it only appears at the moment a class post is made.

## 4. Tools get out of the content's way

- **Quick-add:** one line, no box. A hairline underneath rather than a full
  border, placeholder only, no visible Add button at rest. It gains its border
  and its button on focus, or as soon as something is typed. Phones keep today's
  behaviour, where it opens from the day list's + Add.
- **Export (.ics):** on desktop it leaves the chip row and becomes an icon
  button on the month row, which is where phones already put it.
- **Course chips:** an unselected chip is plain text with its coloured dot, no
  coloured border. Only the selected chip is filled. "All my courses" is the
  default state, so at rest it should read as selected — not as the loudest
  control on the screen.

## 5. The grid stops shouting about emptiness

- Desktop day cells: min-height from about 106px down to 84px. All six weeks
  still show; the month takes roughly 500px instead of 640, and the eye reaches
  the items sooner.
- Item bars: title weight 500, and the pastel **text** colour one step darker so
  a title reads at a glance instead of looking disabled. The pastel backgrounds
  and the overdue red edge stay exactly as they are — the accessibility test
  that checks the grey event fill and the red edge must still pass untouched.
- Past days keep their 55% fade. Today's column gets a very light brand tint, so
  the eye lands on today before it lands on the chrome.

## 6. Find out why the Market's rows look faded

On a 390px phone the Market's rows render pale grey with greyed-out Add buttons.
Work out whether that is a fade-in animation a screenshot caught mid-way, a
disabled state being applied when it shouldn't be, or a real bug. Say which in
the report, and fix it if it is a bug.

## Done when

- Geist is bundled and self-hosted, with the old stack still the fallback, and
  the report says what it costs gzipped
- Date numerals are tabular and the month title is the only display size
- No page carries a standing explanatory paragraph; those words live in empty
  states
- Quick-add is a line at rest, Export is an icon on desktop, unselected chips
  are plain
- The month grid is shorter, item titles read at a glance, today is tinted
- The faded Market rows are explained, and fixed if they are a bug
- Every existing test passes, flag off and on, with only deliberately-removed
  copy updated; no console errors; the Phase 2b phone fold budget holds
- Merged to `main`, both branches pushed, live on duesis.com, bundle changed

---

# PHASE 7 — a front door (build this)

Type `duesis.com` today and you get a cream page, empty but for a sign-in card
in the middle of it. Someone who has not been told what this is learns nothing.
The app behind that card is finished; the door to it is not.

This phase builds the signed-out landing page. It is the page a teacher opens
when a student says "we made this", and the page a student opens when a friend
sends them the link.

**Guardrails for this phase**

- Branch `phase-7-landing`, merge to `main`, push both branches, deploy.
- **New files, CSS and copy only.** No schema change, no change to what any
  signed-in screen decides or shows. The calendar, the Market and Classes are
  not part of this phase and must look exactly as they do now.
- **Every figure on this page is true and checkable.** No invented count of
  schools, students or assignments. No testimonials, no star ratings, no logos
  of schools that do not use it. If a number cannot be pointed at in the code
  or the seed, it does not go on the page.
- **Do not name another product on the page.** Not TickTick, not Google
  Classroom, not anything else. Say what this does; do not say what another
  app fails to do. "Free" and "shared" stand on their own.
- **The reminder's limit is stated wherever the reminder is mentioned.** It is
  a notification in that browser, from 6 pm the evening before, while Homework
  Hub is open on that device. It is not an email and not a phone push. The app
  already says this honestly; the landing must not quietly drop it.
- `?demo` still works, every existing test passes, and the Phase 2b phone fold
  budget holds.
- Screenshot at 390×844 and 1440×900.

## 1. Where the landing lives, and where sign-in goes

Signed out, `/` becomes the landing page. The sign-in card moves to
`/sign-in`, unchanged — same email field, same "Email me a sign-in link", same
"No password" line. Every existing route keeps working, and a signed-in
visitor at `/` still goes where they go today.

`?demo` must keep taking a visitor straight into the demo, as it does now.

## 2. The sections, in order

A scrolling page of full-width bands, each with its own background, no
hairline rules between them. Two neighbouring bands never share a tone. The
content inside every band is held to one measure.

**1. Hero.** The headline, one sentence under it, two buttons, and a phone
holding the real app.

- Headline: the app's own line already exists — "Every class's due dates in
  one place." Use it, or something equally plain. It is the largest type on
  the site.
- One sentence under it, not two. Something like: "Your classes post the work;
  you pick what you have; it lands on one calendar you can drag around."
- Two buttons: **See the demo** first and dominant, **Sign in** second.
- The phone holds `/calendar?demo` in an iframe at 390×844, drawn smaller —
  the real month view with the real sample data, not a picture of it. It is a
  view, not a control: `inert`, out of the tab order, hidden from screen
  readers. The sample beside it carries the words.

**2. How it works.** Three steps, each beside its own screen, alternating
sides. Each screen is another iframe of the real app.

1. Pick your classes. → `/courses?demo`
2. Someone posts the assignment once — a classmate or the teacher — and you
   pick the ones you actually have. → `/market?demo`
3. It lands on your calendar, and you can drag it to the day you'll do it. →
   `/calendar?demo`

**3. Two reasons** — the one dark band, white figures on near-black. This is
the band that makes the page look built rather than written.

- **$0** — "Free. There is no trial, no paid tier and no upgrade screen."
- **1** — "One person types the assignment in. Everyone else in the class
  picks it up from the Market."

Two figures, not three. Do not pad to three with a number you cannot point at.

**4. The Market**, its own band, because it is the thing a personal planner
cannot do. Show a real Market row — pulled from the seed through the same code
the Market screen uses, so it can never show a row the app would not. Say
plainly:

- An assignment posted by a classmate says who posted it and how many
  classmates have it.
- Nothing enters your calendar until you press Add. Your calendar is yours.
- A teacher's post says it came from the teacher.

**5. For teachers.** Short. Post it once and the class picks it up; you are
not chasing anyone to write it down. One link into the demo as a teacher if
that is possible without a sign-in — if it is not, drop the link rather than
build a new route for it, and say so in the report.

**6. Footer.** The mark, one line on what this is, links to the demo, sign-in
and the Classes page, and the honest note about what the reminder is.

## 3. The surface

The visual language is already set by Phase 6 and is not up for revisiting:
Geist, the warm neutrals, the one accent, tabular numerals. The landing uses
them. Specifically:

- Every band's vertical padding follows what is in it. A band holding one
  heading and a paragraph does not get the same padding as one holding phones.
  No band is more than about twice the height of its content.
- No section leaves half its width empty on a laptop. A single column of text
  either gains a second column or has its measure narrowed.
- Course colours are the calendar's own. Wherever a course colour appears on
  the landing, it sits on a light surface, exactly as it does in the app.
- A little motion: each section's words fade and rise a short distance once as
  it comes into view, about 400ms, slightly staggered; the hero's on load. All
  of it inside `prefers-reduced-motion: no-preference`. Motion never moves a
  calendar, a Market row or a course colour — those appear as they are.

## 4. No photographs

Nomistry's landing earns a photograph because the subject is a restaurant.
This one does not: the subject is a calendar, and the calendar is the picture.
The hero is a plain warm band with the phone and the type carrying it. Do not
add stock photography of students.

## Done when

- `duesis.com` signed out is the landing page, and `/sign-in` is the card,
  unchanged
- The phones hold the real app, inert, showing the demo's own data
- No two adjacent bands share a tone, and the two figures sit on a dark band
  in white
- Nothing on the page is a number, name or claim that cannot be pointed at in
  the code or the seed; no other product is named
- Wherever the reminder is mentioned, what it actually is is mentioned too
- No band is more than about twice the height of its content, and no section
  leaves half its width empty at 1440
- Sections rise into view once, and nothing moves under reduced motion
- `?demo` still works; every existing test passes flag off and on, with only
  deliberately-changed copy updated, and changed tests are named; no console
  errors
- Merged to `main`, both branches pushed, live on duesis.com

---

# PHASE 7b — the phones are showing a disclaimer, not the app

Phase 7's page is right. Four things on its surface are not. Fix those and
nothing else: same guardrails as Phase 7 — new files, CSS and copy on the
landing only, no true-figure invented, no other product named, every existing
test passing flag off and on, changed tests named.

Branch `phase-7b-landing-fixes`, merge to `main`, push both branches, deploy.

## 1. The phones show the demo banner and the account picker

Every iframe on the landing opens the demo as a visitor would, so the top
third of each phone is the yellow "Sample data. Everyone and everything here
is made up…" banner plus the "Signed in as — Mina Kim · G10" dropdown. A
first-time visitor's eye lands on a disclaimer and a form control instead of
on a calendar. This is the one that matters.

Add a frame mode: `?demo&frame`. In it the app is the demo exactly as it is
now — the same seed, the same data — but

- the demo banner is not rendered,
- the account picker is not rendered (frame mode is always the seeded student,
  or the account the URL asks for),
- nothing it does is written back to the tab's own demo state, so the frames
  always show the demo as shipped even if someone has been changing the demo
  in that browser.

Frame mode is for the landing's iframes only. Nothing inside the app links to
it, and a visitor who reaches the demo any other way still gets the banner —
the honesty about sample data is not being removed, only moved off the
thumbnails, where the landing's own caption already says it.

Each frame should also open on the part it is illustrating, so step 2's phone
shows the Market's list rather than the top of the page.

## 2. The header has no way into the demo

Top right is "Sign in" alone. "See the demo" is the primary action everywhere
else on the page and should be in the header too, as a filled button, with
Sign in beside it as a plain link. Logo left, Sign in then the button right.

## 3. The bands disagree about how big a heading is

"For teachers" is display-size. "Two reasons" is a small uppercase label. "The
Market" is a small uppercase eyebrow above a display-size line. Pick one
system and apply it to every band: an optional small uppercase eyebrow, then
one display-size heading. The ink band currently has no display-size line at
all, so give it one — its two figures are not a substitute for a heading.

## 4. "For teachers" leaves half its width empty

The heading sits alone in the left column with two short paragraphs on the
right. Either give the left column something real — the Market row as a
teacher posts it, say — or narrow the whole block and centre it. Same rule as
Phase 7: no section leaves half its width empty at 1440, and no band is more
than about twice the height of its content.

## Done when

- No phone on the landing shows the demo banner or the account picker, and the
  frames show the demo as shipped however the tab's own demo has been changed
- Opening `?demo` without `frame` still shows the banner, unchanged
- The header carries See the demo as a filled button, with Sign in beside it
- Every band uses the same heading system, and the ink band has a heading
- No section leaves half its width empty at 1440
- `?demo` works, every existing test passes flag off and on, changed tests are
  named, no console errors
- Merged to `main`, both branches pushed, live on duesis.com

---

# PHASE 7c — the app is called Duesis

The product's name is **Duesis**, after the domain it lives on. "Homework Hub"
was a working title and is now wrong everywhere it appears.

Branch `phase-7c-rename`, merge to `main`, push both branches, deploy.

## What changes

Every visible "Homework Hub" becomes "Duesis". That includes, at least:

- the wordmark in the app's top bar and in the landing's header and footer
- the browser tab title on every page, and the page's meta description
- the PWA manifest's `name` and `short_name`
- the sign-in card's heading
- the reminder's own sentence, which currently reads "…while Homework Hub is
  open on that device" — it must still say exactly what the reminder is, only
  with the new name
- any aria-label, alt text or screen-reader string carrying the old name
- the landing's footer line

Find them by searching the source for the string rather than by memory, and
say in the report how many places changed.

## What does not change

- The tagline stays: "Every class's due dates in one place."
- The mark (the icon) is unchanged. Only the word beside it changes.
- No URL, route, repo name, database table, column or environment variable
  changes. This is the visible name only.
- No copy is rewritten beyond swapping the name. If a sentence reads awkwardly
  with the new name, say so in the report rather than rewriting it.

## Capitalisation

The product is **Duesis**, capital D, the rest lower case, in running text and
as the wordmark. Not DUESIS, not duesis, except where an existing style rule
already uppercases a whole line.

## Tests

Every test that asserts the old string is a test this phase deliberately
changes. Update them and list them. Add one test that fails if "Homework Hub"
appears anywhere in the rendered interface, at both sizes, signed out and in
the demo — the same shape as the no-"safe" sweep in the other project.

## Done when

- "Homework Hub" appears nowhere a visitor can see it, and a test enforces it
- "Duesis" appears in the top bar, the tab title, the manifest, the sign-in
  card and the footer
- The tagline and the mark are unchanged; no route or table changed
- `?demo` works, every existing test passes flag off and on, changed tests are
  named, no console errors
- Merged to `main`, both branches pushed, live on duesis.com
