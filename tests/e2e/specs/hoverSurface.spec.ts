import { expect, type Locator, type Page, test } from '@playwright/test';
import { blockExternalRequests } from '../helpers/externalRequests';

const POST = '/202606100222.html';

const CASES: { name: string; path: string; locate: (page: Page) => Locator; clicks: number }[] = [
  {
    name: '「すべて見る」のリンク',
    path: '/',
    locate: (page) => page.getByRole('link', { name: 'すべて見る' }).first(),
    clicks: 1,
  },
  {
    name: '共有のアイコンリンク',
    path: POST,
    locate: (page) => page.getByRole('link', { name: 'Xでポスト' }).first(),
    clicks: 1,
  },
  {
    // 2 回押して閉じる。メニューを開いている間は、面を出したままにするため
    name: 'メニューのアイコンボタン',
    path: POST,
    locate: (page) => page.getByRole('button', { name: 'GitHub のメニューを開く' }),
    clicks: 2,
  },
];

function readSurfaceOpacity(target: Locator) {
  return target.evaluate((element) => getComputedStyle(element, '::before').opacity);
}

// 移動と新しいタブを止め、押した後の同じ画面で面を確かめる
function preventLinkNavigation(page: Page) {
  return page.evaluate(() => {
    window.addEventListener(
      'click',
      (event) => event.target instanceof Element && event.target.closest('a') && event.preventDefault(),
      true,
    );
  });
}

// 外部の通信を許さない。操作の途中で広告や publisher.js のボタンが差し込まれると、押す位置と Tab の移動先が変わるため
test.beforeEach(({ page }) => blockExternalRequests(page));

for (const { name, path, locate, clicks } of CASES) {
  test(`${name}をクリックしてポインターを離した場合、ホバーの面は残らない`, async ({ page }) => {
    await page.goto(path);
    await preventLinkNavigation(page);
    const target = locate(page);

    for (let count = 0; count < clicks; count++) await target.click();
    await expect.poll(() => readSurfaceOpacity(target)).toBe('1');
    await page.mouse.move(1, 400);

    await expect.poll(() => readSurfaceOpacity(target)).toBe('0');
  });

  test(`${name}へ Tab で焦点を移した場合、ホバーの面が出る`, async ({ page }) => {
    await page.goto(path);
    const target = locate(page);

    await target.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');

    await expect(target).toBeFocused();
    await expect.poll(() => readSurfaceOpacity(target)).toBe('1');
  });
}

test.describe('タッチだけの端末', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 412, height: 839 } });

  // メニューのボタンは含めない。押して離すとメニューが開き、面が残るのが正しいため
  for (const { name, path, locate } of CASES.filter(({ clicks }) => clicks === 1)) {
    test(`${name}を押して離した場合、押している間だけ面が出る`, async ({ page }) => {
      await page.goto(path);
      // hover が効く環境では、ポインターを重ねただけで面が出て、押下の指定が無くても通る
      expect(await page.evaluate(() => window.matchMedia('(any-hover: hover)').matches)).toBe(false);
      await preventLinkNavigation(page);
      const target = locate(page);

      // 指を置いたままの Input.dispatchTouchEvent にしない。:active が付かないため
      await target.hover();
      await page.mouse.down();
      await expect.poll(() => readSurfaceOpacity(target)).toBe('1');
      await page.mouse.up();

      await target.tap();
      await expect.poll(() => readSurfaceOpacity(target)).toBe('0');
    });
  }
});
