import { expect, test } from '@playwright/test';

const TAG_HREF = /^\/tags\//;

const readLeft = (element: Element) => Math.round(element.getBoundingClientRect().left);

test('タグ一覧を開いた場合、タグへのリンクを並べる', async ({ page }) => {
  await page.goto('/tags');

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: 'タグ' })).toBeVisible();

  const firstTagLink = main.getByRole('link').first();
  await expect(firstTagLink).toBeVisible();
  await expect(firstTagLink).toHaveAttribute('href', TAG_HREF);
});

for (const width of [390, 1280]) {
  test(`幅 ${width}px でタグ一覧を開いた場合、タグの左端を列にそろえ、最初の列を見出しの左端に置く`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/tags');

    const main = page.getByRole('main');
    const headingLeft = await main.getByRole('heading', { level: 1 }).evaluate(readLeft);
    const boxes = await main.getByRole('link').evaluateAll((links) =>
      links.map((link) => {
        const { left, top } = link.getBoundingClientRect();

        return { left: Math.round(left), top: Math.round(top) };
      }),
    );
    const firstRowLefts = boxes.filter((box) => box.top === boxes[0].top).map((box) => box.left);

    expect(firstRowLefts.length).toBeGreaterThan(1);
    expect(firstRowLefts[0]).toBe(headingLeft);
    expect(boxes.filter((box) => !firstRowLefts.includes(box.left))).toEqual([]);
  });

  test(`幅 ${width}px でタグ別ページを開いた場合、ページ送りの最初のアイコンの左端を見出しの左端にそろえる`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/tags/JavaScript');

    const main = page.getByRole('main');
    const headingLeft = await main.getByRole('heading', { level: 1 }).evaluate(readLeft);
    const iconLeft = await main
      .getByRole('navigation', { name: 'ページネーション' })
      .locator('svg')
      .first()
      .evaluate(readLeft);

    expect(iconLeft).toBe(headingLeft);
  });
}
