import { expect, type Locator, type Page, test } from '@playwright/test';

// 横に長い行のあるコードブロックで始まる記事
const POST_WITH_CODE = '/20170420164222.html';
// 右下の角から内側へ離す距離。ブラウザがリサイズのつまみとして扱う範囲に入る値
const CORNER_OFFSET = 8;

async function openCodeBlock(page: Page) {
  await page.goto(POST_WITH_CODE);
  const codeBlock = page.locator('article pre').first();
  await codeBlock.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  return codeBlock;
}

async function getCorner(codeBlock: Locator) {
  const box = await codeBlock.boundingBox();
  if (!box) throw new Error('コードブロックが表示されていない');
  return { x: box.x + box.width - CORNER_OFFSET, y: box.y + box.height - CORNER_OFFSET, width: box.width };
}

test.describe('指で操作する画面', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('コードブロックの右下の角から上へ指を動かした場合、幅を変えずにページをスクロールする', async ({ page }) => {
    const codeBlock = await openCodeBlock(page);
    const { x, y, width } = await getCorner(codeBlock);
    const scrollYBefore = await page.evaluate(() => window.scrollY);
    // page.mouse で代用しない。mouse の入力はページをスクロールさせないため
    const cdp = await page.context().newCDPSession(page);

    await cdp.send('Input.synthesizeScrollGesture', { x, y, yDistance: -250, gestureSourceType: 'touch' });

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollYBefore);
    expect((await codeBlock.boundingBox())?.width).toBe(width);
  });
});

test('マウスでコードブロックの右下の角を左へドラッグした場合、幅を狭める', async ({ page }) => {
  const codeBlock = await openCodeBlock(page);
  const { x, y, width } = await getCorner(codeBlock);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 150, y, { steps: 10 });
  await page.mouse.up();

  await expect.poll(async () => (await codeBlock.boundingBox())?.width).toBeLessThan(width - 100);
});
