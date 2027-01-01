import { expect, test } from '@playwright/test';
import { scrollDownThenUp } from '../helpers/header';
import { waitForHydration } from '../helpers/hydration';

// 半透明の面は、本文に重なると下の文字が透け、アイコンと重なって読めなくなる
test('下へ読み進めてから上へ戻した場合、「ページトップへ」のボタンの面を不透明にする', async ({ page }) => {
  await page.goto('/202606100222.html');
  await waitForHydration(page);

  await scrollDownThenUp(page, 2400, 2200);

  const button = page.getByRole('button', { name: 'ページトップへ' });
  await expect(button).toBeVisible();
  // 不透明な色の計算値は rgb()、半透明は rgba() になる
  await expect(button).toHaveCSS('background-color', /^rgb\(/, { pseudo: 'before' });
});
