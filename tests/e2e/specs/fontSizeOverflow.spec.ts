import { expect, test } from '@playwright/test';

const PATHS = [
  '/',
  '/202612020000.html',
  '/202612110028.html',
  '/202508191316.html',
  '/202509131333.html',
  '/archive',
  '/tags',
  '/tags/JavaScript',
  '/__definitely_not_a_page__',
];
const VIEWPORT_WIDTHS = [320, 390];
const FONT_SIZES = [24, 32];

// モバイルの画面として開く。デスクトップの画面のままだと、右端の隙間に数 px はみ出す不具合が横スクロールにならず、検出できないため
test.use({ isMobile: true, hasTouch: true });

for (const path of PATHS) {
  test(`ブラウザの文字サイズを大きくした場合、狭い画面でも ${path} は横にスクロールしない`, async ({ page }) => {
    const session = await page.context().newCDPSession(page);
    const overflows: string[] = [];

    for (const width of VIEWPORT_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });

      for (const fontSize of FONT_SIZES) {
        await session.send('Page.setFontSizes', { fontSizes: { standard: fontSize } });
        await page.goto(path);
        const { scrollWidth, clientWidth } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));

        if (scrollWidth > clientWidth) {
          overflows.push(`width=${width} fontSize=${fontSize} scrollWidth=${scrollWidth} clientWidth=${clientWidth}`);
        }
      }
    }

    expect(overflows).toEqual([]);
  });
}

test('ブラウザの文字サイズを大きくした場合、狭い画面でも /archive の年の見出しは数字の途中で折れない', async ({
  page,
}) => {
  const session = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 320, height: 800 });
  const wrapped: string[] = [];

  // 40px も確かめる。32px では件数を縦に積んで幅が空くため、年の見出しの white-space: nowrap を外しても折れない
  for (const fontSize of [32, 40]) {
    await session.send('Page.setFontSizes', { fontSizes: { standard: fontSize } });
    await page.goto('/archive');

    const headings = page.getByRole('heading', { level: 2, name: /^\d{4}$/ });
    await expect(headings.first()).toBeVisible();

    const years = await headings.evaluateAll((elements) =>
      elements
        .filter((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1;
        })
        .map((element) => element.textContent),
    );
    wrapped.push(...years.map((year) => `fontSize=${fontSize} year=${year}`));
  }

  expect(wrapped).toEqual([]);
});
