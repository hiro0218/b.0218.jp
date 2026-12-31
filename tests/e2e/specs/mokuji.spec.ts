import { expect, type Locator, type Page, test } from '@playwright/test';

// 見出しのある記事。2 列の幅で、目次を開いた状態にする
const POST_WITH_HEADINGS = '/202606100222.html';
const SAMPLING_MS = 800;

type HeightSample = { isOpen: boolean; height: number };
type SamplingWindow = Window & { tocHeights?: Promise<HeightSample[]> };

// 設定の既定（reducedMotion: 'reduce'）で確かめない。details の開閉の遷移が 0s になり、動きの有無を見分けられないため
test.use({
  viewport: { width: 1440, height: 900 },
  contextOptions: { reducedMotion: 'no-preference' },
});

function getTocDetails(page: Page) {
  return page.getByRole('navigation', { name: '目次' }).locator('details');
}

/** 目次の高さを描画のたびに記録し始める。記録は window.tocHeights で受け取る。startsAtOpen では、開いてから SAMPLING_MS の間まで記録する */
async function startRecordingHeights(details: Locator, { startsAtOpen }: { startsAtOpen: boolean }) {
  await details.evaluate(
    (element: HTMLDetailsElement, { samplingMs, startsAtOpen }) => {
      (window as SamplingWindow).tocHeights = new Promise((resolve) => {
        const samples: HeightSample[] = [];
        let startedAt: number | null = startsAtOpen ? null : performance.now();
        const sample = () => {
          samples.push({ isOpen: element.open, height: Math.round(element.getBoundingClientRect().height) });
          if (startedAt === null && element.open) startedAt = performance.now();
          if (startedAt !== null && performance.now() - startedAt > samplingMs) {
            resolve(samples);
            return;
          }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
    },
    { samplingMs: SAMPLING_MS, startsAtOpen },
  );
}

function readRecordedHeights(page: Page) {
  return page.evaluate(() => (window as SamplingWindow).tocHeights);
}

test('2 列の幅で記事を開いた場合、目次は伸びる動きなしで開いた状態で出る', async ({ page }) => {
  // 記録を始めるまで、目次を開くスクリプトを届けない。届けたまま記録を始めると、先に目次が開き、伸びる動きを取り逃がすことがあるため
  let releaseScripts = () => {};
  const scriptsReleased = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route('**/_next/static/**/*.js', async (route) => {
    await scriptsReleased;
    await route.continue();
  });

  await page.goto(POST_WITH_HEADINGS, { waitUntil: 'commit' });
  await startRecordingHeights(getTocDetails(page), { startsAtOpen: true });
  releaseScripts();
  const samples = await readRecordedHeights(page);

  expect(samples?.[0].isOpen).toBe(false);
  const openHeights = (samples ?? []).filter(({ isOpen }) => isOpen).map(({ height }) => height);
  expect(new Set(openHeights).size).toBe(1);
});

test('2 列の幅で目次の summary を押した場合、目次は動きながら閉じる', async ({ page }) => {
  await page.goto(POST_WITH_HEADINGS);
  const details = getTocDetails(page);
  await expect(details).toHaveAttribute('open');

  await startRecordingHeights(details, { startsAtOpen: false });
  await details.locator('summary').click();
  const samples = await readRecordedHeights(page);

  await expect(details).not.toHaveAttribute('open');
  expect(new Set((samples ?? []).map(({ height }) => height)).size).toBeGreaterThan(2);
});

test('列が 1 つの幅で目次を開いた場合、枠線のない面の中で、項目の文字を「目次」の文字の左にそろえる', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(POST_WITH_HEADINGS);
  const details = getTocDetails(page);
  // effect が終わる前に押さない。effect が開閉の初期値を決め直し、開いた目次が閉じるため
  await expect(details).toHaveAttribute('data-ready');
  await details.locator('summary').click();
  await expect(details).toHaveAttribute('open');

  const readTextLeft = (target: Locator) =>
    target.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);

      return Math.round(range.getBoundingClientRect().left);
    });
  const { backgroundColor, borderWidth } = await details.evaluate((element) => {
    const style = getComputedStyle(element);

    return { backgroundColor: style.backgroundColor, borderWidth: style.borderTopWidth };
  });
  const labelLeft = await readTextLeft(details.locator('summary'));
  const itemLeft = await readTextLeft(details.getByRole('link').first());

  expect(borderWidth).toBe('0px');
  expect(backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(itemLeft).toBe(labelLeft);
});

test('列が 1 つの幅で目次を開いた場合、項目から面の縁までを、左と下で同じにする', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(POST_WITH_HEADINGS);
  const details = getTocDetails(page);
  // effect が終わる前に押さない。effect が開閉の初期値を決め直し、開いた目次が閉じるため
  await expect(details).toHaveAttribute('data-ready');
  await details.locator('summary').click();
  await expect(details).toHaveAttribute('open');

  const links = details.getByRole('link');
  const readInsets = async () => {
    const surface = await details.boundingBox();
    const first = await links.first().boundingBox();
    const last = await links.last().boundingBox();
    if (!surface || !first || !last) {
      return null;
    }

    return {
      left: Math.round(first.x - surface.x),
      bottom: Math.round(surface.y + surface.height - (last.y + last.height)),
    };
  };

  // 開いた直後に測らない。開く動きの途中は、面の高さが足りないため
  await expect
    .poll(async () => {
      const insets = await readInsets();

      return insets && insets.bottom - insets.left;
    })
    .toBe(0);
});
