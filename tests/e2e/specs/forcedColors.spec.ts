import { expect, type Locator, type Page, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';
import { PAGE_ROUTES } from '../helpers/pageRoutes';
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

// 操作を名前で並べない。後から足した操作が検査から漏れるため
for (const path of PAGE_ROUTES) {
  test(`強制カラーモードで ${path} の操作へキーボードの焦点を移した場合、枠を出す`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(path);
    await waitForHydration(page);
    // Tab を押さずに focus() しない。キーボードで操作している間だけ、focus() で移した焦点が :focus-visible に当たるため
    await page.keyboard.press('Tab');

    const { count, unringed } = await page
      .getByRole('link')
      .or(page.getByRole('button'))
      .or(page.locator('summary'))
      .evaluateAll((elements) => {
        // 操作自身の枠だけを見ない。一覧の行は、操作の代わりに祖先が枠を出すため
        const countRings = (element: Element) => {
          let rings = 0;
          for (let node: Element | null = element, depth = 0; node && depth < 4; node = node.parentElement, depth++) {
            const { outlineStyle, outlineWidth } = getComputedStyle(node);
            if (outlineStyle !== 'none' && Number.parseFloat(outlineWidth) > 0) rings += 1;
          }

          return rings;
        };
        const unringed: string[] = [];
        let count = 0;
        // 最初の Tab の焦点を残さない。焦点の載った操作（スキップリンク）は、枠のある状態が基準になるため
        (document.activeElement as HTMLElement | null)?.blur();

        for (const element of elements) {
          const ringsAtRest = countRings(element);
          element.focus({ preventScroll: true });
          // 無効のボタンは数えない。焦点を受けないため
          if (document.activeElement !== element) continue;
          count += 1;
          if (!element.matches(':focus-visible') || countRings(element) <= ringsAtRest) {
            unringed.push(element.ariaLabel || element.textContent?.trim().slice(0, 20) || element.tagName);
          }
          element.blur();
        }

        return { count, unringed };
      });

    expect(count).toBeGreaterThan(0);
    expect(unringed).toEqual([]);
  });
}
