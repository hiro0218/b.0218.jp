import { expect, type Locator, type Page, test } from '@playwright/test';
import { swipe } from '../helpers/touch';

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

function getCopyButton(page: Page) {
  return page.locator('article [data-slot="copy-button"]').first();
}

// 遷移の終わりを待って読む。始まった直後は、変わる前の値が読めるため
function readSettledStyle(target: Locator, property: 'opacity' | 'background-image') {
  return target.evaluate(async (element, name) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished));
    return getComputedStyle(element).getPropertyValue(name);
  }, property);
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
    await swipe(page, { x, y }, { x, y: y - 250 });

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollYBefore);
    expect((await codeBlock.boundingBox())?.width).toBe(width);
  });

  test('コピーのボタンをタップした場合、指を離した後に面を残さない', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openCodeBlock(page);
    const button = getCopyButton(page);

    await button.tap();
    await expect(button).toHaveAccessibleName('コピーしました');

    // 1 回だけ読まない。指を離した直後は、押下の面が残るため
    await expect
      .poll(() => readSettledStyle(button, 'background-image'))
      .toBe('linear-gradient(rgba(0, 0, 0, 0), rgba(0, 0, 0, 0))');
  });
});

test('コピーした直後にポインターを外へ出した場合、結果を出している間だけボタンを残す', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openCodeBlock(page);
  const button = getCopyButton(page);

  await button.click();
  await expect(button).toHaveAccessibleName('コピーしました');
  await page.mouse.move(1, 400);

  expect(await readSettledStyle(button, 'opacity')).toBe('1');
  await expect(button).toHaveAccessibleName('コードをコピー');
  await expect(button).toHaveCSS('opacity', '0');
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
