import { expect, test } from '@playwright/test';

const POST_HREF = /\.html$/;

const readLeft = (element: Element) => Math.round(element.getBoundingClientRect().left);

test('トップページを開いた場合、最新記事へのリンクを表示する', async ({ page }) => {
  await page.goto('/');

  const main = page.getByRole('main');
  await expect(main).toBeVisible();
  await expect(main.getByRole('heading', { name: '最新記事' })).toBeVisible();

  const firstPostLink = main.getByRole('list').first().getByRole('link').first();
  await expect(firstPostLink).toBeVisible();
  await expect(firstPostLink).toHaveAttribute('href', POST_HREF);
});

for (const width of [390, 1280]) {
  test(`幅 ${width}px でトップページを開いた場合、「すべて見る」を各セクションの内容の後ろに、見出しと同じ左端で表示する`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');

    for (const name of ['最新記事', 'タグ', '定番記事']) {
      const section = page
        .getByRole('main')
        .locator('section')
        .filter({ has: page.getByRole('heading', { level: 2, name, exact: true }) });
      const heading = section.getByRole('heading', { level: 2 });
      const links = section.getByRole('link');
      const linkMore = links.last();
      const lastContentLink = links.nth(-2);

      await expect(linkMore).toHaveText(/.+をすべて見る$/);

      const headingLeft = await heading.evaluate(readLeft);
      const linkTextLeft = await linkMore.evaluate((element) =>
        Math.round(element.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(element).paddingLeft)),
      );
      const contentBottom = await lastContentLink.evaluate((element) => element.getBoundingClientRect().bottom);
      const linkMoreTop = await linkMore.evaluate((element) => element.getBoundingClientRect().top);

      expect(linkTextLeft).toBe(headingLeft);
      expect(linkMoreTop).toBeGreaterThanOrEqual(contentBottom);
    }
  });
}

test('幅 390px でトップページを開いた場合、アバターの左端を名前の左端にそろえる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');

  const main = page.getByRole('main');
  const avatarLeft = await main.locator('img[src="/hiro0218.svg"]').evaluate(readLeft);
  const nameLeft = await main.getByRole('heading', { name: /^hiro/ }).evaluate(readLeft);

  expect(avatarLeft).toBe(nameLeft);
});
