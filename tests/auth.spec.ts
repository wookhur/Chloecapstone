import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { FEATURES } from '../src/lib/features';
import { USERS } from './helpers';

/**
 * These run against the build that has Supabase env vars set (see
 * playwright.config.ts). What matters here is that turning Supabase on turns
 * the demo account switcher off — otherwise anyone could still click into
 * another student's account on a live deployment.
 */

test.describe('sign-in gate', () => {
  test('a configured deployment asks for an email before anything else', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.locator('.signin-card')).toContainText('Duesis');
    await expect(page.locator('#signin-email')).toBeVisible();
    await expect(page.locator('button:has-text("Email me a sign-in link")')).toBeVisible();
  });

  test('the demo account switcher is gone once sign-in is real', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.locator('.signin-card')).toBeVisible();

    await expect(page.locator('#user')).toHaveCount(0);
    await expect(page.locator('.rail-item')).toHaveCount(0);
  });

  test('deep links do not slip past the gate', async ({ page }) => {
    for (const path of ['/courses/c-alg2/assignments', '/calendar', '/family', '/counselor']) {
      await page.goto(path);
      await expect(page.locator('.signin-card')).toBeVisible();
      await expect(page.locator('.content')).toHaveCount(0);
    }
  });

  test('the demo-mode banner is not shown when Supabase is connected', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.banner.demo')).toHaveCount(0);
  });
});

test.describe('sign-in screen', () => {
  // Phase 7 moved the card from / to /sign-in; these now open it there.
  test('the button stays out of reach until an address is typed', async ({ page }) => {
    await page.goto('/sign-in');
    const submit = page.locator('button[type=submit]');

    // Disabled, but styled as a quiet surface rather than a dead grey slab —
    // full opacity is the tell that it reads as "waiting", not "broken".
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveCSS('opacity', '1');

    await page.fill('#signin-email', 'mina@school.org');
    await expect(submit).toBeEnabled();
  });

  test('the card is centred in the viewport, not floating near the top', async ({ page }) => {
    await page.goto('/sign-in');
    const card = page.locator('.signin-card');
    const box = (await card.boundingBox())!;
    const viewport = page.viewportSize()!;

    // The old layout left the card high with a large dead area beneath it.
    const above = box.y;
    const below = viewport.height - (box.y + box.height);
    expect(Math.abs(above - below), `top ${above}px vs bottom ${below}px`).toBeLessThan(90);
  });

  test('a failure explains itself instead of printing "Failed to fetch"', async ({ page }) => {
    await page.goto('/sign-in');
    await page.fill('#signin-email', 'mina@school.org');
    await page.click('button[type=submit]');

    // The Supabase URL points at a closed port here, so this is the real
    // network-failure path a student would hit offline.
    const banner = page.locator('.banner.error');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Couldn't reach the server");
    await expect(banner).not.toContainText('fetch');
  });
});

test.describe('demo link for showing the app to someone', () => {
  // These run against the CONFIGURED build, which normally demands sign-in.
  // The point of ?demo is that it gets past that door without an account.
  test('?demo skips the sign-in gate entirely', async ({ page }) => {
    await page.goto('/?demo');
    await expect(page.locator('.signin-card')).toHaveCount(0);
    await expect(page.locator('.rail-item').first()).toBeVisible();
    await expect(page.locator('.content')).toContainText('Sample data');
  });

  test('every role is reachable without an account', async ({ page }) => {
    await page.goto('/?demo');
    // The account switcher is what makes a demo worth giving someone: a
    // teacher can see the teacher view without one being created for them.
    const options = await page.locator('#user option').allTextContents();
    expect(options.some((o) => o.includes('Ms. Anderson'))).toBe(true);
    // Counselor and parent accounts only open switched-off screens, so the
    // demo offers them only when the whole app is on.
    expect(options.some((o) => o.includes('Ms. Rivera'))).toBe(FEATURES.full);
    expect(options.some((o) => o.includes('Sun-Hee Kim'))).toBe(FEATURES.full);
  });

  test('demo mode survives navigating around', async ({ page }) => {
    await page.goto('/?demo');
    // The query string is gone after a client-side route change, so without
    // the remembered flag the next click would bounce back to sign-in.
    await page.click('.rail-item:has-text("Calendar")');
    await expect(page.locator('.calendar-grid')).toBeVisible();
    await expect(page.locator('.signin-card')).toHaveCount(0);
  });

  test('?demo=0 hands the door back', async ({ page }) => {
    await page.goto('/?demo');
    await expect(page.locator('.rail-item').first()).toBeVisible();

    // Phase 7: the door is now the landing page, with the card one click on.
    await page.goto('/?demo=0');
    await expect(page.locator('.landing')).toBeVisible();
    await page.goto('/sign-in');
    await expect(page.locator('.signin-card')).toBeVisible();
  });

  test('the sign-in gate still holds for anyone who did not ask', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.locator('.signin-card')).toBeVisible();
  });
});

/**
 * Fake a signed-in student against the configured build. Every table answers
 * with the rows below, except assignment_confirmations, which answers however
 * the test says: the way PostgREST does when the table or a column is missing.
 */
async function signedInStudent(
  page: Page,
  confirmations: (url: URL) => { status: number; body: unknown },
) {
  const now = new Date().toISOString();
  const today = new Date();
  const iso = (d: number) => {
    const x = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  const rows: Record<string, unknown[]> = {
    profiles: [
      { id: 's1', name: 'Ada Student', email: 'ada@school.example', role: 'student', grade: 10, wants_digest: true, created_at: now },
      { id: 't1', name: 'Ms. Teacher', email: 't@school.example', role: 'teacher', grade: null, wants_digest: true, created_at: now },
    ],
    classes: [
      { id: 'c1', name: 'Algebra II', subject: 'Math', grade_level: 10, teacher_id: 't1', period: 'P1', room: '1', school_year: '2026-27', created_at: now },
    ],
    enrollments: [{ id: 'e1', student_id: 's1', class_id: 'c1', created_at: now }],
    assignments: [
      { id: 'a1', class_id: 'c1', title: 'Quadratics worksheet', description: null, assigned_date: iso(-1), due_date: iso(0), type: 'homework', link: null, created_by: 't1', created_at: now },
    ],
  };

  await page.route('http://127.0.0.1:9999/**', async (route) => {
    const url = new URL(route.request().url());
    const table = url.pathname.replace('/rest/v1/', '');
    const { status, body } = table === 'assignment_confirmations'
      ? confirmations(url)
      : { status: 200, body: rows[table] ?? [] };
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });

  // A session supabase-js will accept without asking the server.
  await page.addInitScript(() => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    localStorage.setItem('sb-127-auth-token', JSON.stringify({
      access_token: 'test', refresh_token: 'test', token_type: 'bearer',
      expires_in: 3600, expires_at: exp,
      user: { id: 'u1', email: 'ada@school.example', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
    }));
  });
}

/** The live database may not have Phase 4's table yet. */
test.describe('class posting before its table exists', () => {
  test('the calendar works and the box says, in one line, that class posting is off', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signedInStudent(page, () => ({
      status: 404,
      body: { code: 'PGRST205', message: "Could not find the table 'public.assignment_confirmations' in the schema cache" },
    }));

    await page.goto('/calendar');
    await expect(page.locator('.calendar-item.is-assignment', { hasText: 'Quadratics worksheet' }).first()).toBeVisible();

    const box = page.locator('.quick-add');
    await box.locator('input[aria-label="Add to your calendar"]').fill('Math §4.4 due Friday');
    await expect(box.getByRole('button', { name: 'Just me' })).toHaveAttribute('aria-pressed', 'true');
    await expect(box.getByRole('button', { name: 'My class' })).toBeDisabled();
    await expect(box.locator('.quick-add-why')).toHaveText("Posting for your class isn't switched on here yet.");
    expect(errors).toEqual([]);
  });
});

/** The live database may have Phase 4's table but not Phase 5's column. */
test.describe('the market before its column exists', () => {
  test('the Market says so in one line, and the calendar shows the class\'s work as before', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signedInStudent(page, (url) =>
      // Asked for by name, due_date is "no such column"; select=* still works.
      (url.searchParams.get('select') ?? '').includes('due_date')
        ? { status: 400, body: { code: '42703', message: 'column assignment_confirmations.due_date does not exist' } }
        : { status: 200, body: [] },
    );

    await page.goto('/calendar');
    // Nothing is picked, yet the class's work is on the calendar: Phase 4's view.
    await expect(page.locator('.calendar-item.is-assignment', { hasText: 'Quadratics worksheet' }).first()).toBeVisible();

    await page.click('.rail-item:has-text("Market")');
    await expect(page.locator('.market-unavailable')).toHaveText(
      "The Market isn't switched on here yet, so your calendar shows all of your classes' work.",
    );
    await expect(page.locator('.market-row')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

/** Phase 7: the front door a signed-out visitor sees at /. */
test.describe('landing page', () => {
  test('signed out, / is the landing and /sign-in is the card, unchanged', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.landing h1')).toHaveText("Every class's due dates in one place.");
    await expect(page.locator('.signin-card')).toHaveCount(0);

    await page.getByRole('link', { name: 'Sign in' }).first().click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.locator('#signin-email')).toBeVisible();
    await expect(page.locator('button:has-text("Email me a sign-in link")')).toBeVisible();
    await expect(page.locator('.signin-hint')).toContainText('No password');
  });

  test('See the demo comes first and takes you straight in', async ({ page }) => {
    await page.goto('/');
    const actions = page.locator('.hero-actions a');
    await expect(actions.first()).toHaveText('See the demo');
    await actions.first().click();
    await expect(page.locator('.rail-item').first()).toBeVisible();
    await expect(page.locator('.content')).toContainText('Sample data');
  });

  test('the phones hold the real app, inert and hidden from screen readers', async ({ page }) => {
    await page.goto('/');
    const frames = page.locator('.phone iframe');
    await expect(frames).toHaveCount(4);
    expect(await frames.evaluateAll((els) => els.map((e) => e.getAttribute('src')))).toEqual([
      '/calendar?demo&frame', '/courses/browse?demo&frame', '/market?demo&frame', '/calendar?demo&frame',
    ]);
    for (const phone of await page.locator('.phone').all()) {
      await expect(phone).toHaveAttribute('inert', '');
      await expect(phone).toHaveAttribute('aria-hidden', 'true');
    }
    await expect(frames.first()).toHaveAttribute('tabindex', '-1');
    // The hero's phone is the demo's real month view.
    const hero = page.frameLocator('.hero .phone iframe');
    await expect(hero.locator('.calendar-grid')).toBeVisible();
    // Phase 7b: only the calendar. The caption beside it says it's sample data.
    await expect(hero.locator('.banner.demo')).toHaveCount(0);
    await expect(hero.locator('#user')).toHaveCount(0);
    await expect(page.locator('.hero-note')).toContainText('The demo is sample data');
  });

  test('a framed demo leaves the visitor\'s own tab signed out', async ({ page }) => {
    await page.goto('/');
    await expect(page.frameLocator('.hero .phone iframe').locator('.calendar-grid')).toBeVisible();
    // Had the phone remembered ?demo for the tab, this would open the demo.
    await page.goto('/sign-in');
    await expect(page.locator('.signin-card')).toBeVisible();
  });

  test('the Market sample is the seed through the Market\'s own wording', async ({ page }) => {
    await page.goto('/');
    const rows = page.locator('.band-market .market-row');
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: 'Bring graph paper' })).toContainText(
      'Posted by Leo Fontaine · 2 classmates have this',
    );
    await expect(rows.filter({ hasText: 'Cultural presentation' })).toContainText(
      'Posted by Sr. Diaz (teacher) · No one yet',
    );
  });

  test('the reminder is said for what it is, and no other product is named', async ({ page }) => {
    await page.goto('/');
    const text = await page.locator('.landing').innerText();
    expect(text).toMatch(/notification in your browser, from 6 pm the evening before, while Duesis is open on that device/);
    expect(text).toMatch(/not an email and not a phone push/);
    expect(text).not.toMatch(/ticktick|google|classroom app|canvas|schoology|notion/i);
  });

  test('every phone opens on what its step is about, with no banner and no picker', async ({ page }) => {
    await page.goto('/');
    const shows = ['.calendar-grid', '.class-card', '.market-row', '.calendar-grid'];
    for (const [i, selector] of shows.entries()) {
      const phone = page.locator('.phone').nth(i);
      await phone.scrollIntoViewIfNeeded();
      const app = phone.frameLocator('iframe');
      const subject = app.locator(selector).first();
      await expect(subject).toBeVisible();
      await expect(app.locator('.banner.demo')).toHaveCount(0);
      await expect(app.locator('#user')).toHaveCount(0);
      // In the top half of the phone's own 844px, without scrolling.
      const top = await subject.evaluate((el) => el.getBoundingClientRect().top);
      expect(top, selector).toBeLessThan(422);
    }
  });

  test('the phones show the demo as shipped, and write nothing back', async ({ page }) => {
    await page.goto('/');
    const hero = page.frameLocator('.hero .phone iframe');
    await expect(hero.locator('.calendar-grid')).toBeVisible();

    // What using the demo in this browser leaves behind: another account, and
    // the week view. Set here because a signed-out load clears the account.
    await page.evaluate(() => {
      localStorage.setItem('hwhub.currentUserId', 't-anders');
      localStorage.setItem('hwhub.calendar.view', 'week');
    });
    const stored = () => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
    const before = await stored();

    // Load the phone again, on its own, with those in place.
    const loaded = page.waitForResponse((r) => r.url().endsWith('/calendar?demo&frame'));
    await page.locator('.hero .phone iframe').evaluate((el: HTMLIFrameElement) => { el.src = el.src; });
    await loaded;
    await expect(hero.locator('.calendar-grid')).toBeVisible();
    await expect(hero.locator('.topbar')).toContainText('student');
    await expect(hero.getByRole('button', { name: 'Month', exact: true, includeHidden: true }))
      .toHaveAttribute('aria-pressed', 'true');

    // Changing the view inside a phone (nobody can, it's inert) saves nothing.
    await hero.getByRole('button', { name: 'Week', exact: true, includeHidden: true })
      .evaluate((el: HTMLElement) => el.click());
    await expect(hero.getByRole('button', { name: 'Week', exact: true, includeHidden: true }))
      .toHaveAttribute('aria-pressed', 'true');
    expect(await stored()).toBe(before);
  });

  test('a phone can ask for another demo account in its address', async ({ page }) => {
    await page.goto('/');
    const iframe = page.locator('.hero .phone iframe');
    await iframe.evaluate((el: HTMLIFrameElement) => { el.src = '/calendar?demo&frame&as=t-anders'; });
    const hero = page.frameLocator('.hero .phone iframe');
    await expect(hero.locator('.topbar')).toContainText('teacher');
    await expect(hero.locator('#user')).toHaveCount(0);
  });

  test('outside the landing, the demo keeps its banner and picker, even with &frame', async ({ page }) => {
    for (const address of ['/calendar?demo', '/calendar?demo&frame']) {
      await page.goto(address);
      await expect(page.locator('.banner.demo')).toContainText('Sample data. Everyone and everything here is made up');
      await expect(page.locator('#user')).toBeVisible();
    }
  });

  test('the header offers Sign in, then See the demo as the filled button', async ({ page }) => {
    await page.goto('/');
    const links = page.locator('.landing-nav a');
    await expect(links).toHaveText(['Sign in', 'See the demo']);
    await expect(links.nth(0)).not.toHaveClass(/btn/);
    await expect(links.nth(1)).toHaveClass(/(^| )btn( |$)/);
    await expect(links.nth(1)).toHaveAttribute('href', '/?demo');
  });

  test('every band has a label and one heading, all the same size', async ({ page }) => {
    await page.goto('/');
    const bands = page.locator('main > .band');
    await expect(bands).toHaveCount(4);
    const sizes = new Set<string>();
    for (const band of await bands.all()) {
      await expect(band.locator('.band-eyebrow')).toHaveCount(1);
      await expect(band.locator('h2')).toHaveCount(1);
      sizes.add(await band.locator('h2').evaluate((el) => getComputedStyle(el).fontSize));
    }
    expect([...sizes], 'one heading size').toHaveLength(1);
  });

  test('For teachers shows a teacher\'s post as a student gets it', async ({ page }) => {
    await page.goto('/');
    const row = page.locator('.band-teachers .market-row');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Limits practice set');
    await expect(row).toContainText('Posted by Ms. Anderson (teacher) · No one yet');
  });
});

/**
 * Phase 7c: the app is called Duesis. The old working title may not appear
 * anywhere a visitor could meet it: text, tab title, meta tags, tooltips,
 * labels, or the phones on the landing. This build has both sides of the door,
 * so one sweep covers signed out and the demo.
 */
const OLD_NAME = /homework[\s\u00a0_-]*hub/i;
const SIZES = [
  { name: 'phone', width: 375, height: 800 },
  { name: 'desktop', width: 1280, height: 800 },
];
/** One demo account per role the picker offers. */
const DEMO_ROLES = [
  { role: 'student', id: USERS.mina },
  { role: 'teacher', id: USERS.anderson },
  ...(FEATURES.full
    ? [{ role: 'counselor', id: USERS.rivera }, { role: 'parent', id: USERS.kim }]
    : []),
];

/** Every place the old name shows in this page, or in a page framed inside it. */
async function oldNameIn(page: Page, where: string) {
  const found: string[] = [];
  for (const frame of page.frames()) {
    // Markup catches attributes and hidden text; textContent catches a name
    // split across elements.
    const { markup, text } = await frame.evaluate(() => ({
      markup: document.documentElement.outerHTML,
      text: document.documentElement.textContent ?? '',
    }));
    for (const source of [markup, text]) {
      const at = source.search(OLD_NAME);
      if (at >= 0) found.push(`${where} (${frame.url()}): …${source.slice(Math.max(0, at - 60), at + 40)}…`);
    }
  }
  return found;
}

test.describe('the app is called Duesis', () => {
  for (const { name, width, height } of SIZES) {
    test(`the old name is nowhere, signed out, on a ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

      await page.goto('/');
      await expect(page).toHaveTitle("Duesis — every class's due dates in one place");
      await expect(page.locator('.landing-nav .landing-brand')).toHaveText('Duesis');
      await expect(page.locator('.landing-foot .landing-brand')).toHaveText('Duesis');
      // The phones load as they come near; wait for each so its page is swept.
      const phones = page.locator('.phone');
      await expect(phones).toHaveCount(4);
      for (const phone of await phones.all()) {
        await phone.scrollIntoViewIfNeeded();
        await expect(phone.frameLocator('iframe').locator('.topbar .chip')).toHaveCount(1);
      }
      const found = await oldNameIn(page, 'landing');

      for (const path of ['/sign-in', '/calendar']) {
        await page.goto(path);
        await expect(page.locator('.signin-card h1')).toHaveText('Duesis');
        found.push(...await oldNameIn(page, path));
      }

      expect(found).toEqual([]);
      expect(errors).toEqual([]);
    });

    for (const { role, id } of DEMO_ROLES) {
      test(`the old name is nowhere in the demo, as a ${role} on a ${name}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

        const paths = [
          '/calendar', '/market', '/courses', '/courses/browse', '/courses/manage', '/courses/import',
          '/courses/c-alg2', '/courses/c-alg2/assignments', '/courses/c-alg2/people',
          '/dashboard', '/homework', '/discussions', '/family', '/counselor',
        ];
        const found: string[] = [];
        await page.goto('/?demo');
        await page.selectOption('#user', id);
        for (const path of paths) {
          await page.goto(path);
          await expect(page.locator('.topbar .name')).toHaveText('Duesis');
          await expect(page.locator('.topbar .chip').first()).toHaveText(role);
          await expect(page).toHaveTitle(/^Duesis/);
          // Lazy pages: wait for the page itself, not its placeholder.
          await expect(page.locator('.content')).not.toBeEmpty();
          await page.waitForLoadState('networkidle');
          found.push(...await oldNameIn(page, path));
        }

        expect(found).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  }

  // Loading lines, error messages, the calendar file and the weekly email only
  // show for a moment or not at all in a sweep. They all ship in these files.
  test('the old name is in nothing the site ships', async () => {
    const files = readdirSync('dist-auth', { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(html|js|css|svg|json|webmanifest)$/.test(f));
    expect(files.some((f) => f.endsWith('.js'))).toBe(true);
    const found = files.filter((f) => /homework\s+hub/i.test(readFileSync(`dist-auth/${f}`, 'utf8')));
    expect(found).toEqual([]);
  });
});
