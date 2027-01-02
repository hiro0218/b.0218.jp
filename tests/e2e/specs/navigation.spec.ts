import { expect, type Page, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';

async function openHomeAtMobileWidth(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await waitForHydration(page);
}

// サーバーで描いたナビが、読み込み後もデスクトップ幅で押せることを確かめる。閉じたナビを inert にする条件を誤ると、デスクトップの常に見えている項目まで押せなくなる
test('デスクトップ幅の場合、ナビの項目を押すとそのページへ移動する', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('navigation', { name: 'ヘッダー' }).getByRole('link', { name: 'tags' }).click();

  await expect(page).toHaveURL(/\/tags$/);
});

// 縮めたあとの非表示だけを確かめない。閉じたパネルが現れて消えても、遷移が終われば通るため、display の遷移の開始を記録する。
// 利用者が閉じたときの記録も確かめる。記録の仕組みが壊れても、縮めた側の確認は通るため
test('モバイル幅で開いたあとデスクトップ幅から縮めた場合、閉じたナビを動かさずに隠す', async ({ page }) => {
  await openHomeAtMobileWidth(page);
  const nav = page.getByRole('navigation', { name: 'ヘッダー', includeHidden: true });
  const toggle = page.getByRole('button', { name: /^ナビゲーションを(開く|閉じる)$/, includeHidden: true });
  await toggle.click();
  await page.setViewportSize({ width: 1200, height: 844 });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await nav.evaluate((element) => {
    element.addEventListener('transitionrun', (event) => {
      if (event.target === element && (event as TransitionEvent).propertyName === 'display') {
        element.setAttribute('data-closing-motion', 'true');
      }
    });
  });

  await page.setViewportSize({ width: 800, height: 844 });
  // transitionrun は、次の描画を待ってから届く
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

  await expect(nav).toBeHidden();
  await expect(nav).not.toHaveAttribute('data-closing-motion');

  await toggle.click();
  await expect(nav).toBeVisible();
  await toggle.click();

  await expect(nav).toHaveAttribute('data-closing-motion', 'true');
});

// 本文の位置だけを確かめない。パネルが出ていなければ、何もしなくても通るため
test('モバイル幅でナビを開いた場合、本文を押し下げず、本文の上に重ねて出す', async ({ page }) => {
  await openHomeAtMobileWidth(page);
  const nav = page.getByRole('navigation', { name: 'ヘッダー' });
  const main = page.getByRole('main');
  const mainBoxBefore = await main.boundingBox();

  await page.getByRole('button', { name: 'ナビゲーションを開く' }).click();

  await expect(nav).toHaveCSS('opacity', '1');
  const [navBox, mainBox] = await Promise.all([nav.boundingBox(), main.boundingBox()]);
  expect(mainBox).toEqual(mainBoxBefore);
  expect((navBox?.y ?? 0) + (navBox?.height ?? 0)).toBeGreaterThan(mainBox?.y ?? Number.POSITIVE_INFINITY);
});

// hover の層では確かめない。ポインターが載っている間だけ出て、離れると消えるため
test('モバイル幅でナビを開いてポインターを離した場合、開閉ボタンに面を出したままにする', async ({ page }) => {
  await openHomeAtMobileWidth(page);
  const toggle = page.getByRole('button', { name: /^ナビゲーションを(開く|閉じる)$/ });
  const closedSurface = await toggle.evaluate((element) => getComputedStyle(element).backgroundColor);

  await toggle.click();
  await page.mouse.move(0, 400);

  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).not.toHaveCSS('background-color', closedSurface);
});
