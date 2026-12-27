import { expect, test } from '@playwright/test';

// 記事ページだけの枠の幅が効く幅にする。1024px 未満では、ほかのページと同じ位置になり、違いが出ない
test.use({ viewport: { width: 1280, height: 900 } });

test('一覧から記事へ移った場合、フッターのロゴを記事の左端にそろえる', async ({ page }) => {
  await page.goto('/archive');
  await page.locator('main a[data-item-link]').first().click();
  await expect(page).toHaveURL(/\.html$/);

  const article = await page.getByRole('main').getByRole('article').first().boundingBox();
  const logo = await page.getByRole('contentinfo').getByRole('img').boundingBox();

  expect(logo?.x).toBeCloseTo(article?.x ?? Number.NaN, 0);
});
