# Homework Hub — Calendar Restyle

Repo: `github.com/wookhur/Chloecapstone` · Live: duesis.com
Drop this file in the repo root. Written for Claude Code.
Last updated: 2026-12-19

---

## 1. The job

The app already works. The calendar already exists at `/calendar`, with subject
colors, course filters, month navigation, iCal export, and manual event entry.

**This is a restyle, not a build.** Four specific changes, listed in section 3.
Nothing else in the app should be touched.

Scope discipline matters here more than usual: this codebase has discussions,
practice quizzes, a counselor console, a parent view, Google Classroom import,
and a weekly email digest. None of that is in scope. If a change seems to require
touching those, stop and ask.

---

## 2. Why

The original premise was that **teachers post assignments into the app.** That is
false at this school — there is no official homework system, teachers each do
their own thing, and most just say it out loud in class. That is why usage
stopped after July.

Fixing that premise is a later, larger job (students enter the homework and
classmates see it). Before any of that, the calendar has to be good, because of
what a real user told us.

### What the user said

A student at the school who used TickTick for homework:

- She liked **the calendar view** specifically — not the list.
- She called the app **"aesthetic."**

So the calendar is the product's face, and visual quality is the adoption
mechanism, not decoration. That is what this pass is for.

(Worth knowing: TickTick's calendar view is a **paid** feature, roughly $36/year.
Homework Hub gives it away free.)

---

## 3. The four changes

### 1. Pills: outlined + dot → filled pastel

This is the big one — most of the visual difference.

Today each assignment renders as a bordered box with a colored dot and text:
three competing elements per pill. The reference uses **one filled pastel bar**
with text in a deeper tone of the same hue. No border, no dot.

### 2. Light theme as the default

The app currently follows the device's appearance setting. The reference look is
light and airy, and that is the target. Make light the default rather than
following the device.

Dark mode may stay in the codebase and should not visibly break, but it is not
what is being judged on Tuesday. Do not spend time tuning it.

### 3. Dim past dates

Days before today render their whole contents at 55% opacity, pills included.

This sounds minor and is not. Dimming the past makes the current week jump
forward without adding any highlight, and it is most of why the reference reads
as calm.

### 4. Drag a pill to another day to change its due date

The only new behaviour. Desktop only — no touch drag.

Lowest priority of the four. If time runs short, ship 1–3; the look is what
matters on Tuesday.

---

## 4. Design spec

### Reference images — look at these first

In `design-reference/`:

| file | what it is |
|------|-----------|
| `01-ticktick-month-view.jpg` | **The main reference.** Layout, pill treatment, spacing, the whole feel |
| `02-ticktick-visual-language.jpg` | TickTick's marketing page — palette and tone |
| `03-duesis-current-landing.jpg` | Homework Hub's sign-in page today |

**Read `01` before writing any CSS.** The tokens below were derived from it, but
the image carries things the numbers do not.

**Reference, not a target to clone.** Match the *restraint* — the airiness, the
muted palette, the absence of visual noise. Do not reproduce their layout chrome,
iconography, or branding. A month grid with colored event bars is a generic
pattern that Google, Apple and Outlook all use; that is the part we are drawing
on.

Keep `design-reference/` out of version control.

### The core idea

**Pastel pill bars on a near-white grid.** No shadows, no gradients, no icons
inside the grid. The restraint is the design.

### Month grid

```
background        #FFFFFF
cell border       1px #EDEDED          hairline only, no outer shadow
cell min-height   110px
weekday row       11px #9AA0A6, centered
date number       11px, #9AA0A6, top-left, 6px padding
today             number in white on a #4772FA filled circle, 20px
other-month days  #C8CCD0
past dates        whole cell contents at 55% opacity — pills included
```

Weekends get no special color. Resist the urge.

### Assignment pill

```
width             cell width minus 8px
height            19px
radius            4px
font              11px / weight 500, single line, ellipsis, 6px left padding
gap               4px vertical between pills
no border, no dot — the fill carries the color
hover             background darkens ~4%, cursor: grab
overflow          past 4 in a cell, show "+N more" as a plain grey line
```

### Subject colors

Pastel background, deeper text of the same hue:

| name     | background | text      |
|----------|------------|-----------|
| lavender | `#EDEBFB`  | `#5B4FC4` |
| mint     | `#E4F5EC`  | `#2E7D55` |
| peach    | `#FDEDE8`  | `#C2552F` |
| sky      | `#E6F1FD`  | `#2A6BB8` |
| lemon    | `#FBF3DC`  | `#8A6A1A` |
| rose     | `#FBE9EF`  | `#B03A62` |

⚠️ **Subject colors are shared.** `src/lib/` defines them and the dashboard course
cards, filter chips and other pages use the same values. Changing the palette
changes those too. Check what else consumes it before editing, and say what will
be affected.

### Typography

Nothing heavier than weight 500 inside the grid.

### Mobile

Students are on phones — the mobile calendar matters at least as much as desktop.
Check how it currently renders before changing anything; if it already collapses
sensibly, restyle it to match and leave the structure alone.

If it does not, use the standard pattern (Google, Apple and TickTick all do this):
compact grid with up to 3 colored dots per day, tapping a date opens that day's
list below the grid. No drag on mobile.

---

## 5. Before starting

Report these, then wait:

1. Which branch does Netlify deploy from? The repo's default branch is currently
   a `claude/…` branch, while the README says Netlify builds from `main`. Confirm
   which one is live before any push.
2. Where is the calendar component, and where are the subject colors defined?
3. What else consumes those colors?
4. How does the calendar currently render on mobile?

---

## 6. Checking the work

`?demo` runs the whole app on built-in sample data with no sign-in:

```
npm run dev          →  http://localhost:5173/calendar?demo
```

Use it. It is the fastest way to see a full calendar with real-looking data.

Screenshot at **390px** and **1440px**, compare against
`design-reference/01-ticktick-month-view.jpg`, list what does not match, fix,
repeat. Expect two or three rounds.

There is a Playwright suite (`npm test`) covering the calendar. Run it after the
restyle — a styling change can break selectors.

---

## 7. Done when

- The calendar is light, with filled pastel pills and no dots or borders
- Past days are dimmed; today is marked
- Correct at 390px and at 1440px
- `npm test` passes
- No console errors
- Nothing outside the calendar changed appearance unintentionally

---

## 8. Notes

- Commits small and readable, one per change. The student owns this project and
  will have to explain this work later.
- Push only after confirming which branch is live (section 5, item 1).
