import { test, expect } from '@playwright/test';
import { USERS, signInAs, navTo, switchedOff, isoDate } from './helpers';
import { FEATURES } from '../src/lib/features';

/**
 * Phase 2: the app is the calendar plus the page where you pick classes. These
 * only make sense with the rest switched off.
 */
test.describe('one app', () => {
  test.skip(FEATURES.full, 'Only applies while FEATURES.full is false');

  test('opening the app lands on the calendar', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/calendar$/);
    await expect(page.locator('.calendar-grid')).toBeVisible();
  });

  test('the nav is Calendar, Market and Classes for students; teachers have no Market', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    await expect(page.locator('.rail-item')).toHaveText([/Calendar/, /Market/, /Classes/]);
    await page.click('.rail-item:has-text("Classes")');
    await expect(page.locator('h1')).toHaveText('Classes');
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.rail-item')).toHaveText([/Calendar/, /Classes/]);
  });

  test('no link leads into a switched-off feature', async ({ page }) => {
    await page.goto('/courses');
    await expect(page.locator('a[href="/courses/import"]')).toHaveCount(0);

    await page.goto('/courses/c-alg2/home');
    const tabs = page.locator('.course-nav a');
    await expect(tabs.first()).toBeVisible();
    await expect(page.locator('.course-nav a:has-text("Discussions"), .course-nav a:has-text("Quizzes")')).toHaveCount(0);
    await expect(page.locator('.course-content a[href*="discussions"]')).toHaveCount(0);
  });

  test('switched-off pages still exist behind the flag', async ({ page }) => {
    // Routes stay registered: nothing was deleted, only hidden.
    await page.goto('/discussions');
    await expect(page.locator('.notfound')).toHaveCount(0);
    await expect(page.locator('h1')).toContainText('Discussions');
  });
});

/**
 * Phase 5: class posts go to a Market, and each student picks what applies.
 * Navigation stays in-app: demo data lives in memory, and a page load resets it.
 */
test.describe('market', () => {
  test('lists what your classes posted that you haven\'t picked, with who posted it and how many have it', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    await navTo(page, 'Market');
    await expect(page.locator('h1')).toHaveText('Market');

    const alg = page.locator('.market-course[aria-label="Algebra II"]');
    await expect(alg.locator('.market-row')).toHaveCount(1);
    await expect(alg.locator('.market-row')).toContainText('Bring graph paper for §4.4');
    await expect(alg.locator('.market-row')).toContainText('Posted by Leo Fontaine · 2 classmates have this');
    // A post nobody has taken is quiet about it, not alarming.
    const span = page.locator('.market-course[aria-label="Spanish III"] .market-row');
    await expect(span).toContainText('Posted by Sr. Diaz (teacher)');
    await expect(span.locator('.market-taken')).toHaveText('No one yet');
    await expect(span.locator('.market-taken')).toHaveClass(/is-none/);
    // What she already picked isn't offered again.
    await expect(page.locator('.market-row', { hasText: 'Quadratics worksheet' })).toHaveCount(0);

    // Add puts it on her calendar at the date it was posted with.
    await alg.getByRole('button', { name: 'Add Bring graph paper for §4.4' }).click();
    await expect(alg).toHaveCount(0);
    await navTo(page, 'Calendar');
    await page.click('.calendar-item.is-assignment:has-text("Bring graph paper")');
    const card = page.locator('.section:has-text("Selected assignment")');
    await expect(card.locator('.class-post-by')).toHaveText(/Posted for the class by Leo Fontaine · 3 classmates have this/);
    await expect(card.locator('.moved-from')).toHaveCount(0);
  });

  test('a classmate\'s fresh post reaches you through the Market, under their name', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const box = page.locator('.quick-add');
    await box.locator('input[aria-label="Add to your calendar"]').fill('Math worksheet 4.5 due tomorrow');
    await box.getByRole('button', { name: 'My class' }).click();
    await box.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(page.locator('.calendar-item.is-assignment', { hasText: 'worksheet 4.5' })).toBeVisible();

    await signInAs(page, USERS.leo);
    await navTo(page, 'Market');
    const row = page.locator('.market-row', { hasText: 'worksheet 4.5' });
    await expect(row).toContainText('Posted by Mina Kim · 1 classmate has this');
    await row.getByRole('button', { name: /^Add / }).click();
    await navTo(page, 'Calendar');
    await expect(page.locator('.calendar-item.is-assignment', { hasText: 'worksheet 4.5' })).toBeVisible();
  });

  test('a teacher\'s post sorts above students\', Add all takes a course at once, and Picked removes from your calendar only', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.leo);
    // Leo takes the Unit 4 quiz off his calendar from Picked.
    await navTo(page, 'Market');
    await page.getByRole('button', { name: /^Picked/ }).click();
    await page.getByRole('button', { name: 'Remove Unit 4 quiz from my calendar' }).click();
    await expect(page.locator('.market-row', { hasText: 'Unit 4 quiz' })).toHaveCount(0);
    await navTo(page, 'Calendar');
    await expect(page.locator('.calendar-item', { hasText: 'Unit 4 quiz' })).toHaveCount(0);
    // Only from his: Mina still has it.
    await signInAs(page, USERS.mina);
    await expect(page.locator('.calendar-item', { hasText: 'Unit 4 quiz' })).toBeVisible();

    // Zoe posts for Algebra II; in Leo's Market the teacher's quiz comes first.
    await signInAs(page, USERS.zoe);
    const box = page.locator('.quick-add');
    await box.locator('input[aria-label="Add to your calendar"]').fill('Math protractor Friday');
    await box.getByRole('button', { name: 'My class' }).click();
    await box.getByRole('button', { name: 'Post', exact: true }).click();
    await signInAs(page, USERS.leo);
    await navTo(page, 'Market');
    const alg = page.locator('.market-course[aria-label="Algebra II"]');
    await expect(alg.locator('.market-title')).toHaveText(['Unit 4 quiz', 'protractor']);

    await alg.getByRole('button', { name: 'Add all 2' }).click();
    await expect(alg).toHaveCount(0);
    await navTo(page, 'Calendar');
    await expect(page.locator('.calendar-item', { hasText: 'Unit 4 quiz' })).toBeVisible();
    await expect(page.locator('.calendar-item', { hasText: 'protractor' })).toBeVisible();
  });

  test('the Market nav item counts what is waiting', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const market = page.locator('.rail-item', { hasText: 'Market' });
    await expect(market.locator('.rail-badge')).toHaveText('2');
    await expect(market).toContainText('2 to pick');
    await navTo(page, 'Market');
    await page.getByRole('button', { name: 'Add Cultural presentation' }).click();
    await expect(market.locator('.rail-badge')).toHaveText('1');
    // Mina's calendar is full, so it doesn't nag her about the rest.
    await navTo(page, 'Calendar');
    await expect(page.locator('.calendar-market-hint')).toHaveCount(0);
  });

  test('a student with nothing picked opens on the Market, and an empty calendar says what is waiting', async ({ page }) => {
    // Jay has chosen his classes and picked nothing yet.
    await page.addInitScript(() => localStorage.setItem('hwhub.currentUserId', 's-jay'));
    await page.goto('/');
    // With the whole app back on, home is its Dashboard, as it was before.
    if (FEATURES.full) await navTo(page, 'Market');
    else await expect(page).toHaveURL(/\/market$/);
    await expect(page.locator('.market-row', { hasText: 'Limits practice set' })).toBeVisible();

    await navTo(page, 'Calendar');
    const hint = page.locator('.calendar-market-hint');
    await expect(hint).toHaveText(/1 assignment from your classes is in the Market/);
    await hint.locator('a').click();
    await expect(page).toHaveURL(/\/market$/);

    // Once something is picked, home is the calendar again and the hint goes.
    await page.getByRole('button', { name: 'Add Limits practice set' }).click();
    await navTo(page, 'Calendar');
    await expect(page.locator('.calendar-market-hint')).toHaveCount(0);
    await expect(page.locator('.calendar-item', { hasText: 'Limits practice set' }).first()).toBeVisible();
  });

  test('having just picked classes, the next step is the Market', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('hwhub.currentUserId', 's-jay'));
    await page.goto('/courses/browse');
    await page.getByRole('link', { name: /See what your classes have posted/ }).click();
    await expect(page).toHaveURL(/\/market$/);
  });

  test('teachers have no Market', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.rail-item', { hasText: 'Market' })).toHaveCount(0);
  });
});

test.describe('calendar', () => {
  test('assignments and personal events are distinguishable without color', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    // Subject palettes and category palettes share hex values, so the two kinds
    // must differ structurally: a coloured bar with no icon vs a grey bar with one.
    const assignment = page.locator('.calendar-item.is-assignment').first();
    const event = page.locator('.calendar-item.is-event').first();
    await expect(assignment).toBeVisible();
    await expect(event).toBeVisible();
    await expect(assignment.locator('.icon')).toHaveCount(0);
    await expect(event.locator('.icon')).toHaveCount(1);
    await expect(event).toHaveCSS('background-color', 'rgb(242, 243, 245)'); // #F2F3F5
    await expect(event).toHaveCSS('border-top-width', '0px');
  });

  test('the month is the page heading, with Today and arrows beside it', async ({ page }) => {
    await page.goto('/calendar');
    // No "Calendar" title above it: the calendar is the app.
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText(/^[A-Z][a-z]+ \d{4}$/);
    const nav = page.locator('.calendar-head .calendar-nav');
    await expect(nav.locator('button:has-text("Today")')).toBeVisible();
    await expect(nav.locator('button[aria-label="Previous month"]')).toBeVisible();
    await expect(nav.locator('button[aria-label="Next month"]')).toBeVisible();
  });

  test('week view: seven columns, steps by week, and is remembered', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const month = await page.locator('h1').textContent();
    // A segmented control left of Today, not two loose buttons.
    const views = page.locator('.calendar-head .calendar-view[role="group"]');
    await views.locator('button:has-text("Week")').click();
    await expect(views.locator('button:has-text("Week")')).toHaveAttribute('aria-pressed', 'true');

    await expect(page.locator('.calendar-grid.is-week .calendar-cell')).toHaveCount(7);
    await expect(page.locator('.calendar-cell.today')).toHaveCount(1);
    // Room to list everything, so nothing hides behind "+N more".
    await expect(page.locator('.calendar-more')).toHaveCount(0);
    const week = await page.locator('h1').textContent();
    expect(week).toMatch(/^[A-Z][a-z]{2} \d+ – /);

    // The arrows step a week, and Today comes back to this one.
    await page.click('button[aria-label="Next week"]');
    await expect(page.locator('h1')).not.toHaveText(week!);
    await expect(page.locator('.calendar-cell.today')).toHaveCount(0);
    await page.click('.calendar-nav button:has-text("Today")');
    await expect(page.locator('h1')).toHaveText(week!);

    // Past-day dimming works the same as in month view.
    const past = page.locator('.calendar-cell.is-past');
    if (await past.count()) {
      await expect(past.first().locator('.calendar-cell-head')).toHaveCSS('opacity', '0.55');
    }

    // The choice survives a reload, and Month brings the month back.
    await page.reload();
    await expect(page.locator('.calendar-grid.is-week .calendar-cell')).toHaveCount(7);
    await views.locator('button:has-text("Month")').click();
    await expect(page.locator('.calendar-cell')).toHaveCount(42);
    await expect(page.locator('h1')).toHaveText(month!);
  });

  test('past days are dimmed and today is not', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    // The date fades on every past day; so do its items, except overdue work.
    const pastCell = page.locator('.calendar-cell.is-past').first();
    await expect(pastCell.locator('.calendar-cell-head')).toHaveCSS('opacity', '0.55');
    await expect(page.locator('.calendar-cell.today')).not.toHaveClass(/is-past/);
    await expect(page.locator('.calendar-cell.today .calendar-cell-head')).toHaveCSS('opacity', '1');
  });

  test('overdue work that is not done stays bright; done work fades', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);

    // Past due and unticked: the most urgent thing on the calendar, so it must
    // not be the faintest. One quiet signal: a red left edge.
    const overdue = page.locator('.calendar-cell.is-past .calendar-item.is-overdue').first();
    await expect(overdue).toHaveCSS('opacity', '1');
    await expect(overdue).toHaveCSS('border-left-color', 'rgb(192, 57, 47)'); // #C0392F
    await expect(overdue).toHaveAttribute('title', /^Overdue · /);

    // Tick it off and it stops being news: it fades like the rest of the past.
    const title = (await overdue.locator('.calendar-item-label').textContent())!;
    await overdue.click();
    await page.locator('.section:has-text("Selected assignment") .done-check input').check();
    const done = page.locator('.calendar-item.is-assignment', { hasText: title });
    await expect(done).toHaveClass(/is-done/);
    await expect(done).not.toHaveClass(/is-overdue/);
    await expect(done).toHaveCSS('opacity', '0.55');
    await expect(done.locator('.calendar-item-label')).toHaveCSS('text-decoration-line', 'line-through');
  });

  test('a teacher never sees anything as overdue', async ({ page }) => {
    // Only students tick work off, so "not done" means nothing for a teacher.
    await page.goto('/calendar');
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.calendar-item.is-assignment').first()).toBeVisible();
    await expect(page.locator('.calendar-item.is-overdue')).toHaveCount(0);
  });

  test('filtering by course narrows what is shown', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    await page.click('.legend-chip:has-text("Biology")');
    await expect(page.locator('.calendar-grid')).toContainText('Cell organelles');
    await expect(page.locator('.calendar-grid')).not.toContainText('Quadratics worksheet');
  });

  test('a student can add and then remove their own event', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    // The four-field form is behind "More options" on the one-line box.
    await page.click('.quick-add button:has-text("More options")');
    await page.fill('.card .field input', 'Robotics club');
    await page.click('button:has-text("Add to calendar")');
    await expect(page.locator('.calendar-grid')).toContainText('Robotics club');

    await page.click('.calendar-item:has-text("Robotics club")');
    await page.click('.section:has-text("Selected event") .btn.danger');
    await expect(page.locator('.calendar-grid')).not.toContainText('Robotics club');
  });

  test('one line is parsed into title, date and course, shown before it is added', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const box = page.locator('.quick-add');
    await box.locator('input[aria-label="Add to your calendar"]').fill('Math §4.3 due tomorrow');

    // The parse is on screen, as controls, and nothing has been added yet.
    await expect(box.locator('input[aria-label="Date"]')).toHaveValue(isoDate(1));
    await expect(box.locator('select[aria-label="Course"]')).toHaveValue('c-alg2'); // Mina's maths class
    await expect(box.locator('.quick-add-title')).toHaveText('“§4.3”');
    await expect(page.locator('.calendar-grid')).not.toContainText('§4.3 · Algebra II');

    await page.keyboard.press('Enter');
    await expect(page.locator('.calendar-item.is-event', { hasText: '§4.3 · Algebra II' })).toBeVisible();
    await expect(box.locator('input[aria-label="Add to your calendar"]')).toHaveValue('');
  });

  test('one line without a date says it fell back to today, and can be corrected', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const box = page.locator('.quick-add');
    await box.locator('input[aria-label="Add to your calendar"]').fill('Chemistry flashcards');
    await expect(box.locator('input[aria-label="Date"]')).toHaveValue(isoDate(0));
    await expect(box).toContainText('no date found, so today');
    // Not one of Mina's classes, so no course is guessed.
    await expect(box.locator('select[aria-label="Course"]')).toHaveValue('');

    // Correcting the date clears the warning; picking a course is kept.
    await box.locator('input[aria-label="Date"]').fill(isoDate(2));
    await expect(box).not.toContainText('no date found');
    await box.locator('select[aria-label="Course"]').selectOption('c-bio');
    await box.locator('button:has-text("Add")').first().click();
    await expect(page.locator('.calendar-item.is-event', { hasText: 'Chemistry flashcards · Biology' })).toBeVisible();
  });

  test('"More options" opens the full form with what was typed', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    await page.fill('.quick-add input[aria-label="Add to your calendar"]', 'Bio lab report tomorrow');
    await page.click('.quick-add button:has-text("More options")');
    await expect(page.locator('input[aria-label="What is it?"]')).toHaveValue('lab report · Biology');
    await expect(page.locator('.card input[aria-label="Date"]')).toHaveValue(isoDate(1));
  });

  test('the box posts to the class only when asked, and it lands on the poster\'s calendar only', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const box = page.locator('.quick-add');
    await box.locator('input[aria-label="Add to your calendar"]').fill('Math worksheet 4.5 due tomorrow');

    // Just me is the default; My class is there because a course matched.
    const justMe = box.getByRole('button', { name: 'Just me' });
    const myClass = box.getByRole('button', { name: 'My class' });
    await expect(justMe).toHaveAttribute('aria-pressed', 'true');
    await expect(box.locator('.quick-add-honest')).toHaveCount(0);
    await expect(myClass).toBeEnabled();
    await myClass.click();
    await expect(box).toContainText('It goes on your calendar and into the Algebra II Market');
    // Where a class post is made, it says what it is (and only there).
    await expect(box.locator('.quick-add-honest')).toHaveText('Class posts share due dates, not answers.');
    await box.getByRole('button', { name: 'Post', exact: true }).click();

    // A real assignment: a pastel bar, not a grey event, and no course suffix.
    const mine = page.locator('.calendar-item.is-assignment', { hasText: 'worksheet 4.5' });
    await expect(mine).toBeVisible();
    await expect(page.locator('.calendar-item.is-event', { hasText: 'worksheet 4.5' })).toHaveCount(0);
    await mine.click();
    await expect(page.locator('.section:has-text("Selected assignment") .class-post-by'))
      .toHaveText(/Posted for the class by you · 1 classmate has this/);

    // Leo is in Algebra II, but it goes to his Market, not onto his calendar.
    await signInAs(page, USERS.leo);
    await expect(mine).toHaveCount(0);
    // His teacher sees it with the class's work, as always.
    await signInAs(page, USERS.anderson);
    await expect(mine).toBeVisible();
  });

  test('a student\'s calendar shows only what they picked, and teachers\' are unchanged', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    await expect(page.locator('.calendar-item', { hasText: 'Quadratics worksheet' })).toBeVisible();
    // Posted to her classes, but not picked: in the Market, not here.
    await expect(page.locator('.calendar-item', { hasText: 'Bring graph paper' })).toHaveCount(0);
    await expect(page.locator('.calendar-item', { hasText: 'Cultural presentation' })).toHaveCount(0);

    // Leo picked his own post; the card counts him and Zoe, with no checkbox.
    await signInAs(page, USERS.leo);
    await page.click('.calendar-item.is-assignment:has-text("Bring graph paper")');
    const card = page.locator('.section:has-text("Selected assignment")');
    await expect(card.locator('.class-post-by')).toHaveText(/Posted for the class by you · 2 classmates have this/);
    await expect(card.getByRole('checkbox', { name: 'I have this too' })).toHaveCount(0);
    // A teacher's assignment has nothing to corroborate.
    await page.click('.calendar-item.is-assignment:has-text("Unit 4 quiz")');
    await expect(card.locator('.class-post')).toHaveCount(0);

    // Ms. Anderson sees all of Algebra II's work, picked or not.
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.calendar-item', { hasText: 'Bring graph paper' })).toBeVisible();
  });

  test('a moved item sits at the student\'s date and says where it moved from', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    // Mina moved her copy of the lab report a day later than the class date.
    const moved = page.locator('.calendar-item.is-assignment', { hasText: 'Osmosis lab report' });
    await moved.click();
    const posted = new Date(isoDate(6) + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    await expect(page.locator('.section:has-text("Selected assignment") .moved-from')).toHaveText(`Moved from ${posted}`);

    // Nobody else's calendar moves: Leo has it at the class date, with no line.
    await signInAs(page, USERS.leo);
    await moved.click();
    await expect(page.locator('.moved-from')).toHaveCount(0);
  });

  test('a fresh class post counts its poster, and is not on classmates\' calendars', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const box = page.locator('.quick-add');
    await box.locator('input[aria-label="Add to your calendar"]').fill('Math ruler and compass tomorrow');
    await box.getByRole('button', { name: 'My class' }).click();
    await box.getByRole('button', { name: 'Post', exact: true }).click();

    const item = page.locator('.calendar-item.is-assignment', { hasText: 'ruler and compass' });
    // She picked it by posting it, so the calendar just says who posted it.
    await expect(item).toHaveAttribute('title', /from you$/);
    await item.click();
    await expect(page.locator('.class-post-count')).toHaveText('1 classmate has this');

    await signInAs(page, USERS.zoe);
    await expect(item).toHaveCount(0);
  });

  test('only the poster can correct or delete a class post', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const box = page.locator('.quick-add');
    await box.locator('input[aria-label="Add to your calendar"]').fill('Math worksheet 4.6 tomorrow');
    await box.getByRole('button', { name: 'My class' }).click();
    await box.getByRole('button', { name: 'Post', exact: true }).click();
    const card = page.locator('.section:has-text("Selected assignment")');

    // A classmate can't change a teacher's assignment either.
    await signInAs(page, USERS.zoe);
    await page.click('.calendar-item.is-assignment:has-text("Unit 4 quiz")');
    await expect(card.locator('button:has-text("Edit")')).toHaveCount(0);
    await expect(card.locator('button:has-text("Delete")')).toHaveCount(0);

    // The poster corrects the title and date: a correction to the class's row.
    await signInAs(page, USERS.mina);
    await page.click('.calendar-item.is-assignment:has-text("worksheet 4.6")');
    await card.locator('button:has-text("Edit")').click();
    await card.locator('input[aria-label="Title"]').fill('Worksheet 4.6, odd problems only');
    await card.locator('input[aria-label="Due"]').fill(isoDate(2));
    await card.locator('button:has-text("Save")').click();
    await expect(card).toContainText('Worksheet 4.6, odd problems only');
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.calendar-item.is-assignment', { hasText: 'odd problems only' })).toBeVisible();
    await expect(page.locator('.calendar-item', { hasText: 'Math worksheet 4.6' })).toHaveCount(0);

    // Deleting asks once, then removes it for the class.
    await signInAs(page, USERS.mina);
    await page.click('.calendar-item.is-assignment:has-text("odd problems only")');
    await card.locator('button:has-text("Delete")').click();
    await expect(card.locator('.class-post-delete')).toContainText('Delete it for everyone in Algebra II?');
    await card.locator('button:has-text("Delete for the class")').click();
    await expect(page.locator('.calendar-item', { hasText: 'odd problems only' })).toHaveCount(0);
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.calendar-item', { hasText: 'odd problems only' })).toHaveCount(0);
  });

  test('My class is unavailable without one of your courses, and says why', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const box = page.locator('.quick-add');
    await box.locator('input[aria-label="Add to your calendar"]').fill('Chemistry flashcards Friday');
    await expect(box.getByRole('button', { name: 'My class' })).toBeDisabled();
    await expect(box.locator('.quick-add-why')).toHaveText('My class needs one of your courses: name it, or pick it above.');
    // Picking a course makes it available.
    await box.locator('select[aria-label="Course"]').selectOption('c-bio');
    await expect(box.getByRole('button', { name: 'My class' })).toBeEnabled();
  });

  test('teachers get no Just me / My class choice', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.anderson);
    await page.locator('.quick-add input[aria-label="Add to your calendar"]').fill('Grade quizzes Friday');
    await expect(page.locator('.quick-add-preview')).toBeVisible();
    await expect(page.locator('.quick-add-audience')).toHaveCount(0);
  });

  test('a repeat writes one dated item per week, says how many first, and deletes one at a time', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    await page.click('.quick-add button:has-text("More options")');
    await page.fill('input[aria-label="What is it?"]', 'Piano lesson');
    await expect(page.locator('.card input[aria-label="Date"]')).toHaveValue(isoDate(0));

    await page.selectOption('select[aria-label="Repeat"]', 'fortnightly');
    await page.fill('input[aria-label="Until"]', isoDate(27));
    await expect(page.locator('.repeat-summary')).toContainText('Creates 2 items');
    await page.selectOption('select[aria-label="Repeat"]', 'weekly');
    await expect(page.locator('.repeat-summary')).toContainText('Creates 4 items');
    await page.click('button:has-text("Add 4 to calendar")');

    // One real item in each of the next four weeks, and none after.
    await page.click('.calendar-view button:has-text("Week")');
    const lesson = page.locator('.calendar-item', { hasText: 'Piano lesson' });
    for (let week = 0; week < 4; week++) {
      await expect(lesson).toHaveCount(1);
      await page.click('button[aria-label="Next week"]');
    }
    await expect(lesson).toHaveCount(0);

    // Deleting this week's leaves next week's.
    await page.click('.calendar-nav button:has-text("Today")');
    await lesson.click();
    await page.click('.section:has-text("Selected event") .btn.danger');
    await expect(lesson).toHaveCount(0);
    await page.click('button[aria-label="Next week"]');
    await expect(lesson).toHaveCount(1);
  });

  test('the night-before reminder is off by default and asks only when switched on', async ({ page }) => {
    // A stand-in for the browser's Notification, recording what was asked and shown.
    await page.addInitScript(() => {
      const w = window as unknown as { __asked: number; __shown: string[] };
      w.__asked = 0;
      w.__shown = [];
      class FakeNotification {
        static permission = 'default';
        static async requestPermission() {
          w.__asked++;
          FakeNotification.permission = 'granted';
          return 'granted';
        }
        constructor(title: string, opts?: { body?: string }) {
          w.__shown.push(`${title}: ${opts?.body ?? ''}`);
        }
      }
      (window as unknown as { Notification: unknown }).Notification = FakeNotification;
    });
    // The evening, so tomorrow's work is due "the night before".
    const evening = new Date();
    evening.setHours(19, 0, 0, 0);
    await page.clock.setFixedTime(evening);

    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const toggle = page.getByRole('switch', { name: 'Remind me the night before' });
    await expect(toggle).not.toBeChecked();
    await expect(page.locator('.night-before')).toContainText('Not an email or a phone push');
    expect(await page.evaluate(() => (window as unknown as { __asked: number }).__asked)).toBe(0);

    await toggle.click();
    await expect(toggle).toBeChecked();
    expect(await page.evaluate(() => (window as unknown as { __asked: number }).__asked)).toBe(1);
    // Mina's only work due tomorrow is ticked off, so there's nothing to say.
    const shown = () => page.evaluate(() => (window as unknown as { __shown: string[] }).__shown);
    expect(await shown()).toEqual([]);

    // Untick it and it becomes news.
    await page.click('.calendar-item:has-text("Cell organelles reading")');
    await page.locator('.section:has-text("Selected assignment") .done-check input').uncheck();
    await expect.poll(shown).toEqual(['Due tomorrow: Cell organelles reading']);
  });

  test('if notifications are refused, the reminder switch goes back off and says so', async ({ page }) => {
    await page.addInitScript(() => {
      class Refused {
        static permission = 'default';
        static async requestPermission() {
          Refused.permission = 'denied';
          return 'denied';
        }
      }
      (window as unknown as { Notification: unknown }).Notification = Refused;
    });
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const toggle = page.getByRole('switch', { name: 'Remind me the night before' });
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await expect(page.locator('.night-before-problem')).toContainText('blocked');
  });

  test('a counseling meeting shows who scheduled it and cannot be deleted by the student', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    await page.click('.calendar-item:has-text("Counselor check-in")');

    const card = page.locator('.section:has-text("Selected event")');
    await expect(card).toContainText('Scheduled by');
    await expect(card).toContainText('Rivera');
    // Role suffixes are for the account picker only, never for displayed names.
    await expect(card.locator('p:has-text("Scheduled by")')).not.toContainText('(Counselor)');
    await expect(card.locator('.btn.danger')).toHaveCount(0);
  });
});

test.describe('assignments', () => {
  test('past-due work is listed and styled as overdue', async ({ page }) => {
    await page.goto('/courses/c-alg2/assignments');
    await signInAs(page, USERS.mina);
    await expect(page.locator('.content')).toContainText('Factoring warm-up');

    // Overdue styling needs work that is past due AND not ticked off — Mina has
    // already checked the old Algebra work, and a ticked item stops nagging on
    // purpose, so use the English reading log she hasn't touched.
    await page.goto('/courses/c-eng/assignments');
    await expect(page.locator('.content')).toContainText('Reading log');
    await expect(page.locator('.due.overdue').first()).toBeVisible();
  });

  test('editing one assignment then another does not carry the first values over', async ({ page }) => {
    await page.goto('/courses/manage');
    await signInAs(page, USERS.anderson);

    const edits = page.locator('button:has-text("Edit")');
    await edits.first().click();
    const first = await page.locator('.card.subtle input').first().inputValue();
    await edits.nth(1).click();
    const second = await page.locator('.card.subtle input').first().inputValue();

    // Without a key on the form, React reuses the instance and keeps the stale
    // state — which previously saved assignment A's values onto assignment B.
    expect(second).not.toBe(first);
  });

  test('teachers see the due-date pitch on their classes page', async ({ page }) => {
    await page.goto('/courses/manage');
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.callout')).toContainText('Post a due date for every assignment');
  });
});

test.describe('practice quizzes', () => {
  switchedOff();

  test('a blank middle choice does not shift the correct answer', async ({ page }) => {
    await page.goto('/courses/c-alg2/quizzes');
    await signInAs(page, USERS.mina);

    await page.click('button:has-text("Make a quiz")');
    await page.fill('.card .field input', 'Index shift check');
    await page.click('button:has-text("Create & add questions")');

    await page.fill('.card.subtle > .field input', 'Capital of France?');
    const choices = page.locator('.builder-choice input:not([type=radio])');
    await choices.nth(0).fill('Paris');
    await choices.nth(1).fill(''); // deliberately blank
    await choices.nth(2).fill('Rome');
    await choices.nth(3).fill('Madrid');
    await page.locator('.builder-choice input[type=radio]').nth(2).click(); // Rome
    await page.click('button:has-text("Add card")');

    // Compacting drops the blank choice, so the stored index must be re-mapped.
    // The .meta line names the correct answer; it must be Rome, not the blank.
    const stored = page.locator('.quiz-question-row .meta');
    await expect(stored).toContainText('Rome');
    await expect(stored).not.toContainText('Paris');
  });

  test('practicing gives instant feedback and a retry', async ({ page }) => {
    await page.goto('/courses/c-alg2/quizzes');
    await signInAs(page, USERS.mina);
    await page.click('.quiz-card a:has-text("Practice")');

    for (const group of await page.locator('.quiz-choices').all()) {
      await group.locator('.quiz-choice input').first().click();
    }
    await page.click('button:has-text("Check answers")');

    await expect(page.locator('.practice-scoreboard')).toContainText('/');
    await expect(page.locator('.quiz-choice.correct').first()).toBeVisible();
    await expect(page.locator('button:has-text("Try again")')).toBeVisible();
  });
});

test.describe('discussions', () => {
  switchedOff();

  test('keyword search and date sort filter the list', async ({ page }) => {
    await page.goto('/discussions');
    await signInAs(page, USERS.mina);

    await page.fill('.search-input', 'osmosis');
    await expect(page.locator('.plain-list')).toContainText('Osmosis in real life');
    await expect(page.locator('.plain-list')).not.toContainText('Study group');

    await page.fill('.search-input', 'zzzznotathing');
    await expect(page.locator('.empty')).toContainText('No discussions match');

    await page.click('.search-clear');
    await page.selectOption('.disc-toolbar select >> nth=1', 'old');
    await expect(page.locator('.disc-title').first()).toBeVisible();
  });

  test('a reply posts to the thread', async ({ page }) => {
    await page.goto('/discussions');
    await signInAs(page, USERS.mina);
    await page.click('.disc-row-main >> nth=0');
    await page.fill('textarea', 'Thanks for posting this!');
    await page.click('button:has-text("Post reply")');
    await expect(page.locator('.content')).toContainText('Thanks for posting this!');
  });

  test('someone not in the course can read but not post', async ({ page }) => {
    // Jay takes AP courses, not Algebra II.
    await page.goto('/courses/c-alg2/discussions');
    await signInAs(page, USERS.jay);
    await expect(page.locator('.content')).not.toContainText('+ Discussion');
    await expect(page.locator('.course-header')).toContainText("aren't enrolled");
  });
});

test.describe('counselor', () => {
  switchedOff();

  test('scheduling puts the meeting on that student\'s calendar', async ({ page }) => {
    await page.goto('/counselor');
    await signInAs(page, USERS.rivera);

    // Scoped to this card — the availability panel above it has a form too.
    const form = page.locator('.card', { hasText: 'Schedule a meeting' });
    await form.locator('select').selectOption(USERS.zoe);
    const text = form.locator('input:not([type=date])');
    await text.nth(0).fill('College essay review');
    await text.nth(1).fill('2:00pm');
    await form.locator('input[type=date]').fill(new Intl.DateTimeFormat('en-CA').format(new Date()));
    await page.click('button:has-text("Add to student calendar")');
    await expect(form).toContainText("Added to Zoe's calendar");

    await signInAs(page, USERS.zoe);
    await navTo(page, 'Calendar');
    await expect(page.locator('.calendar-grid')).toContainText('College essay review');
  });

  test('counselors get a reduced navigation', async ({ page }) => {
    await page.goto('/counselor');
    await signInAs(page, USERS.rivera);
    const labels = await page.locator('.rail-item .rail-label').allTextContents();
    expect(labels).toContain('Counselor');
    expect(labels).not.toContain('Courses');
  });
});

test.describe('resilience', () => {
  test('a saved account that no longer exists falls back instead of locking the app', async ({ browser }) => {
    const ctx = await browser.newContext();
    // Seed before any app code runs, as if the database had been reseeded.
    await ctx.addInitScript(() => localStorage.setItem('hwhub.currentUserId', 'ghost-id'));
    const page = await ctx.newPage();

    await page.goto('/dashboard');
    await expect(page.locator('.content')).not.toContainText('Select a user to begin');
    expect(await page.evaluate(() => localStorage.getItem('hwhub.currentUserId'))).not.toBe('ghost-id');
    await ctx.close();
  });

  test('a render crash shows a recoverable message, not a blank page', async ({ page }) => {
    // Open the class list once so its lazy chunk is already loaded, then go
    // back to the calendar. Both are in the nav with or without FEATURES.full
    // (the class list is labelled Courses or Classes), so it goes by address.
    await page.goto('/courses');
    await page.locator('.data-table, .empty').first().waitFor();
    await page.click('.rail-item:has-text("Calendar")');
    await page.locator('.calendar-grid').waitFor();

    // Break a method every list render depends on, then force a re-render. The
    // target route is already loaded, so the crash happens during render
    // rather than while a lazy chunk is still loading.
    await page.evaluate(() => {
      const proto = Array.prototype as unknown as { map: unknown };
      proto.map = () => { throw new Error('simulated render crash'); };
    });
    await page.click('.rail-item[href="/courses"]').catch(() => {});

    await expect(page.locator('body')).toContainText('Something went wrong');
    await expect(page.locator('button:has-text("Reload")')).toBeVisible();
  });
});

test.describe('personal done checklist', () => {
  switchedOff();

  test('ticking an assignment marks it done and removes it from Coming up', async ({ page }) => {
    await page.goto('/homework');
    await signInAs(page, USERS.mina);

    const row = page.locator('.assignment', { hasText: 'Quadratics worksheet' }).first();
    await expect(row).not.toHaveClass(/is-done/);
    await row.locator('.done-check input').check();
    await expect(row).toHaveClass(/is-done/);

    // The dashboard's "Coming up" list is a to-do list, so it drops ticked work.
    await navTo(page, 'Dashboard');
    await expect(page.locator('.todo-panel')).not.toContainText('Quadratics worksheet');
  });

  test('the tick can be undone', async ({ page }) => {
    await page.goto('/homework');
    await signInAs(page, USERS.mina);

    // Pin the timeframe so the row is present whatever weekday the suite runs.
    await page.click('.toggle:has-text("All upcoming")');
    const row = page.locator('.assignment', { hasText: 'Essay draft' }).first();
    await row.locator('.done-check input').check();
    await expect(row).toHaveClass(/is-done/);
    await row.locator('.done-check input').uncheck();
    await expect(row).not.toHaveClass(/is-done/);
  });

  test('"Hide done" filters the list and the count tracks progress', async ({ page }) => {
    await page.goto('/homework');
    await signInAs(page, USERS.mina);
    await page.click('.toggle:has-text("All upcoming")');

    // The demo seeds some work as already done, so derive the baseline.
    const before = await page.locator('.assignment').count();
    const alreadyDone = await page.locator('.assignment.is-done').count();

    await page.locator('.assignment:not(.is-done) .done-check input').first().check();
    await expect(page.locator('.progress-row')).toContainText(
      String(alreadyDone + 1) + ' of ' + String(before),
    );

    await page.locator('.progress-row input[type=checkbox]').check();
    await expect(page.locator('.assignment')).toHaveCount(before - alreadyDone - 1);
  });

  test('teachers do not see student checkboxes', async ({ page }) => {
    await page.goto('/courses/c-alg2/assignments');
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.done-check')).toHaveCount(0);
  });
});

test.describe('due-soon reminders', () => {
  switchedOff();

  test('the dashboard leads with what is about to be late', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);

    const panel = page.locator('.due-soon');
    await expect(panel).toBeVisible();
    // Seeded work due today and tomorrow should be listed.
    await expect(panel).toContainText('Quadratics worksheet');
    await expect(panel.locator('.due')).toContainText([/Due today|Overdue/]);
  });

  test('ticking work off removes it from the warning', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);
    await expect(page.locator('.due-soon')).toContainText('Quadratics worksheet');

    await navTo(page, 'To Do');
    await page
      .locator('.assignment', { hasText: 'Quadratics worksheet' })
      .first()
      .locator('.done-check input')
      .check();

    await navTo(page, 'Dashboard');
    await expect(page.locator('.content')).not.toContainText('Quadratics worksheet');
  });

  test('browser reminders can be switched on', async ({ page, context }) => {
    await context.grantPermissions(['notifications']);
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);

    await page.click('button:has-text("Turn on reminders")');
    await expect(page.locator('button:has-text("Reminders on")')).toBeVisible();
  });

  test('teachers do not get the student reminder panel', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.due-soon')).toHaveCount(0);
  });
});

test.describe('calendar export', () => {
  test('downloads a valid .ics containing the student\'s dates', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('button:has-text("Export")'),
    ]);
    expect(download.suggestedFilename()).toBe('homework-hub.ics');

    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const ics = Buffer.concat(chunks).toString('utf8');

    // Structure calendar apps require.
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
    expect(ics).toContain('VERSION:2.0');
    expect(ics.includes('\r\n')).toBe(true);

    // Every event opened must be closed.
    const opens = (ics.match(/BEGIN:VEVENT/g) ?? []).length;
    const closes = (ics.match(/END:VEVENT/g) ?? []).length;
    expect(opens).toBe(closes);
    expect(opens).toBeGreaterThan(0);

    // Content: course work and a personal event, with all-day dates.
    expect(ics).toContain('Quadratics worksheet');
    expect(ics).toContain('Dentist appointment');
    expect(ics).toMatch(/DTSTART;VALUE=DATE:\d{8}/);

    // No line may exceed the 75-octet limit once folded.
    const tooLong = ics.split('\r\n').filter((l) => l.length > 75);
    expect(tooLong, tooLong.join(' | ')).toEqual([]);
  });
});

test.describe('bulk assignment entry', () => {
  test('a pasted list posts every valid row and flags the bad ones', async ({ page }) => {
    await page.goto('/courses/c-alg2/assignments');
    await signInAs(page, USERS.anderson);
    await page.click('button:has-text("Add several")');

    await page.fill(
      '#bulk-paste',
      [
        'Chapter 7 worksheet, 2026-11-06',
        'Chapter 7 quiz, 2026-11-13',
        'Broken row with no date',
      ].join('\n'),
    );

    // The preview separates what will post from what needs fixing.
    await expect(page.locator('.bulk-preview')).toContainText('2 ready');
    await expect(page.locator('.bulk-preview')).toContainText('1 need fixing');
    await expect(page.locator('.bulk-row.has-error')).toHaveCount(1);

    await page.click('button:has-text("Post 2 assignments")');
    await expect(page.locator('.card')).toContainText('Posted 2 assignments');
    await expect(page.locator('.content')).toContainText('Chapter 7 worksheet');
    await expect(page.locator('.content')).toContainText('Chapter 7 quiz');
    // The malformed line must not have been posted.
    await expect(page.locator('.content')).not.toContainText('Broken row');
  });

  test('a weekly repeat creates one dated assignment per week', async ({ page }) => {
    await page.goto('/courses/c-alg2/assignments');
    await signInAs(page, USERS.anderson);
    await page.click('button:has-text("Add several")');
    await page.click('.toggle:has-text("Repeats weekly")');

    await page.fill('#repeat-title', 'Weekly vocab quiz');
    await page.selectOption('#repeat-day', '5'); // Friday
    await page.fill('#repeat-from', '2026-11-02'); // Monday
    await page.fill('#repeat-until', '2026-11-30');

    // Fridays in that window: Nov 6, 13, 20, 27.
    await expect(page.locator('.bulk-preview')).toContainText('Creates 4 Fridays');
    await page.click('button:has-text("Post 4 dates")');

    await expect(page.locator('.card')).toContainText('Posted 4 assignments');
    await expect(page.locator('.content')).toContainText('Weekly vocab quiz 1');
    await expect(page.locator('.content')).toContainText('Weekly vocab quiz 4');
  });

  test('students never see the bulk tools', async ({ page }) => {
    await page.goto('/courses/c-alg2/assignments');
    await signInAs(page, USERS.mina);
    await expect(page.locator('button:has-text("Add several")')).toHaveCount(0);
  });
});

test.describe('counselor meeting requests', () => {
  switchedOff();

  test('a student asks and the counselor books it onto their calendar', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);

    await page.click('button:has-text("Request a meeting")');
    await page.fill('#req-reason', 'Help choosing junior year classes');
    await page.fill('#req-when', 'Tuesday lunch');
    await page.click('button:has-text("Send request")');
    await expect(page.locator('.chip.request-pending')).toBeVisible();

    // The counselor sees it queued and books a time.
    await signInAs(page, USERS.rivera);
    await navTo(page, 'Counselor');
    const queue = page.locator('.section', { hasText: 'Requests from students' });
    await expect(queue).toContainText('Help choosing junior year classes');
    await queue.locator('li', { hasText: 'Help choosing' }).locator('button:has-text("Respond")').click();

    await page.fill('#resp-time', '12:30pm');
    await page.fill('#resp-loc', 'Room 102');
    await page.click('button:has-text("Book it")');

    // Booking must reach the student's calendar, not just change a status.
    await signInAs(page, USERS.mina);
    await navTo(page, 'Calendar');
    await expect(page.locator('.calendar-grid')).toContainText('Counselor meeting');

    await navTo(page, 'Dashboard');
    await expect(page.locator('.chip.request-accepted')).toBeVisible();
  });

  test('declining tells the student why instead of leaving them waiting', async ({ page }) => {
    await page.goto('/counselor');
    await signInAs(page, USERS.rivera);

    // Zoe's request is seeded as pending.
    const queue = page.locator('.section', { hasText: 'Requests from students' });
    await queue.locator('li', { hasText: 'AP classes' }).locator('button:has-text("Respond")').click();
    await page.fill('#resp-note', 'Out this week — try next Monday');
    await page.click('button:has-text("Decline")');

    await signInAs(page, USERS.zoe);
    await navTo(page, 'Dashboard');
    await expect(page.locator('.chip.request-declined')).toBeVisible();
    await expect(page.locator('.content')).toContainText('try next Monday');
  });

  test('teachers are not offered the counselor request panel', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.anderson);
    await expect(page.locator('button:has-text("Request a meeting")')).toHaveCount(0);
  });
});

test.describe('parent accounts', () => {
  switchedOff();

  test('a guardian sees their student\'s upcoming work and meetings', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.kim);

    // Parents land on their own screen, named for the student they follow.
    await expect(page).toHaveURL(/\/family$/);
    await expect(page.locator('.page-head')).toContainText('Mina');
    await expect(page.locator('.section', { hasText: 'Coming up' })).toContainText(
      'Cell organelles',
    );
    await expect(page.locator('.section', { hasText: 'Counseling meetings' })).toContainText(
      'Counselor check-in',
    );
  });

  test('the view is read-only — no ticking, posting, or discussions', async ({ page }) => {
    await page.goto('/family');
    await signInAs(page, USERS.kim);

    await expect(page.locator('.done-check')).toHaveCount(0);
    await expect(page.locator('button:has-text("Request a meeting")')).toHaveCount(0);

    // The nav offers exactly one destination.
    const labels = await page.locator('.rail-item .rail-label').allTextContents();
    expect(labels).toEqual(['Family']);
  });

  test('work the student ticked off is shown as done but not editable', async ({ page }) => {
    await page.goto('/family');
    await signInAs(page, USERS.kim);
    // Mina has already ticked the cell organelles reading in the seed data.
    const row = page.locator('.list-row', { hasText: 'Cell organelles' });
    await expect(row).toHaveClass(/is-done/);
    await expect(row.locator('input')).toHaveCount(0);
  });
});

test.describe('course files', () => {
  test('a teacher uploads a real file and it can be opened again', async ({ page }) => {
    await page.goto('/courses/c-alg2/files');
    await signInAs(page, USERS.anderson);

    await page.setInputFiles('input[type="file"]', {
      name: 'unit5-review.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 pretend worksheet'.repeat(200)),
    });

    const row = page.locator('tr', { hasText: 'unit5-review.pdf' });
    await expect(row).toBeVisible();
    await expect(row).toContainText('5 KB');
    await expect(row).toContainText('Ms. Anderson');

    // Uploaded files are openable; the seeded metadata-only rows are not.
    await expect(row.locator('button.linklike')).toBeVisible();
    const seeded = page.locator('tr', { hasText: 'unit4-formula-sheet.pdf' });
    await expect(seeded.locator('button.linklike')).toHaveCount(0);
  });

  test('an oversized file is refused with a reason, not a silent failure', async ({ page }) => {
    await page.goto('/courses/c-alg2/files');
    await signInAs(page, USERS.anderson);

    await page.setInputFiles('input[type="file"]', {
      name: 'whole-textbook.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(21 * 1024 * 1024, 1),
    });

    await expect(page.locator('.banner.error')).toContainText('The limit is 20 MB');
    await expect(page.locator('tr', { hasText: 'whole-textbook.pdf' })).toHaveCount(0);
  });

  test('deleting removes the file from the list', async ({ page }) => {
    await page.goto('/courses/c-alg2/files');
    await signInAs(page, USERS.anderson);

    await page.setInputFiles('input[type="file"]', {
      name: 'scratch.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('temporary'),
    });
    const row = page.locator('tr', { hasText: 'scratch.txt' });
    await expect(row).toBeVisible();

    await row.locator('button:has-text("Delete")').click();
    await expect(row).toHaveCount(0);
  });

  test('students can read the file list but not upload to it', async ({ page }) => {
    await page.goto('/courses/c-alg2/files');
    await signInAs(page, USERS.mina);

    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await expect(page.locator('button:has-text("Delete")')).toHaveCount(0);
    await expect(page.locator('tr', { hasText: 'unit4-formula-sheet.pdf' })).toBeVisible();
  });
});

test.describe('class question bank', () => {
  switchedOff();

  test('practices every card the class made, shuffled and de-duplicated', async ({ page }) => {
    await page.goto('/courses/c-alg2/quizzes');
    await signInAs(page, USERS.mina);

    // Two quizzes, 8 cards written, but one is a duplicate of another.
    const bank = page.locator('.bank-card');
    await expect(bank).toContainText('7 cards');
    await bank.locator('a:has-text("Practice the bank")').click();

    await expect(page.locator('h2')).toContainText('question bank');
    await expect(page.locator('h2 + p.sub')).toContainText('shuffled from 2 quizzes');
    await expect(page.locator('.card .quiz-choices')).toHaveCount(7);

    // Cards say which quiz they came from, so a student can go find that quiz.
    await expect(page.locator('.content')).toContainText('Quadratics self-check');
    await expect(page.locator('.content')).toContainText('Factoring speed round');
  });

  test('a bank round still scores answers', async ({ page }) => {
    await page.goto('/courses/c-alg2/quizzes/bank/practice');
    await signInAs(page, USERS.mina);

    // Answer every card with its first choice, right or wrong.
    const cards = page.locator('.card:has(.quiz-choices)');
    const count = await cards.count();
    for (let i = 0; i < count; i++) {
      await cards.nth(i).locator('.quiz-choice input').first().check();
    }
    await page.click('button:has-text("Check answers")');
    await expect(page.locator('.practice-scoreboard')).toContainText(`/ ${count}`);
    await expect(page.locator('button:has-text("Reshuffle")')).toBeVisible();
  });

  test('a new quiz can pull in cards other students already wrote', async ({ page }) => {
    // Jay isn't in Algebra II, so use a student who is.
    await page.goto('/courses/c-alg2/quizzes');
    await signInAs(page, USERS.mina);

    await page.click('button:has-text("Make a quiz")');
    await page.fill('input[aria-label="Quiz title"]', 'Unit 4 cram');
    await page.click('button:has-text("Create & add questions")');

    const picker = page.locator('.card', { hasText: 'From the class bank' });
    await picker.locator('button:has-text("Browse")').click();
    await picker.locator('li', { hasText: 'Factor: x² − 9' }).locator('button:has-text("Add")').click();

    // The copy lands in the new quiz, and the bank stops offering it.
    await expect(page.locator('.quiz-question-row', { hasText: 'Factor: x² − 9' })).toHaveCount(1);
    await page.click('button:has-text("Done")');
    await expect(
      page.locator('.quiz-card', { hasText: 'Unit 4 cram' }),
    ).toContainText('1 card');
  });

  test('the bank is per class, not the whole school', async ({ page }) => {
    await page.goto('/courses/c-bio/quizzes');
    await signInAs(page, USERS.mina);

    await expect(page.locator('.bank-card')).toContainText('3 cards');
    await page.click('a:has-text("Practice the bank")');
    await expect(page.locator('.content')).not.toContainText('discriminant');
  });
});

test.describe('counselor availability', () => {
  switchedOff();

  test('a student books a posted time and it lands on their calendar', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);

    await page.click('button:has-text("Request a meeting")');
    await page.fill('#req-reason', 'Course selection questions');
    // Picking a posted time books it outright — no second approval step.
    await page.selectOption('#req-slot', { index: 1 });
    await page.click('button:has-text("Book this time")');
    await expect(page.locator('.chip.request-accepted')).toBeVisible();

    await navTo(page, 'Calendar');
    await expect(page.locator('.calendar-grid')).toContainText('Counselor meeting');
  });

  test('a booked time stops being offered to the next student', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);

    await page.click('button:has-text("Request a meeting")');
    const before = await page.locator('#req-slot option').count();
    await page.fill('#req-reason', 'Taking the first open time');
    await page.selectOption('#req-slot', { index: 1 });
    await page.click('button:has-text("Book this time")');

    await signInAs(page, USERS.zoe);
    await page.click('button:has-text("Request a meeting")');
    await expect(page.locator('#req-slot option')).toHaveCount(before - 1);
  });

  test('with no time picked it is still just a request the counselor answers', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);

    await page.click('button:has-text("Request a meeting")');
    await page.fill('#req-reason', 'Something private, whenever works');
    await page.fill('#req-when', 'Any afternoon');
    await page.click('button:has-text("Send request")');
    await expect(page.locator('.chip.request-pending')).toBeVisible();
  });

  test('a counselor posts a weekly time and sees who booked one', async ({ page }) => {
    await page.goto('/counselor');
    await signInAs(page, USERS.rivera);

    const panel = page.locator('.section', { hasText: 'My open times' });
    await expect(panel).toContainText('Booked by Leo');

    const openBefore = await panel.locator('button:has-text("Remove")').count();
    await page.fill('#slot-time', 'Period 2 (9:05)');
    await page.click('button:has-text("Post this time")');
    await expect(panel.locator('button:has-text("Remove")')).toHaveCount(openBefore + 1);

    // The same time twice would let two students each claim it.
    await page.fill('#slot-time', 'Period 2 (9:05)');
    await page.click('button:has-text("Post this time")');
    await expect(panel).toContainText('already on your list');
  });

  test('students never see the availability editor', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);
    await expect(page.locator('#slot-time')).toHaveCount(0);
  });
});

test.describe('weekly digest', () => {
  switchedOff();

  test('previews the week ahead the way the email will read it', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);

    await page.locator('.section', { hasText: 'Weekly email' }).locator('button:has-text("Preview")').click();
    const preview = page.locator('.digest-preview');

    await expect(preview).toContainText('due this week');
    await expect(preview).toContainText('Hi Mina');
    // Addressed by first name — "(Student)" is an account label, not a name.
    await expect(preview).not.toContainText('(Student)');

    // Her classes only: English 10 is hers, AP Calculus is Jay's.
    await expect(preview).toContainText('Essay draft');
    await expect(preview).not.toContainText('Limits practice set');

    // The biology reading is due this week but she already ticked it off.
    await expect(preview).not.toContainText('Cell organelles reading');
  });

  test('work already ticked off is left out of the email', async ({ page }) => {
    await page.goto('/homework');
    await signInAs(page, USERS.mina);

    // Week and month are calendar ranges, so widen fully to reach later work.
    await page.click('.toggle:has-text("All upcoming")');
    const row = page.locator('.assignment', { hasText: 'Preterite' }).first();
    await row.locator('.done-check input').check();

    await navTo(page, 'Dashboard');
    await page.locator('.section', { hasText: 'Weekly email' }).locator('button:has-text("Preview")').click();
    // Mailing someone about work they've finished is how the email gets ignored.
    await expect(page.locator('.digest-preview')).not.toContainText('Preterite');
  });

  test('a student can turn the email off and back on', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.mina);

    const panel = page.locator('.section', { hasText: 'Weekly email' });
    await expect(panel).toContainText('Every Sunday evening');
    await panel.locator('button:has-text("Turn it off")').click();
    await expect(panel).toContainText("not getting the Sunday email");

    await panel.locator('button:has-text("Turn it back on")').click();
    await expect(panel).toContainText('Every Sunday evening');
  });

  test('teachers are not offered a student digest', async ({ page }) => {
    await page.goto('/dashboard');
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.section', { hasText: 'Weekly email' })).toHaveCount(0);
  });
});

/**
 * The subject colour used to be written straight into a `style` attribute at
 * every call site. It now travels as a `--accent` custom property and the rule
 * that uses it lives in the stylesheet — a refactor a typecheck can't catch,
 * since a stripe that silently stops being drawn is still valid TypeScript.
 */
test.describe('subject colour', () => {
  // Both rules carry a fallback, which is right for the stylesheet and useless
  // for a test: with --accent missing the stripe is still 4px, just grey. So
  // these assert the subject's own hue arrives, not merely that something did.
  const MATHS = 'rgb(58, 98, 168)'; // #3a62a8, the Math swatch

  test('assignment cards still carry their subject stripe', async ({ page }) => {
    await page.goto('/homework');
    await signInAs(page, USERS.mina);

    const card = page.locator('.assignment', { hasText: 'Quadratics worksheet' }).first();
    await expect(card).toHaveClass(/accent-left/);
    await expect(card).toHaveCSS('border-left-width', '4px');
    // Algebra II is a Math course, so the stripe is the Math swatch and nothing
    // else — this is the whole chain: value set, property resolved, rule fired.
    await expect(card).toHaveCSS('border-left-color', MATHS);
  });

  test('calendar pills are a filled pastel, with no border or dot', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);

    const pill = page
      .locator('.calendar-item.is-assignment', { hasText: 'Quadratics worksheet' })
      .first();
    // The calendar has its own pastel pair (lib/subjectPastel), mapped to the
    // same hue: Math is still blue, just as a fill with deeper blue text.
    await expect(pill).toHaveCSS('background-color', 'rgb(230, 241, 253)'); // #E6F1FD
    await expect(pill).toHaveCSS('color', 'rgb(42, 107, 184)'); // #2A6BB8
    await expect(pill).toHaveCSS('border-top-width', '0px');
    await expect(pill.locator('.calendar-item-dot')).toHaveCount(0);
  });
});

test.describe('empty states', () => {
  test('a tab with nothing in it says what belongs there', async ({ page }) => {
    switchedOff();
    // Spanish III has no quizzes, which is the ordinary "nobody has made one
    // yet" case rather than an error.
    await page.goto('/courses/c-span/quizzes');
    await signInAs(page, USERS.mina);

    const empty = page.locator('.empty.is-composed');
    await expect(empty).toBeVisible();
    await expect(empty.locator('.empty-title')).toHaveText('No practice quizzes yet');
    // The mark is decoration; it must not be read out as content.
    await expect(empty.locator('.empty-mark')).toHaveAttribute('aria-hidden', 'true');
    // And the way out is right there, not somewhere else on the page.
    await expect(page.locator('button:has-text("Make a quiz")')).toBeVisible();
  });

  test('a genuine error stays a plain line, not a decorated panel', async ({ page }) => {
    await page.goto('/courses/c-nope');
    await signInAs(page, USERS.mina);
    // Dressing "not found" up the same way would make a broken link look like
    // a normal, expected state.
    await expect(page.locator('.empty')).toContainText('Course not found');
    await expect(page.locator('.empty.is-composed')).toHaveCount(0);
  });
});

test.describe('broken links', () => {
  test('an address that is nothing says so instead of redirecting', async ({ page }) => {
    await page.goto('/nowhere-at-all');
    await signInAs(page, USERS.mina);

    await expect(page.locator('.notfound')).toBeVisible();
    // The address is echoed back, so you can see what was actually opened.
    await expect(page.locator('.notfound-path')).toHaveText('/nowhere-at-all');
    await expect(page.locator('.notfound .btn')).toBeVisible();
  });

  test('a real page belonging to another role redirects without comment', async ({ page }) => {
    switchedOff();
    await page.goto('/dashboard');
    await signInAs(page, USERS.kim);

    // A guardian switching accounts on /dashboard didn't mistype anything —
    // the app changed under them, so accusing them of a broken link is wrong.
    await expect(page).toHaveURL(/\/family$/);
    await expect(page.locator('.notfound')).toHaveCount(0);
  });
});

/**
 * Phase 5: drag moves your own copy, never the class's. Desktop drags; phones
 * get a date control on the card, because touch-dragging inside a scrolling
 * grid doesn't work reliably.
 */
test.describe('moving your own date', () => {
  const fullDay = (iso: string) =>
    new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  // A day in the same week as today, so it is on screen in either view.
  const neighbour = () => isoDate(new Date().getDay() === 6 ? -1 : 1);

  test('on a desktop, dragging a picked assignment moves only your copy, and the card takes it back', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const target = neighbour();
    const pill = page.locator(`.calendar-cell[data-date="${isoDate(0)}"] .calendar-item.is-assignment`, { hasText: 'Quadratics worksheet' });
    await pill.dragTo(page.locator(`.calendar-cell[data-date="${target}"]`));

    const moved = page.locator(`.calendar-cell[data-date="${target}"] .calendar-item`, { hasText: 'Quadratics worksheet' });
    await expect(moved).toBeVisible();
    await expect(pill).toHaveCount(0);
    await moved.click();
    const card = page.locator('.section:has-text("Selected assignment")');
    await expect(card.locator('.moved-from')).toHaveText(`Moved from ${fullDay(isoDate(0))}`);

    // Nobody else's moves: not Leo's copy, not the teacher's class view.
    await signInAs(page, USERS.leo);
    await expect(page.locator(`.calendar-cell[data-date="${isoDate(0)}"] .calendar-item`, { hasText: 'Quadratics worksheet' })).toBeVisible();
    await signInAs(page, USERS.anderson);
    await expect(page.locator(`.calendar-cell[data-date="${isoDate(0)}"] .calendar-item`, { hasText: 'Quadratics worksheet' })).toBeVisible();

    // One tap puts Mina's back on the posted date, and the line goes.
    await signInAs(page, USERS.mina);
    await moved.click();
    await card.getByRole('button', { name: `Back to ${fullDay(isoDate(0))}` }).click();
    await expect(pill).toBeVisible();
    await expect(page.locator('.moved-from')).toHaveCount(0);
  });

  test('your own events drag too; a meeting someone else booked, and a teacher\'s class work, do not', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    const target = isoDate(new Date().getDay() === 0 ? 1 : -1);
    const slip = page.locator('.calendar-item.is-event', { hasText: 'Turn in permission slip' });
    await slip.dragTo(page.locator(`.calendar-cell[data-date="${target}"]`));
    await expect(page.locator(`.calendar-cell[data-date="${target}"] .calendar-item`, { hasText: 'Turn in permission slip' })).toBeVisible();

    // Ms. Rivera booked the check-in; it is hers to move.
    await expect(page.locator('.calendar-item.is-event', { hasText: 'Counselor check-in' })).toHaveAttribute('draggable', 'false');

    // A teacher's assignments are the class's, so nothing of theirs drags.
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.calendar-item.is-assignment').first()).toBeVisible();
    await expect(page.locator('.calendar-item.is-assignment[draggable="true"]')).toHaveCount(0);
  });

  test('on a phone nothing drags; the card has a date control instead', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    await expect(page.locator('[draggable="true"]')).toHaveCount(0);

    // Two taps: the row, then the card's date.
    await page.click('.calendar-day .calendar-item.is-assignment:has-text("Quadratics worksheet")');
    const card = page.locator('.section:has-text("Selected assignment")');
    const date = card.getByLabel('Your date');
    await expect(date).toHaveValue(isoDate(0));
    await date.fill(isoDate(2));
    await expect(card.locator('.moved-from')).toHaveText(`Moved from ${fullDay(isoDate(0))}`);
    await expect(page.locator('.calendar-day .calendar-item', { hasText: 'Quadratics worksheet' })).toHaveCount(0);

    await card.getByRole('button', { name: `Back to ${fullDay(isoDate(0))}` }).click();
    await expect(page.locator('.calendar-day .calendar-item', { hasText: 'Quadratics worksheet' })).toBeVisible();
    await expect(card.locator('.moved-from')).toHaveCount(0);
  });
});
