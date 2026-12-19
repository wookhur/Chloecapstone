import { test, expect } from '@playwright/test';
import { USERS, signInAs, switchedOff } from './helpers';

const PAGES = [
  '/dashboard',
  '/courses',
  '/calendar',
  '/discussions',
  '/homework',
  '/courses/c-alg2/assignments',
  '/courses/c-alg2/people',
  '/counselor',
];

/**
 * Students use phones, so nothing may push the page sideways. 700px is included
 * because it falls between the 640px and 900px breakpoints — the gap where a
 * layout is most likely to break unnoticed.
 */
for (const width of [375, 700, 1200]) {
  test(`no horizontal page scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const overflowing: string[] = [];

    for (const path of PAGES) {
      await page.goto(path);
      const { doc, win } = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth,
        win: window.innerWidth,
      }));
      if (doc > win + 1) overflowing.push(`${path} (${doc} > ${win})`);
    }

    expect(overflowing, `pages that scroll sideways: ${overflowing.join(', ')}`).toEqual([]);
  });
}

test.describe('phone layout', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('tap targets are big enough to hit', async ({ page }) => {
    await page.goto('/homework');
    const tooSmall = await page.$$eval('.btn.small, .toggle, .rail-item', (els) =>
      els
        .map((e) => ({ label: e.textContent?.trim().slice(0, 20), height: Math.round(e.getBoundingClientRect().height) }))
        .filter((x) => x.height > 0 && x.height < 40),
    );
    expect(tooSmall, JSON.stringify(tooSmall)).toEqual([]);
  });

  test('the calendar becomes a dot grid with the chosen day listed below', async ({ page }) => {
    await page.goto('/calendar');
    // No pills squeezed into 50px columns: days show dots instead.
    await expect(page.locator('.calendar-grid.is-compact')).toBeVisible();
    await expect(page.locator('.calendar-grid .calendar-item')).toHaveCount(0);

    // Today is chosen to start with; its homework is listed under the grid.
    const todayCell = page.locator('.calendar-cell.today');
    await expect(todayCell).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.calendar-day')).toContainText('Quadratics worksheet');

    // Tapping another day lists that day instead, and every day is a real tap target.
    const dayWithEvents = page.locator('.calendar-cell:has(.calendar-dot)').last();
    expect((await dayWithEvents.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await dayWithEvents.click();
    await expect(dayWithEvents).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.calendar-day .calendar-item').first()).toBeVisible();
    await expect(page.locator('.calendar-day')).not.toContainText('Quadratics worksheet');
  });

  test('the calendar opens with its first week on screen', async ({ page }) => {
    await page.goto('/calendar');
    // The calendar is a lazy chunk: wait for it before measuring.
    await page.locator('.calendar-cell').first().waitFor();
    // Everything above the grid was trimmed for this: a calendar that opens
    // without showing a calendar. The first week must end above the tab bar.
    const firstRowBottom = await page.$eval('.calendar-cell', (e) => e.getBoundingClientRect().bottom);
    const tabBarTop = await page.$eval('.global-rail', (e) => e.getBoundingClientRect().top);
    expect(firstRowBottom).toBeLessThan(tabBarTop);
    // Course chips stay on one row and scroll sideways rather than wrapping,
    // with the row to themselves, running out to the screen's right edge.
    expect(await page.$eval('.cal-legend', (e) => getComputedStyle(e).flexWrap)).toBe('nowrap');
    const chips = await page.$eval('.cal-legend', (e) => ({
      scrolls: e.scrollWidth > e.clientWidth,
      right: Math.round(e.getBoundingClientRect().right),
    }));
    expect(chips.scrolls).toBe(true);
    expect(chips.right).toBe(375);
  });

  test('a day with overdue work shows its date number in red', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    // Overdue and not done: red numeral at weight 500, and not faded with the
    // rest of the past, since a 5px dot can't say "overdue" on its own.
    const overdueDay = page.locator('.calendar-cell.has-overdue:not(.today)').first();
    await expect(overdueDay).toHaveAttribute('aria-label', /overdue work/);
    const date = overdueDay.locator('.calendar-date');
    await expect(date).toHaveCSS('color', 'rgb(192, 57, 47)'); // #C0392F
    await expect(date).toHaveCSS('font-weight', '500');
    await expect(date).toHaveCSS('opacity', '1');
    // An ordinary past day keeps its faded grey numeral.
    const plainPast = page.locator('.calendar-cell.is-past:not(.has-overdue)').first();
    await expect(plainPast.locator('.calendar-date')).not.toHaveCSS('color', 'rgb(192, 57, 47)');
    // Teachers don't tick work off, so nothing is ever overdue for them.
    await signInAs(page, USERS.anderson);
    await expect(page.locator('.calendar-cell.has-overdue')).toHaveCount(0);
  });

  test('no action buttons above the grid; adding goes through the day list', async ({ page }) => {
    await page.goto('/calendar');
    await page.locator('.calendar-cell').first().waitFor();
    // The black "+ Add event" and Export are gone from above the grid...
    await expect(page.locator('.calendar-actions')).toBeHidden();
    // ...Export is an icon on the month row, after the arrows...
    await expect(page.locator('.calendar-nav button[aria-label="Export (.ics)"]')).toBeVisible();
    // ...and the day list's + Add opens the one-line box, which can be closed
    // again; its "More options" leads on to the full form.
    const quick = page.locator('.quick-add');
    await expect(quick).toBeHidden();
    await page.click('.calendar-day button[aria-label^="Add an event"]');
    await expect(quick).toBeVisible();
    await expect(quick.locator('input[aria-label="Add to your calendar"]')).toBeFocused();
    await quick.locator('button:has-text("Cancel")').click();
    await expect(quick).toBeHidden();

    await page.click('.calendar-day button[aria-label^="Add an event"]');
    await quick.locator('button:has-text("More options")').click();
    const form = page.locator('.card:has(button:has-text("Add to calendar"))');
    await expect(form).toBeVisible();
    await form.locator('button:has-text("Cancel")').click();
    await expect(form).toHaveCount(0);
  });

  test('the nav rail becomes a bottom bar and content clears it', async ({ page }) => {
    await page.goto('/dashboard');
    expect(await page.$eval('.global-rail', (e) => getComputedStyle(e).position)).toBe('fixed');
    const padding = await page.$eval('.rail-main', (e) => parseFloat(getComputedStyle(e).paddingBottom));
    expect(padding).toBeGreaterThanOrEqual(60);
  });

  test('the To-Do panel comes before course cards', async ({ page }) => {
    switchedOff();
    await page.goto('/dashboard');
    expect(await page.$eval('.dashboard-layout', (e) => getComputedStyle(e).flexDirection))
      .toBe('column-reverse');
  });
});

test.describe('phone week view', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('is a list of seven days, not seven narrow columns', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    // The month row is full on a phone, so the switch leads the chip row.
    const views = page.locator('.calendar-toolbar .calendar-view');
    await views.locator('button:has-text("Week")').click();

    await expect(page.locator('.calendar-grid')).toHaveCount(0);
    await expect(page.locator('.calendar-week-list .calendar-day')).toHaveCount(7);
    await expect(page.locator('.calendar-day.is-today .calendar-day-today')).toHaveText('Today');
    // Rows are the same full-width rows as the day list under the month grid.
    const row = page.locator('.calendar-week-list .calendar-item.is-row').first();
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    for (const b of await views.locator('button').all()) {
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    await page.reload();
    await expect(page.locator('.calendar-week-list .calendar-day')).toHaveCount(7);
  });
});

test.describe('on a Korean-locale browser', () => {
  test.use({ locale: 'ko-KR', viewport: { width: 390, height: 844 } });

  test('dates are still written in English', async ({ page }) => {
    await page.goto('/calendar');
    await signInAs(page, USERS.mina);
    // The browser really is Korean, so this proves the app pins its own locale.
    expect(await page.evaluate(() => new Date(2026, 11, 19).toLocaleDateString(undefined, { month: 'long' }))).toBe('12월');

    const heading = page.locator('.calendar-day-head h3');
    await expect(heading).toHaveText(/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday), [A-Z][a-z]+ \d+$/);

    // The week list's seven headings, and the selected-event card, too.
    await page.click('.calendar-toolbar .calendar-view button:has-text("Week")');
    for (const h of await page.locator('.calendar-week-list h3').allTextContents()) {
      expect(h).not.toMatch(/[\u3131-\uD79D]/); // no Hangul
    }
    await page.locator('.calendar-week-list .calendar-item.is-event').first().click();
    const card = page.locator('.section:has-text("Selected event")');
    await expect(card).toContainText(/(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday), [A-Z][a-z]{2,} \d+/);
    expect(await page.locator('.calendar-page').innerText()).not.toMatch(/[\u3131-\uD79D]/);
  });
});

test.describe('phone calendar at 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('two of the day list\'s rows show without scrolling, banner and all', async ({ page }) => {
    // The demo banner is the worst case (production has none), so judge with it.
    await page.goto('/calendar?demo');
    await expect(page.locator('.banner.demo')).toBeVisible();
    // Today has two items in the sample data.
    const rows = page.locator('.calendar-day-list .calendar-item');
    await expect(rows).toHaveCount(2);
    const tabBarTop = await page.$eval('.global-rail', (e) => e.getBoundingClientRect().top);
    for (const i of [0, 1]) {
      const box = (await rows.nth(i).boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(tabBarTop);
    }
    // Paid for by the grid, not by tap targets or a missing week.
    await expect(page.locator('.calendar-grid .calendar-cell')).toHaveCount(42);
    expect((await page.locator('.calendar-cell').first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect((await rows.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe('theme', () => {
  const luminance = (color: string) => {
    const [r, g, b] = color.match(/\d+/g)!.map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  test.describe('on a device set to dark', () => {
    test.use({ colorScheme: 'dark' });

    test('the app still opens light', async ({ page }) => {
      await page.goto('/dashboard');
      expect(luminance(await page.$eval('body', (e) => getComputedStyle(e).backgroundColor))).toBeGreaterThan(200);
      expect(luminance(await page.$eval('body', (e) => getComputedStyle(e).color))).toBeLessThan(60);
    });
  });

  // Dark isn't the default any more, but it stays in the stylesheet and must
  // not rot: forcing it should still invert the surfaces.
  test('the dark theme still works when asked for', async ({ page }) => {
    await page.goto('/dashboard');
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    expect(luminance(await page.$eval('body', (e) => getComputedStyle(e).backgroundColor))).toBeLessThan(80);
    expect(luminance(await page.$eval('body', (e) => getComputedStyle(e).color))).toBeGreaterThan(150);
    expect(luminance(await page.$eval('.card, .course-card', (e) => getComputedStyle(e).backgroundColor))).toBeLessThan(90);
  });
});

test.describe('accessibility', () => {
  test('every form control has an accessible name', async ({ page }) => {
    const unlabeled: string[] = [];

    for (const path of ['/calendar', '/discussions', '/counselor', '/courses/c-alg2/assignments']) {
      await page.goto(path);
      // Open the forms so their controls exist in the DOM.
      for (const selector of ['button:has-text("Add event")', 'button:has-text("+ New")']) {
        const button = await page.$(selector);
        if (button) await button.click();
      }
      const found = await page.$$eval(
        'input:not([type=radio]):not([type=checkbox]), select, textarea',
        (els) =>
          els
            .filter((e) => {
              if (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')) return false;
              if (e.id && document.querySelector(`label[for="${e.id}"]`)) return false;
              return !e.closest('label');
            })
            .map((e) => e.tagName.toLowerCase()),
      );
      if (found.length) unlabeled.push(`${path}: ${found.join(', ')}`);
    }

    expect(unlabeled, unlabeled.join(' | ')).toEqual([]);
  });

  test('keyboard focus is visible', async ({ page }) => {
    await page.goto('/dashboard');
    // Wait for the first focusable element to exist, or Tab lands on <body>.
    await page.locator('.rail-item').first().waitFor();
    await page.keyboard.press('Tab');

    const focused = await page.evaluate(() => ({
      tag: document.activeElement?.tagName ?? 'NONE',
      outline: document.activeElement
        ? getComputedStyle(document.activeElement).outlineWidth
        : '0px',
    }));
    expect(focused.tag).not.toBe('BODY');
    expect(focused.outline).not.toBe('0px');
  });

  test('icon-only buttons are named for screen readers', async ({ page }) => {
    await page.goto('/calendar');
    const nameless = await page.evaluate(() =>
      [...document.querySelectorAll('button')]
        .filter((b) => {
          const text = (b.textContent || '').trim();
          const iconOnly = text.length <= 2 && /[^\w\s]/.test(text);
          return iconOnly && !b.getAttribute('aria-label') && !b.getAttribute('title');
        })
        .map((b) => b.textContent?.trim()),
    );
    expect(nameless).toEqual([]);
  });
});

test.describe('visual consistency', () => {
  // Emoji were the thing that made this look assembled rather than designed:
  // full-colour artwork at a stroke weight nobody chose, different on every
  // platform. They came back twice after being removed by hand, so this fails
  // the build instead of waiting for someone to notice in a screenshot.
  const PICTOGRAPHIC = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;

  const PAGES = [
    '/dashboard',
    '/homework',
    '/calendar',
    '/discussions',
    '/courses',
    '/courses/c-alg2/quizzes',
    '/courses/c-alg2/assignments',
    '/courses/c-alg2/files',
  ];

  for (const path of PAGES) {
    test(`no emoji in the interface on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.locator('.rail-item').first().waitFor();

      const text = await page.locator('.rail-main').innerText();
      const found = [...text].filter((ch) => PICTOGRAPHIC.test(ch));
      expect(found, `emoji rendered on ${path}: ${found.join(' ')}`).toEqual([]);
    });
  }

  test('icons are drawn, not typed', async ({ page }) => {
    await page.goto('/calendar');
    // The nav is the most visible place an emoji would land, so assert
    // positively that each item carries a real SVG. (How many items there are
    // depends on FEATURES.full, so count them rather than assume.)
    const items = page.locator('.rail-item');
    await items.first().waitFor();
    const count = await items.count();
    expect(count).toBeGreaterThanOrEqual(2);
    await expect(page.locator('.rail-item .rail-glyph svg')).toHaveCount(count);
  });
});
