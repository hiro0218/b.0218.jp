import { expect, type Locator, type Page, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';
import { openSearchDialogByTrigger } from '../helpers/searchDialog';

const NAV_LINK = { name: 'ヘッダーのナビ', path: '/', selector: 'nav[aria-label="ヘッダー"] a' };

const LINKS = [
  NAV_LINK,
  { name: '関連記事の題名', path: '/20170420164222.html', selector: 'main a[data-item-link]' },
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

const POST_PATH = '/202601241909.html';
const COPY_PERMALINK = 'ページのURLをコピー';

// 本文の上に浮く面。開く操作をしてから、面の要素を返す
const FLOATING_SURFACES: { name: string; open: (page: Page) => Promise<Locator> }[] = [
  {
    name: '開いたナビ',
    open: async (page) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');
      await waitForHydration(page);
      await page.getByRole('button', { name: 'ナビゲーションを開く' }).click();

      return page.getByRole('navigation', { name: 'ヘッダー' });
    },
  },
  {
    name: '記事の GitHub メニュー',
    open: async (page) => {
      await page.goto(POST_PATH);
      await waitForHydration(page);
      const trigger = page.getByRole('button', { name: 'GitHub のメニューを開く' });
      await trigger.click();

      return page.locator(`#${await trigger.getAttribute('aria-controls')}`);
    },
  },
  {
    name: '検索ダイアログ',
    open: async (page) => {
      await page.goto('/');
      const dialog = await openSearchDialogByTrigger(page);

      return dialog.locator('> div').first();
    },
  },
  {
    name: 'ツールチップ',
    open: async (page) => {
      await page.goto(POST_PATH);
      await waitForHydration(page);
      // hover だけにしない。React Aria は、直前に pointermove を見たあとの hover だけを受けるため
      await page.mouse.move(1, 1);
      await page.getByRole('button', { name: COPY_PERMALINK }).hover();

      return page.getByRole('tooltip');
    },
  },
  {
    name: 'トースト',
    open: async (page) => {
      await page.context().grantPermissions(['clipboard-write']);
      await page.goto(POST_PATH);
      await waitForHydration(page);
      await page.getByRole('button', { name: COPY_PERMALINK }).click();

      return page.getByText('記事のURLをコピーしました').first();
    },
  },
];

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

for (const { name, open } of FLOATING_SURFACES) {
  // 強制カラーモードでは、面の色と影が描かれない。枠が無いと、浮く面の縁が背後の本文と区別できない
  test(`強制カラーモードで${name}を出した場合、面の縁に枠を出す`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });

    const surface = await open(page);

    await expect(surface).toBeVisible();
    await expect(surface).toHaveCSS('outline-style', 'solid');
    await expect(surface).not.toHaveCSS('outline-color', TRANSPARENT);
  });

  test(`通常の配色で${name}を出した場合、面の縁に枠を出さない`, async ({ page }) => {
    const surface = await open(page);

    await expect(surface).toBeVisible();
    await expect(surface).toHaveCSS('outline-color', TRANSPARENT);
  });
}
