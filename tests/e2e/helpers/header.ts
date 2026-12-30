import { expect, type Page } from '@playwright/test';

/** downTo まで読み進めてから upTo へ戻し、ヘッダーが出直すまで待つ */
export async function scrollDownThenUp(page: Page, downTo: number, upTo: number) {
  const header = page.getByRole('banner');

  await page.evaluate((y) => window.scrollTo(0, y), downTo);
  // 隠れるのを待たずに上へ戻さない。2 回のスクロールが 1 回にまとまり、上向きと判定されないため
  await expect(header).not.toBeInViewport();
  await page.evaluate((y) => window.scrollTo(0, y), upTo);
  await expect(header).toBeInViewport({ ratio: 1 });
}
