import { expect, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';

const NAV_LINK = { name: 'ヘッダーのナビ', path: '/', selector: 'nav[aria-label="ヘッダー"] a' };

const LINKS = [
  NAV_LINK,
  { name: '関連記事の題名', path: '/20170420164222.html', selector: 'main a:has(> :is(h2, h3, h4))' },
  // 部品が text-decoration: none を指定するリンク
  { name: 'ページ送り', path: '/tags/JavaScript', selector: 'main a[aria-label="2ページへ移動"]' },
];

for (const { name, path, selector } of LINKS) {
  test(`強制カラーモードで${name}のリンクに hover した場合、下線を出す`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(path);
    await waitForHydration(page);
    const link = page.locator(selector).first();
    await expect(link).toHaveCSS('text-decoration-line', 'none');

    await link.hover();

    await expect(link).toHaveCSS('text-decoration-line', 'underline');
  });
}

test('通常の配色でナビのリンクに hover した場合、下線を出さない', async ({ page }) => {
  await page.goto(NAV_LINK.path);
  await waitForHydration(page);
  const link = page.locator(NAV_LINK.selector).first();

  await link.hover();

  await expect(link).toHaveCSS('text-decoration-line', 'none');
});
