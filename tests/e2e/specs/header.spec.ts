import { expect, type Page, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';

const POST = '/202606100222.html';

/** downTo まで読み進めてから upTo へ戻し、ヘッダーが出直すまで待つ */
async function scrollDownThenUp(page: Page, downTo: number, upTo: number) {
  const header = page.getByRole('banner');

  await page.evaluate((y) => window.scrollTo(0, y), downTo);
  // 隠れるのを待たずに上へ戻さない。2 回のスクロールが 1 回にまとまり、上向きと判定されないため
  await expect(header).not.toBeInViewport();
  await page.evaluate((y) => window.scrollTo(0, y), upTo);
  await expect(header).toBeInViewport({ ratio: 1 });
}

test.describe('固定ヘッダー', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('ページの先頭にいる場合、ヘッダーの背景を塗らない', async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);

    await expect(page.getByRole('banner')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  });

  test('下へ読み進めてから上へ戻した場合、出し直したヘッダーの背景を塗らない', async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);

    await scrollDownThenUp(page, 2400, 2200);

    await expect(page.getByRole('banner')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  });

  test('下へ読み進めて隠れたヘッダーへ Tab で入った場合、ヘッダーを出し直す', async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const header = page.getByRole('banner');

    await page.evaluate((y) => window.scrollTo(0, y), 2400);
    await expect(header).not.toBeInViewport();
    // 1 回目はスキップリンク、2 回目がヘッダーの先頭のリンク
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    await expect(header.getByRole('link').first()).toBeFocused();
    await expect(header).toBeInViewport({ ratio: 1 });
  });

  test('ヘッダーの位置にあるリンクへ Shift+Tab で戻った場合、リンクをヘッダーの下に隠さない', async ({ page }) => {
    await page.goto('/popular');
    await waitForHydration(page);
    const header = page.getByRole('banner');
    const links = page.getByRole('main').getByRole('link');
    const target = links.nth(10);
    const targetTop = await target.evaluate((element) => element.getBoundingClientRect().top + window.scrollY);

    // リンクの上端をヘッダーの高さより下にしない。重ならず、隠れないことを確かめられないため
    await scrollDownThenUp(page, targetTop + 600, targetTop - 20);
    await links.nth(11).evaluate((element: HTMLElement) => element.focus({ preventScroll: true }));
    await page.keyboard.press('Shift+Tab');

    await expect(target).toBeFocused();
    await expect
      .poll(async () => {
        const [targetBox, headerBox] = await Promise.all([target.boundingBox(), header.boundingBox()]);
        return targetBox && headerBox ? targetBox.y - (headerBox.y + headerBox.height) : Number.NaN;
      })
      .toBeGreaterThanOrEqual(0);
  });
});
