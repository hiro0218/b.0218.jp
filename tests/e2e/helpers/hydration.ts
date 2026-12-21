import { expect, type Page } from '@playwright/test';

// window.__NEXT_HYDRATED を待たない。Next のテストモードだけで立つため
export async function waitForHydration(page: Page) {
  await expect(page.locator('header[data-is-mounted="true"]')).toBeAttached();
}
