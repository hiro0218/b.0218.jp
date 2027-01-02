import { expect, type Locator, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';

const POST_PATH = '/202601241909.html';

async function readPanelSpec(panel: Locator, trigger: Locator) {
  const items = panel.getByRole('link');
  const [panelBox, triggerBox, firstBox, secondBox, surface, item] = await Promise.all([
    panel.boundingBox(),
    trigger.boundingBox(),
    items.nth(0).boundingBox(),
    items.nth(1).boundingBox(),
    panel.evaluate((element) => {
      const { backgroundColor, borderTopWidth, boxShadow, borderRadius, padding } = getComputedStyle(element);

      return { backgroundColor, borderTopWidth, boxShadow, borderRadius, padding };
    }),
    items.nth(0).evaluate((element) => {
      const { paddingInline, borderRadius } = getComputedStyle(element);

      return { paddingInline, borderRadius };
    }),
  ]);
  if (!panelBox || !triggerBox || !firstBox || !secondBox) throw new Error('パネルに項目が 2 つ以上無い');

  return {
    surface,
    item,
    gapFromTrigger: panelBox.y - (triggerBox.y + triggerBox.height),
    itemHeight: firstBox.height,
    itemGap: secondBox.y - (firstBox.y + firstBox.height),
  };
}

// 片方の値を期待値に書かない。両方を同じ値へ変えたときにも落ち、そろっているかを確かめられないため
test('モバイル幅の場合、記事の GitHub メニューは、ヘッダーの開いたナビと同じ面・影・角・余白・項目の大きさで出る', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(POST_PATH);
  await waitForHydration(page);

  const navTrigger = page.getByRole('button', { name: /^ナビゲーションを(開く|閉じる)$/ });
  const nav = page.getByRole('navigation', { name: 'ヘッダー' });
  await navTrigger.click();
  await expect(nav).toHaveCSS('opacity', '1');
  const navSpec = await readPanelSpec(nav, navTrigger);
  await page.keyboard.press('Escape');

  const menuTrigger = page.getByRole('button', { name: 'GitHub のメニューを開く' });
  await menuTrigger.scrollIntoViewIfNeeded();
  await menuTrigger.click();
  const menu = page.locator(`#${await menuTrigger.getAttribute('aria-controls')}`);
  await expect(menu).toHaveCSS('opacity', '1');
  const menuSpec = await readPanelSpec(menu, menuTrigger);

  expect(menuSpec).toEqual(navSpec);
});
