import { expect, type Locator, type Page, test } from '@playwright/test';
import { openSearchDialogByTrigger } from '../helpers/searchDialog';

const MIN_SIZE = 44;

// 44px 四方に満たなくてよい操作と、その下限。操作を名前で並べず、満たなくてよいものだけを並べる。
// ここに無い操作は、足した時点で 44px 四方を求める（値の理由は DESIGN.md の「押せる大きさは 2 段」にある）
const SMALLER_TARGETS = [
  // 記事冒頭のタグ
  { selector: 'article header a[href^="/tags/"]', width: 32, height: 32 },
  // 注釈の「戻る」
  { selector: '[data-footnote-backref]', width: 24, height: 24 },
  // 見出しの「#」。見出しの行の中にあり、幅は 1 文字分しか取れない
  { selector: '[data-mokuji-anchor]', width: 24, height: MIN_SIZE },
  // 記事の本文のリンクのうち、文の中に無いもの（リンクだけのリスト項目など）。本文は記事ごとに書かれ、部品の側で大きさを決められないので、WCAG 2.5.8 の下限だけを求める。
  // この行を上の 2 つより前に置かない。先に当たった行の下限を使うので、注釈の「戻る」と見出しの「#」の下限が効かなくなる
  { selector: '.post-content a', width: 24, height: 24 },
];

// 一覧の行は、題名のリンクの擬似要素が行全体を覆う。リンクの箱（題名の文字）でなく、行の箱を測る
const ROW_LINK = { link: '[data-item-link]', row: 'li' };

/** タッチで押す操作のうち、下限に満たないもの。文の中のリンクは数えない（WCAG 2.5.8 の inline の例外） */
function measureSmallTargets(scope: Page | Locator) {
  return scope
    .getByRole('link')
    .or(scope.getByRole('button'))
    .or(scope.locator('summary'))
    .evaluateAll(
      (elements, { minSize, smallerTargets, rowLink }) => {
        const isInSentence = (element: Element) => {
          if (getComputedStyle(element).display !== 'inline') {
            return false;
          }

          let block = element.parentElement;
          while (block && getComputedStyle(block).display === 'inline') {
            block = block.parentElement;
          }

          return (block?.textContent?.trim().length ?? 0) > (element.textContent?.trim().length ?? 0);
        };

        const targets = elements
          .map((element) => {
            const measured = element.matches(rowLink.link) ? (element.closest(rowLink.row) ?? element) : element;
            const { width, height } = measured.getBoundingClientRect();

            return { element, width: Math.round(width), height: Math.round(height) };
          })
          // 1px 四方の要素は数えない。焦点が来るまで隠している「メインコンテンツへスキップ」のため
          .filter(({ element, width, height }) => width > 1 && height > 1 && !isInSentence(element));

        const small = targets.flatMap(({ element, width, height }) => {
          const min = smallerTargets.find(({ selector }) => element.matches(selector)) ?? {
            width: minSize,
            height: minSize,
          };
          if (width >= min.width && height >= min.height) {
            return [];
          }

          return [`${element.ariaLabel ?? element.textContent?.trim().slice(0, 20)}（${width}×${height}）`];
        });

        return { count: targets.length, small };
      },
      { minSize: MIN_SIZE, smallerTargets: SMALLER_TARGETS, rowLink: ROW_LINK },
    );
}

test.describe('タッチだけの端末', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });

  for (const path of [
    '/',
    '/202412020002.html',
    '/202606100222.html',
    '/archive',
    '/tags',
    '/tags/JavaScript/2',
    '/popular',
    '/about',
    '/__definitely_not_a_page__',
  ]) {
    test(`${path} を開いた場合、文の外にあるリンクとボタンを ${MIN_SIZE}px 四方以上にする`, async ({ page }) => {
      await page.goto(path);

      const { count, small } = await measureSmallTargets(page);

      expect(count).toBeGreaterThan(0);
      expect(small).toEqual([]);
    });
  }

  test(`目次を開いた場合、目次の項目を ${MIN_SIZE}px 四方以上にする`, async ({ page }) => {
    await page.goto('/202606100222.html');
    const details = page.getByRole('navigation', { name: '目次' }).locator('details');
    // effect が終わる前に押さない。effect が開閉の初期値を決め直し、開いた目次が閉じるため
    await expect(details).toHaveAttribute('data-ready');
    await details.locator('summary').click();
    await expect(details).toHaveAttribute('open');

    const { count, small } = await measureSmallTargets(details);

    expect(count).toBeGreaterThan(1);
    expect(small).toEqual([]);
  });

  test(`検索ダイアログを開いた場合、ダイアログの中のリンクとボタンを ${MIN_SIZE}px 四方以上にする`, async ({
    page,
  }) => {
    await page.goto('/');
    const dialog = await openSearchDialogByTrigger(page);

    const { count, small } = await measureSmallTargets(dialog);

    expect(count).toBeGreaterThan(0);
    expect(small).toEqual([]);
  });
});
