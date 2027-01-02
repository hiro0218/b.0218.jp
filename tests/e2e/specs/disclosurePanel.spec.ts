import { expect, type Locator, type Page, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';

type PanelSample = { isShown: boolean; opacity: number; scale: number };
type SamplingWindow = Window & { panelSamples?: PanelSample[] };

// 0.15 秒の動きを 1.5 秒に延ばす。元の長さでは、途中の値を読む前に終わることがあるため
const PLAYBACK_RATE = 0.1;
const MID_OPACITY = { min: 0.2, max: 0.9 };
// 途中で逆向きにしたとき、1 回の描画で変わってよい不透明度の差
const MAX_JUMP = 0.3;
// 幅から求める倍率の誤差。offsetWidth は整数に丸められるため
const SCALE_TOLERANCE = 0.005;

const POST_DROPDOWN = {
  name: '記事のドロップダウン',
  path: '/20170420164222.html',
  getPanel: (page: Page) => page.locator('aside [data-expanded]'),
  getTrigger: (page: Page) => page.getByRole('button', { name: 'GitHub のメニューを開く' }),
};

const PANELS = [
  {
    name: 'モバイル幅のナビ',
    path: '/',
    getPanel: (page: Page) => page.getByRole('navigation', { name: 'ヘッダー', includeHidden: true }),
    getTrigger: (page: Page) => page.getByRole('button', { name: /^ナビゲーションを(開く|閉じる)$/ }),
  },
  POST_DROPDOWN,
];

async function slowDownMotion(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Animation.enable');
  await session.send('Animation.setPlaybackRate', { playbackRate: PLAYBACK_RATE });
}

/** パネルの表示・不透明度・大きさを、描画のたびに記録し始める */
async function startRecordingPanel(panel: Locator) {
  await panel.evaluate((element) => {
    const samples: PanelSample[] = [];
    (window as SamplingWindow).panelSamples = samples;
    const sample = () => {
      const { display, opacity } = getComputedStyle(element);
      samples.push({
        isShown: display !== 'none',
        opacity: Number(opacity),
        scale: element.getBoundingClientRect().width / (element as HTMLElement).offsetWidth,
      });
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
}

async function readShownSamples(page: Page) {
  const samples = await page.evaluate(() => (window as SamplingWindow).panelSamples ?? []);
  return samples.filter(({ isShown }) => isShown);
}

function readOpacity(panel: Locator) {
  return panel.evaluate((element) => Number(getComputedStyle(element).opacity));
}

function isPartlyFaded({ opacity }: PanelSample) {
  return opacity > MID_OPACITY.min && opacity < MID_OPACITY.max;
}

function isPartlyScaled({ scale }: PanelSample) {
  return scale > 0.95 + SCALE_TOLERANCE && scale < 1 - SCALE_TOLERANCE;
}

for (const { name, path, getPanel, getTrigger } of PANELS) {
  test.describe(name, () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test.describe('動きを減らさない設定', () => {
      test.use({ contextOptions: { reducedMotion: 'no-preference' } });

      test('開いた場合、薄く小さい姿から途切れずに現れる', async ({ page }) => {
        await page.goto(path);
        await waitForHydration(page);
        await slowDownMotion(page);
        const panel = getPanel(page);
        await startRecordingPanel(panel);

        await getTrigger(page).click();
        await expect(panel).toHaveCSS('opacity', '1');
        const samples = await readShownSamples(page);

        expect(samples[0]?.opacity).toBeLessThan(MID_OPACITY.max);
        expect(samples[0]?.scale).toBeLessThan(1 - SCALE_TOLERANCE);
        expect(samples.some(isPartlyFaded)).toBe(true);
        expect(samples.some(isPartlyScaled)).toBe(true);
      });

      test('閉じた場合、薄く小さくなり終わるまで表示を保ってから消える', async ({ page }) => {
        await page.goto(path);
        await waitForHydration(page);
        const panel = getPanel(page);
        await getTrigger(page).click();
        await expect(panel).toHaveCSS('opacity', '1');
        await slowDownMotion(page);
        await startRecordingPanel(panel);

        await getTrigger(page).click();
        await expect(panel).toBeHidden();
        const samples = await readShownSamples(page);

        expect(samples.some(isPartlyFaded)).toBe(true);
        expect(samples.some(isPartlyScaled)).toBe(true);
      });

      test('開く途中で閉じた場合、開き切った姿へ跳ばずにその場から消える', async ({ page }) => {
        await page.goto(path);
        await waitForHydration(page);
        await slowDownMotion(page);
        const panel = getPanel(page);
        await getTrigger(page).click();
        await expect.poll(() => readOpacity(panel), { intervals: [16] }).toBeGreaterThan(MID_OPACITY.min);
        await startRecordingPanel(panel);

        await getTrigger(page).click();
        await expect(panel).toBeHidden();
        const samples = await readShownSamples(page);
        const jumps = samples.slice(1).map(({ opacity }, index) => Math.abs(opacity - (samples[index]?.opacity ?? 0)));

        expect(samples.some(isPartlyFaded)).toBe(true);
        expect(Math.max(...jumps)).toBeLessThan(MAX_JUMP);
      });
    });

    // 閉じる途中の項目へ焦点が入らないことでは確かめない。Chromium は inert が無くても焦点を入れず、付け忘れに気づけないため（WebKit は入れる）
    test('閉じたパネルから inert を外した場合、隠さずに見せて付け忘れに気づかせる', async ({ page }) => {
      await page.goto(path);
      await waitForHydration(page);
      const panel = getPanel(page);
      await getTrigger(page).click();
      await getTrigger(page).click();
      await expect(panel).toBeHidden();

      await panel.evaluate((element) => element.removeAttribute('inert'));

      await expect(panel).toBeVisible();
    });

    test('動きを減らす設定で開閉した場合、大きさを変えず、濃淡だけを変える', async ({ page }) => {
      await page.goto(path);
      await waitForHydration(page);
      await slowDownMotion(page);
      const panel = getPanel(page);
      await startRecordingPanel(panel);

      await getTrigger(page).click();
      await expect(panel).toHaveCSS('opacity', '1');
      await getTrigger(page).click();
      await expect(panel).toBeHidden();
      const samples = await readShownSamples(page);

      expect(samples.some(isPartlyFaded)).toBe(true);
      expect(samples.filter(({ scale }) => Math.abs(scale - 1) > SCALE_TOLERANCE)).toEqual([]);
    });
  });
}

test.describe('JavaScript が動く前', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test('モバイル幅でページを開いた場合、ナビを一瞬も見せずに隠しておく', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('navigation', { name: 'ヘッダー', includeHidden: true })).toBeHidden();
  });
});

// 反転（position-try-fallbacks）に頼って左端をそろえない。Firefox は、開くときに反転した要素の @starting-style が効かず、濃淡が出ないため。
// CI は Chromium だけなので、濃淡そのものではなく、反転を外しても位置が変わらないことを確かめる
test('記事のドロップダウンを開いた場合、反転を使わずにボタンの左端へそろえる', async ({ page }) => {
  await page.goto(POST_DROPDOWN.path);
  await waitForHydration(page);
  const panel = POST_DROPDOWN.getPanel(page);
  const trigger = POST_DROPDOWN.getTrigger(page);
  await page.addStyleTag({ content: '[data-expanded] { position-try-fallbacks: none !important; }' });

  await trigger.click();

  const panelBox = await panel.boundingBox();
  const triggerBox = await trigger.boundingBox();
  expect(panelBox?.x).toBeCloseTo(triggerBox?.x ?? Number.NaN, 0);
});

test('記事のドロップダウンを開いてボタンと同じ行の空いた所を押した場合、メニューを閉じる', async ({ page }) => {
  await page.goto(POST_DROPDOWN.path);
  await waitForHydration(page);
  const panel = POST_DROPDOWN.getPanel(page);
  const trigger = POST_DROPDOWN.getTrigger(page);
  await trigger.click();
  await expect(panel).toBeVisible();
  const triggerBox = await trigger.boundingBox();
  if (!triggerBox) {
    throw new Error('GitHub のボタンの位置を取れない');
  }

  await page.mouse.click(triggerBox.x + triggerBox.width * 3, triggerBox.y + triggerBox.height / 2);

  await expect(panel).toBeHidden();
});
