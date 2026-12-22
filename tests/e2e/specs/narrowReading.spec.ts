import { expect, type Page, test } from '@playwright/test';

const POST = '/202612110028.html';

test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });

for (const { label, path, locate } of [
  { label: '記事の題名', path: POST, locate: (page: Page) => page.getByRole('heading', { level: 1 }) },
  { label: 'ページ見出し', path: '/archive', locate: (page: Page) => page.getByRole('heading', { level: 1 }) },
  { label: 'Home の名前', path: '/', locate: (page: Page) => page.getByRole('heading', { level: 2, name: /^hiro/ }) },
]) {
  test(`狭い画面で ${path} を開いた場合、${label}を 30px にする`, async ({ page }) => {
    await page.goto(path);

    await expect(locate(page)).toHaveCSS('font-size', '30px');
  });
}

test('狭い画面で記事を開いた場合、題名を本文の h2 より大きく保つ', async ({ page }) => {
  await page.goto(POST);
  const title = page.getByRole('heading', { level: 1 });
  const heading = page.locator('.post-content').getByRole('heading', { level: 2 }).first();
  const readFontSize = (element: Element) => Number.parseFloat(getComputedStyle(element).fontSize);

  expect(await title.evaluate(readFontSize)).toBeGreaterThan(await heading.evaluate(readFontSize));
});
