import { expect, type Page, test } from '@playwright/test';

type SurfaceSample = { top: number | null };
type SamplingWindow = Window & { surfaceTops?: Promise<SurfaceSample[]> };

const SAMPLING_MS = 400;

function getRow(page: Page, index: number) {
  return page.locator('ol:has(a[data-item-link]) > li').nth(index);
}

async function readRowTop(page: Page, index: number) {
  return getRow(page, index).evaluate((li) =>
    Math.round(li.getBoundingClientRect().top - (li.parentElement?.getBoundingClientRect().top ?? 0)),
  );
}

/** 追随の面（ol の ::after）の top を、描画のたびに SAMPLING_MS の間だけ記録し始める。面が出ていない間は null */
async function startRecordingSurface(page: Page) {
  await getRow(page, 0).evaluate((row, samplingMs) => {
    const list = row.parentElement;
    if (!list) {
      throw new Error('記事一覧が見つからない');
    }

    (window as SamplingWindow).surfaceTops = new Promise((resolve) => {
      const samples: SurfaceSample[] = [];
      const startedAt = performance.now();
      const sample = () => {
        const style = getComputedStyle(list, '::after');
        samples.push({ top: style.display === 'none' ? null : Math.round(Number.parseFloat(style.top)) });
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

async function readRecordedTops(page: Page) {
  const samples = await page.evaluate(() => (window as SamplingWindow).surfaceTops ?? Promise.resolve([]));

  return samples.flatMap(({ top }) => (top === null ? [] : [top]));
}

test.describe('追随の面', () => {
  // 設定の既定（reducedMotion: 'reduce'）で確かめない。遷移が止まり、動きの有無を見分けられないため
  test.use({ viewport: { width: 1280, height: 900 }, contextOptions: { reducedMotion: 'no-preference' } });

  test.beforeEach(async ({ page }) => {
    await page.goto('/archive');
    await getRow(page, 0).scrollIntoViewIfNeeded();
    await page.mouse.move(1, 1);
  });

  test('hover していない状態から行に hover した場合、面は先頭の行から滑らず、その行に現れる', async ({ page }) => {
    const target = await readRowTop(page, 3);

    await startRecordingSurface(page);
    await getRow(page, 3).hover();
    const tops = await readRecordedTops(page);

    expect(tops.length).toBeGreaterThan(0);
    expect(new Set(tops)).toEqual(new Set([target]));
  });

  test('隣の行へ hover を移した場合、面は行き過ぎずに移る', async ({ page }) => {
    await getRow(page, 3).hover();
    const from = await readRowTop(page, 3);
    const to = await readRowTop(page, 4);

    await startRecordingSurface(page);
    await getRow(page, 4).hover();
    const tops = await readRecordedTops(page);

    expect(tops.some((top) => top > from && top < to)).toBe(true);
    expect(Math.max(...tops)).toBe(to);
  });
});

for (const width of [390, 1280]) {
  test(`幅 ${width}px でタグ別ページの一覧を開いた場合、題名の 16px 下にタグを表示する`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/tags/CSS');
    const row = getRow(page, 0);

    const titleBottom = await row.getByRole('heading').evaluate((title) => title.getBoundingClientRect().bottom);
    const tagTop = await row.getByText('CSS', { exact: true }).evaluate((tag) => tag.getBoundingClientRect().top);

    expect(Math.round(tagTop - titleBottom)).toBe(16);
  });
}

test('タグ別ページの一覧を開いた場合、行のタグは面を持たず、隣のタグと 16px あける', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/tags/CSS');
  const tags = getRow(page, 0).getByText('CSS', { exact: true }).locator('xpath=..');

  const { backgrounds, gaps } = await tags.evaluate((list) => {
    const items = [...list.children];
    const boxes = items.map((item) => item.getBoundingClientRect());

    return {
      backgrounds: items.map((item) => getComputedStyle(item).backgroundColor),
      // 折り返して次の行に移ったタグどうしは測らない。横の間隔が無いため
      gaps: boxes
        .slice(1)
        .flatMap((box, index) => (box.top === boxes[index].top ? [Math.round(box.left - boxes[index].right)] : [])),
    };
  });

  expect(gaps.length).toBeGreaterThan(0);
  expect(new Set(gaps)).toEqual(new Set([16]));
  expect(new Set(backgrounds)).toEqual(new Set(['rgba(0, 0, 0, 0)']));
});
