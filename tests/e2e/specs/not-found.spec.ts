import { expect, test } from '@playwright/test';

test('存在しない URL を開いた場合、404 の見出しと案内文を表示する', async ({ page }) => {
  const response = await page.goto('/__definitely_not_a_page__');

  expect(response?.status()).toBe(404);

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: '404' })).toBeVisible();
  await expect(main.getByText('お探しのページは見つかりませんでした')).toBeVisible();
});

for (const width of [390, 1280]) {
  test(`幅 ${width}px で存在しない URL を開いた場合、404 の見出しと案内の左端を最新記事の見出しにそろえる`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/__definitely_not_a_page__');

    const main = page.getByRole('main');
    const readLeft = (element: Element) => Math.round(element.getBoundingClientRect().left);
    const listHeadingLeft = await main.getByRole('heading', { name: '最新記事' }).evaluate(readLeft);

    expect(await main.getByRole('heading', { level: 1, name: '404' }).evaluate(readLeft)).toBe(listHeadingLeft);
    expect(await main.getByRole('link', { name: 'トップへ戻る' }).evaluate(readLeft)).toBe(listHeadingLeft);
  });
}
