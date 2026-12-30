import { expect, test } from '@playwright/test';
import { blockExternalRequests } from '../helpers/externalRequests';

// JavaScript を動かさない。動かすと、描画のあとに差し込まれる要素と、HTML に最初からある要素を区別できないため
test.use({ javaScriptEnabled: false });

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto('/');
});

test('HOME を開いた場合、外部のスクリプトを先読みせず、初回描画と回線を取り合わない', async ({ page }) => {
  const hrefs = await page
    .locator('link[rel="preload"][as="script"][href^="http"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));

  // gtag.js は除く。GoogleAnalytics（@next/third-parties）が読み込む時期を props で変えられず、計測 ID のあるビルドでは必ず出るため
  const unexpected = hrefs.filter((href) => URL.parse(href)?.hostname !== 'www.googletagmanager.com');
  expect(unexpected).toEqual([]);
});

// ブラウザで描き直す Suspense は、HTML に template を残す。React がそれを body から取り除くと、全要素のスタイルが計算し直される
test('HOME を開いた場合、ブラウザで描き直す Suspense を body の直下に置かない', async ({ page }) => {
  await expect(page.locator('body > template')).toHaveCount(0);
});

test('HOME を開いた場合、CSS を別のファイルとして取得せず、HTML だけでスタイルを適用する', async ({ page }) => {
  await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(0);
  await expect(page.locator('.skip-link')).toHaveCSS('position', 'absolute');
});
