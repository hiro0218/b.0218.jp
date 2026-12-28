import { expect, test } from '@playwright/test';

// 関連記事・最新記事のカードが 3 区画並ぶ記事
const POST_PATH = '/202612020000.html';
// 末尾へ移動してから、描画を省いていたカードが描かれ終わるまでに十分なフレーム数（約 1 秒）
const FRAMES_AFTER_SCROLL = 60;

test('記事の末尾へ一気に移動した場合、末尾の記事一覧を動かさずに表示する', async ({ page }) => {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1[:/])/, (route) => route.abort());
  await page.goto(POST_PATH, { waitUntil: 'load' });
  await expect(page.getByRole('heading', { name: '関連記事' })).toBeAttached();

  const shifts = await page.evaluate(async (frames) => {
    const values: number[] = [];
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if ('value' in entry && typeof entry.value === 'number' && 'hadRecentInput' in entry && !entry.hadRecentInput) {
          values.push(entry.value);
        }
      }
    });
    observer.observe({ type: 'layout-shift' });

    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    for (let frame = 0; frame < frames; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    observer.disconnect();

    return values;
  }, FRAMES_AFTER_SCROLL);

  expect(shifts, '末尾へ移動したあとのレイアウトシフト').toEqual([]);
});
