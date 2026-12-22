import { expect, type Locator, type Page, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';
import { openSearchDialogByTrigger } from '../helpers/searchDialog';

const MIN_SIZE = 44;

// ボタンを名前で並べない。あとから足したボタンを確かめられないため
function measureIconOnlyTargets(scope: Page | Locator) {
  return scope
    .getByRole('button')
    .or(scope.getByRole('link'))
    .evaluateAll((elements) =>
      elements
        .filter((element) => element.getElementsByTagName('svg').length > 0 && !element.textContent?.trim())
        .map((element) => {
          const { width, height } = element.getBoundingClientRect();

          return { name: element.ariaLabel, size: Math.min(width, height) };
        }),
    );
}

// 幅を 1 つにしない。ナビの開閉ボタンは、1024px 以上の画面に出ないため
for (const width of [900, 1280]) {
  test.describe(`マウスの画面（幅 ${width}px）`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const path of ['/202412020002.html', '/archive', '/tags/JavaScript/2']) {
      test(`${path} では、アイコンだけのボタンとリンクを ${MIN_SIZE}px 四方以上にする`, async ({ page }) => {
        await page.goto(path);

        const targets = await measureIconOnlyTargets(page);

        expect(targets).not.toEqual([]);
        expect(targets.filter(({ size }) => size < MIN_SIZE)).toEqual([]);
      });
    }

    test(`検索ダイアログを開いた場合、ダイアログの中のアイコンだけのボタンを ${MIN_SIZE}px 四方以上にする`, async ({
      page,
    }) => {
      await page.goto('/');
      const dialog = await openSearchDialogByTrigger(page);

      const targets = await measureIconOnlyTargets(dialog);

      expect(targets.map(({ name }) => name)).toContain('検索を閉じる');
      expect(targets.filter(({ size }) => size < MIN_SIZE)).toEqual([]);
    });

    test(`下へ読み進めてから上へ戻した場合、出てきたアイコンだけのボタンを ${MIN_SIZE}px 四方以上にする`, async ({
      page,
    }) => {
      await page.goto('/202606100222.html');
      await waitForHydration(page);
      const header = page.getByRole('banner');

      await page.evaluate(() => window.scrollTo(0, 2400));
      // 隠れるのを待たずに上へ戻さない。2 回のスクロールが 1 回にまとまり、上向きと判定されないため
      await expect(header).not.toBeInViewport();
      await page.evaluate(() => window.scrollTo(0, 2200));
      await expect(page.getByRole('button', { name: 'ページトップへ' })).toBeVisible();
      const targets = await measureIconOnlyTargets(page);

      expect(targets.map(({ name }) => name)).toContain('ページトップへ');
      expect(targets.filter(({ size }) => size < MIN_SIZE)).toEqual([]);
    });
  });
}
