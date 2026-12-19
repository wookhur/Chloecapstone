import { test, type Page } from '@playwright/test';
import { FEATURES } from '../src/lib/features';

/**
 * Skip the current describe block, or the test it's called in, while Phase 2
 * has the feature it covers switched off. Nothing is deleted: set FEATURES.full
 * to true and these run again.
 */
export function switchedOff() {
  test.skip(!FEATURES.full, 'Switched off in Phase 2; runs again with FEATURES.full');
}

/** Demo profile ids from src/lib/demoData.ts. */
export const USERS = {
  mina: 's-mina',
  jay: 's-jay',
  leo: 's-leo',
  zoe: 's-zoe',
  anderson: 't-anders',
  rivera: 'co-rivera',
  kim: 'pa-kim',
} as const;

/** Switch accounts via the top-right picker. */
export async function signInAs(page: Page, userId: string) {
  await page.selectOption('#user', userId);
  await page.waitForTimeout(300);
}

/**
 * Navigate with the in-app rail rather than page.goto. Demo mode keeps data in
 * memory, so a full page load resets anything the test just created.
 */
export async function navTo(page: Page, label: string) {
  await page.click(`.rail-item:has-text("${label}")`);
  await page.waitForTimeout(300);
}

/** Local YYYY-MM-DD, matching src/lib/dates.ts toISODate. */
export function isoDate(offsetDays = 0, timeZone?: string) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  if (!timeZone) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(d);
}
