import { type Browser, expect, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';
import { PAGE_ROUTES } from '../helpers/pageRoutes';

// 480px は、共有ボタン 1 つの有無で、記事末尾の共有の行の折り返しが変わる幅。Web Share API に対応するブラウザとして開く
const CASES = [
  { width: 1280, canShare: false },
  { width: 390, canShare: false },
  { width: 480, canShare: true },
];

type Box = { key: string; top: number; height: number };

/** 文字を持つ要素の、文書の上端からの位置と高さ。同じ文字の要素が複数あるものは、描画どうしで対応づけられないので除く */
async function measureTextBlocks(
  browser: Browser,
  {
    path,
    baseURL,
    width,
    canShare,
    javaScriptEnabled,
  }: (typeof CASES)[number] & {
    path: string;
    baseURL: string | undefined;
    javaScriptEnabled: boolean;
  },
) {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled,
    reducedMotion: 'reduce',
    viewport: { width, height: 800 },
  });
  const page = await context.newPage();
  if (canShare) {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: () => Promise.resolve() });
    });
  }

  await page.goto(path);
  if (javaScriptEnabled) await waitForHydration(page);

  const boxes = await page
    .locator('h1, h2, h3, h4, h5, h6, p, li, pre, figure, table, summary, footer')
    .evaluateAll((elements) => {
      const boxes: Box[] = [];
      const counts = new Map<string, number>();

      for (const element of elements) {
        const text = element.textContent?.trim().slice(0, 40);
        const { top, height, width } = element.getBoundingClientRect();
        if (!text || height === 0 || width === 0) continue;
        const key = `${element.tagName.toLowerCase()}「${text}」`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
        boxes.push({ key, top: Math.round(top + window.scrollY), height: Math.round(height) });
      }

      return boxes.filter(({ key }) => counts.get(key) === 1);
    });
  await context.close();

  return new Map(boxes.map((box) => [box.key, box]));
}

// layout-shift（PerformanceObserver）で測らない。画面の外のずれと、中が空の要素のずれを数えないため。
// JavaScript を動かさない描画を基準にする。HTML に最初からある要素の位置を、後から差し込む処理と無関係に取れるため
for (const path of PAGE_ROUTES) {
  test(`${path} をハイドレーションした場合、HTML にある文字の要素の縦の位置と高さを変えない`, async ({
    browser,
    baseURL,
  }) => {
    for (const { width, canShare } of CASES) {
      const before = await measureTextBlocks(browser, { path, baseURL, width, canShare, javaScriptEnabled: false });
      const after = await measureTextBlocks(browser, { path, baseURL, width, canShare, javaScriptEnabled: true });

      const moved = [...before.values()].flatMap(({ key, top, height }) => {
        const hydrated = after.get(key);
        if (!hydrated || (hydrated.top === top && hydrated.height === height)) return [];

        return [`幅 ${width}px: ${key} 上端 ${top} → ${hydrated.top}、高さ ${height} → ${hydrated.height}`];
      });

      expect(before.size).toBeGreaterThan(0);
      expect(moved).toEqual([]);
    }
  });
}
