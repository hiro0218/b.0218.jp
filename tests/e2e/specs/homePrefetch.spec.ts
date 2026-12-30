import { expect, test } from '@playwright/test';
import { blockExternalRequests } from '../helpers/externalRequests';

// 本文の表示だけを確かめない。HTML を RSC として受け取っても、遷移が止まるのは一部の記事だけで、先頭の記事が入れ替わると通ってしまうため
test('HOME で記事の先読みが終わったあと記事のリンクを押した場合、記事の本文を表示する', async ({ page }) => {
  await blockExternalRequests(page);
  // goto のあとに waitForResponse で待たない。先読みが先に終わっていると、届かない応答を待ち続けるため
  const rscResponses: { pathname: string; isHtml: boolean }[] = [];
  page.on('response', (response) => {
    if (response.request().headers()['rsc'] !== '1') {
      return;
    }

    rscResponses.push({
      pathname: new URL(response.url()).pathname,
      isHtml: (response.headers()['content-type'] ?? '').startsWith('text/html'),
    });
  });
  await page.goto('/');
  const link = page.locator('[data-item-link]').first();
  const href = await link.getAttribute('href');
  if (!href) throw new Error('HOME の記事リンクに href が無い');
  await link.scrollIntoViewIfNeeded();
  await expect.poll(() => rscResponses.some(({ pathname }) => pathname.startsWith(href))).toBe(true);

  await link.click();

  await expect(page).toHaveURL(href);
  await expect(page.locator('.e-content')).toBeVisible();
  expect(rscResponses.filter(({ isHtml }) => isHtml)).toEqual([]);
});
