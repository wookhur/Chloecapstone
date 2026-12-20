import { expect, test, type Page } from '@playwright/test';
import { FEATURES } from '../src/lib/features';

/**
 * These run against the build that has Supabase env vars set (see
 * playwright.config.ts). What matters here is that turning Supabase on turns
 * the demo account switcher off — otherwise anyone could still click into
 * another student's account on a live deployment.
 */

test.describe('sign-in gate', () => {
  test('a configured deployment asks for an email before anything else', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.locator('.signin-card')).toContainText('Homework Hub');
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
  test('the button stays out of reach until an address is typed', async ({ page }) => {
    await page.goto('/');
    const submit = page.locator('button[type=submit]');

    // Disabled, but styled as a quiet surface rather than a dead grey slab —
    // full opacity is the tell that it reads as "waiting", not "broken".
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveCSS('opacity', '1');

    await page.fill('#signin-email', 'mina@school.org');
    await expect(submit).toBeEnabled();
  });

  test('the card is centred in the viewport, not floating near the top', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('.signin-card');
    const box = (await card.boundingBox())!;
    const viewport = page.viewportSize()!;

    // The old layout left the card high with a large dead area beneath it.
    const above = box.y;
    const below = viewport.height - (box.y + box.height);
    expect(Math.abs(above - below), `top ${above}px vs bottom ${below}px`).toBeLessThan(90);
  });

  test('a failure explains itself instead of printing "Failed to fetch"', async ({ page }) => {
    await page.goto('/');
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

    await page.goto('/?demo=0');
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
