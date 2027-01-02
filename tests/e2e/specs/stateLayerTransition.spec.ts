import { expect, test } from '@playwright/test';
import { PAGE_ROUTES } from '../helpers/pageRoutes';

for (const route of PAGE_ROUTES) {
  // 動きを減らす設定と通常の設定で、transition の並びを別々に書く部品がある
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test(`${route} で、hover の面を重ねる要素は、面の色を遷移させる(prefers-reduced-motion: ${reducedMotion})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(route);

      const { layered, instant } = await page.locator('body *').evaluateAll((elements) => {
        // hover していない間の層。--state-layer-color の初期値（transparent）の gradient になる
        const restingLayer = 'linear-gradient(rgba(0, 0, 0, 0), rgba(0, 0, 0, 0))';
        const layeredElements = elements.filter((element) => {
          // 面を ::before に描く部品も数える。層の色は要素から継承するので、遷移は要素の側で確かめる
          const isLayered = [undefined, '::before'].some(
            (pseudo) => getComputedStyle(element, pseudo).backgroundImage === restingLayer,
          );

          // pointer-events: none の要素は数えない。hover できず、面が出ないため（ページ送りの現在地）
          return isLayered && getComputedStyle(element).pointerEvents !== 'none';
        });

        return {
          layered: layeredElements.length,
          instant: layeredElements
            .filter(
              (element) =>
                !getComputedStyle(element)
                  .transitionProperty.split(',')
                  .map((property) => property.trim())
                  .includes('--state-layer-color'),
            )
            .map((element) => element.outerHTML.slice(0, 120)),
        };
      });

      expect(layered, '層を持つ要素が 1 つも見つからない。層の書き方が変わり、検査が何も見ていない').toBeGreaterThan(0);
      expect(instant, 'transition の並びに var(--state-layer-transition) を足す').toEqual([]);
    });
  }
}

// ナビの項目で測らない。追随の面（followingSurface）が出る間、項目の層は透明のままになる
test('タグに hover した場合、面の色を遷移させる', async ({ page }) => {
  await page.goto('/tags');
  const link = page.getByRole('main').locator('a[href^="/tags/"]').first();

  // hover の直後の色を読んで比べない。遷移が短く、読む前に終わることがあるため
  await link.evaluate((element) => {
    element.addEventListener('transitionrun', (event) => {
      element.dataset.transitioned = (event as TransitionEvent).propertyName;
    });
  });
  await link.hover();

  await expect(link).toHaveAttribute('data-transitioned', '--state-layer-color');
});
