import { expect, type Page, test } from '@playwright/test';

/** ブラウザの中で実行する。この関数の外の値は参照できない */
function findWrappedLabels(links: Element[]) {
  // 子の要素は測らない。年の中にある見えない文字（sr-only）の位置が混じるため
  const readLineTops = (part: Element) =>
    [...part.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .flatMap((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);

        return [...range.getClientRects()].map(({ top }) => Math.round(top));
      });

  return links
    .filter((link) => new Set([...link.children].flatMap(readLineTops)).size !== 1)
    .map((link) => link.textContent);
}

async function collectWrappedLabels(page: Page, widths: number[]) {
  await page.goto('/archive');
  const links = page.getByRole('navigation', { name: /^年別アーカイブ/ }).getByRole('link');
  await expect(links.first()).toBeVisible();
  const wrapped: string[] = [];

  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });

    const labels = await links.evaluateAll(findWrappedLabels);
    wrapped.push(...labels.map((label) => `width=${width} ${label}`));
  }

  return wrapped;
}

// 代表の幅だけにしない。マスは列が増える境目で最も狭くなり、境目の幅は、マスの最小幅や余白を変えると動くため
test('狭い画面の幅を 1px ずつ変えた場合、年別チャートの年と件数は、折り返さずに 1 行に並ぶ', async ({ page }) => {
  const widths = Array.from({ length: 161 }, (_, index) => 320 + index);

  expect(await collectWrappedLabels(page, widths)).toEqual([]);
});

for (const fontSize of [16, 24, 32]) {
  test(`ブラウザの文字サイズが ${fontSize}px の場合、年別チャートの年と件数は、折り返さずに 1 行に並ぶ`, async ({
    page,
  }) => {
    const session = await page.context().newCDPSession(page);
    await session.send('Page.setFontSizes', { fontSizes: { standard: fontSize } });

    expect(await collectWrappedLabels(page, [320, 390, 600, 768, 1280])).toEqual([]);
  });
}
