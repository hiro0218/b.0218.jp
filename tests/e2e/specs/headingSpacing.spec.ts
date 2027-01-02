import { expect, type Page, test } from '@playwright/test';
import { PAGE_ROUTES } from '../helpers/pageRoutes';

/** 見出しの文字の箱から、上と下の隣の中身までの距離を測る。下の距離が上の距離以上の見出しを violations に返す */
async function measureHeadings(page: Page) {
  return page.locator('body *').evaluateAll((elements) => {
    const isShown = (element: Element) =>
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !element.closest('.sr-only');
    const contents = new Map<Element, { left: number; right: number; top: number; bottom: number }>();

    // 中身は、文字の行の箱・画像・面を持つ要素の縁にする（docs/design-system/spacing.md の測り方）
    for (const element of elements) {
      if (!isShown(element)) continue;
      const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
      if (width < 2 || height < 2) continue;
      const hasSurface =
        !element.matches('main, footer') && getComputedStyle(element).backgroundColor !== 'rgba(0, 0, 0, 0)';
      if (hasSurface || element.matches('img, svg, video, iframe')) {
        contents.set(element, { left, right, top, bottom });
        continue;
      }
      if (![...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()))
        continue;
      // インラインの要素の箱は行の高さを含まない。行の箱を持つ祖先で測る
      let block = element;
      while (block.parentElement && getComputedStyle(block).display === 'inline') block = block.parentElement;
      if (contents.has(block)) continue;
      const rect = block.getBoundingClientRect();
      const { paddingTop, paddingBottom } = getComputedStyle(block);
      contents.set(block, {
        left: rect.left,
        right: rect.right,
        top: rect.top + Number.parseFloat(paddingTop),
        bottom: rect.bottom - Number.parseFloat(paddingBottom),
      });
    }

    const rowLinks = elements.filter((element) => element.matches('a[data-item-link]'));
    const violations: string[] = [];
    let count = 0;

    for (const heading of elements.filter((element) => element.matches('main :is(h1, h2, h3, h4, h5, h6)'))) {
      // 一覧の行の題名は、節の見出しでなく行の中身なので除く
      if (!isShown(heading) || rowLinks.some((link) => heading.contains(link))) continue;
      // 記事本文で見出しが続くときの 2 つ目以降は、上下を同じ距離にする例外
      if (heading.matches('.post-content :is(h2, h3, h4, h5, h6) + *')) continue;
      const box = heading.getBoundingClientRect();
      const neighbors = [...contents]
        .filter(([element]) => !heading.contains(element) && !element.contains(heading))
        .map(([, content]) => content)
        .filter(({ left, right }) => right > box.left && left < box.right);
      // 位置は小数になる。1px までの重なりは、隣り合うものとして数える
      const above =
        box.top - Math.max(...neighbors.filter(({ bottom }) => bottom <= box.top + 1).map(({ bottom }) => bottom));
      const below =
        Math.min(...neighbors.filter(({ top }) => top >= box.bottom - 1).map(({ top }) => top)) - box.bottom;
      count += 1;
      if (!(above > below)) violations.push(`${heading.textContent?.trim()}: 上 ${above}px・下 ${below}px`);
    }

    return { count, violations };
  });
}

// 見出しを名前で並べず、ページ上の見出しを全部調べる。名前で並べると、後から足した見出しが検査から漏れるため
for (const width of [390, 1280]) {
  for (const path of PAGE_ROUTES) {
    test(`幅 ${width}px で ${path} を開いた場合、どの見出しも上の距離を下の距離より広くする`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);

      const { count, violations } = await measureHeadings(page);

      expect(count).toBeGreaterThan(0);
      expect(violations).toEqual([]);
    });
  }
}
