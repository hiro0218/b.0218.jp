import { expect, type Locator, type Page, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';

type SurfaceSample = { left: number; isShown: boolean };
type SamplingWindow = Window & { surfaceSamples?: Promise<SurfaceSample[]> };

const SAMPLING_MS = 800;
const HEADER = 'ヘッダー';
const NAV_NAMES = [HEADER, 'フッターナビゲーション'];

function getNav(page: Page, name: string) {
  return page.getByRole('navigation', { name });
}

/** 追随の面（nav の ::after）の位置と表示を、描画のたびに SAMPLING_MS の間だけ記録し始める */
async function startRecordingSurface(nav: Locator) {
  await nav.evaluate((element, samplingMs) => {
    (window as SamplingWindow).surfaceSamples = new Promise((resolve) => {
      const samples: SurfaceSample[] = [];
      const startedAt = performance.now();
      const sample = () => {
        const style = getComputedStyle(element, '::after');
        samples.push({ left: Math.round(Number.parseFloat(style.left)), isShown: style.display !== 'none' });
        if (performance.now() - startedAt > samplingMs) {
          resolve(samples);
          return;
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
  }, SAMPLING_MS);
}

function readRecordedSamples(page: Page) {
  return page.evaluate(() => (window as SamplingWindow).surfaceSamples ?? Promise.resolve([]));
}

function readItemLeft(item: Locator) {
  return item.evaluate((element) => (element as HTMLElement).offsetLeft);
}

function readSurfaceDisplay(nav: Locator) {
  return nav.evaluate((element) => getComputedStyle(element, '::after').display);
}

// page.mouse.down() と、指を置いたままの Input.dispatchTouchEvent にしない。
// 前者は :hover も付いて :active の指定が無くても面が出る。後者は :active が付かない
async function forceActive(target: Locator) {
  const session = await target.page().context().newCDPSession(target.page());
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  await target.evaluate((element) => element.setAttribute('data-e2e-active', ''));
  const { root } = await session.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-e2e-active]' });
  await session.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active'] });
}

for (const name of NAV_NAMES) {
  test.describe(`${name}の追随の面`, () => {
    // 設定の既定（reducedMotion: 'reduce'）で確かめない。遷移が止まり、動きの有無を見分けられないため
    test.use({ contextOptions: { reducedMotion: 'no-preference' } });

    test('隣の項目へポインターを少しずつ移した場合、面は途切れずに滑って移る', async ({ page }) => {
      await page.goto('/');
      const nav = getNav(page, name);
      const fromItem = nav.getByRole('link', { name: 'tags' });
      const toItem = nav.getByRole('link', { name: 'popular' });
      await fromItem.scrollIntoViewIfNeeded();
      const from = await fromItem.boundingBox();
      const to = await toItem.boundingBox();
      if (!from || !to) throw new Error('ナビの項目が画面に無い');
      const fromLeft = await readItemLeft(fromItem);
      const toLeft = await readItemLeft(toItem);
      const y = from.y + from.height / 2;
      await page.mouse.move(from.x + from.width - 2, y);
      await expect.poll(() => readSurfaceDisplay(nav)).toBe('block');

      await startRecordingSurface(nav);
      // 一度に移さない。項目の間の隙間を通らず、途切れを見分けられないため
      for (let x = from.x + from.width - 2; x <= to.x + 2; x++) await page.mouse.move(x, y);
      const samples = await readRecordedSamples(page);

      expect(samples.length).toBeGreaterThan(0);
      expect(samples.filter(({ isShown }) => !isShown)).toEqual([]);
      expect(samples.some(({ left }) => left > fromLeft && left < toLeft)).toBe(true);
      expect(samples.at(-1)?.left).toBe(toLeft);
    });
  });

  test(`${name}の項目に hover した場合、項目自身は面を重ねて描かない`, async ({ page }) => {
    await page.goto('/');
    const nav = getNav(page, name);
    const item = nav.getByRole('link', { name: 'tags' });

    await item.hover();

    await expect.poll(() => readSurfaceDisplay(nav)).toBe('block');
    await expect(item).toHaveCSS('background-image', 'none');
  });
}

test.describe('タッチだけの端末', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 412, height: 839 } });

  test('開いたナビの項目が押されている場合、面が出る', async ({ page }) => {
    await page.goto('/');
    await waitForHydration(page);
    await page.getByRole('button', { name: 'ナビゲーションを開く' }).tap();
    const nav = getNav(page, HEADER);

    await forceActive(nav.getByRole('link', { name: 'tags' }));

    await expect.poll(() => readSurfaceDisplay(nav)).toBe('block');
  });
});
