import { expect, type Locator, type Page, test } from '@playwright/test';
import { scrollDownThenUp } from '../helpers/header';
import { waitForHydration } from '../helpers/hydration';

const POST = '/202606100222.html';

const CASES: { name: string; path: string; locate: (page: Page) => Locator; scroll?: boolean }[] = [
  {
    name: '共有のアイコンリンク',
    path: POST,
    locate: (page) => page.getByRole('link', { name: 'Xでポスト' }).first(),
  },
  {
    name: 'メニューのアイコンボタン',
    path: POST,
    locate: (page) => page.getByRole('button', { name: 'GitHub のメニューを開く' }),
  },
  {
    name: '「ページトップへ」のボタン',
    path: POST,
    locate: (page) => page.getByRole('button', { name: 'ページトップへ' }),
    scroll: true,
  },
  {
    name: '目次の項目',
    path: POST,
    locate: (page) => page.getByRole('navigation', { name: '目次' }).getByRole('link').first(),
  },
  {
    name: '年別チャートのマス',
    path: '/archive',
    locate: (page) =>
      page
        .getByRole('navigation', { name: /^年別アーカイブ/ })
        .getByRole('link')
        .first(),
  },
  {
    name: '404 の「トップへ戻る」',
    path: '/__definitely_not_a_page__',
    locate: (page) => page.getByRole('main').getByRole('link', { name: 'トップへ戻る' }),
  },
];

/** 要素自身の変形と、疑似要素で描く面の横の倍率。要素自身が変形すると、ラベルと押せる範囲も一緒に縮む */
function readScales(target: Locator) {
  return target.evaluate((element) => {
    const readScale = (pseudo?: string) => {
      const { transform } = getComputedStyle(element, pseudo);

      return transform === 'none' ? 1 : new DOMMatrix(transform).a;
    };

    return { element: readScale(), surface: readScale('::before') };
  });
}

async function press(page: Page, { path, locate, scroll }: (typeof CASES)[number]) {
  await page.goto(path);
  await waitForHydration(page);
  if (scroll) await scrollDownThenUp(page, 2400, 2200);
  const target = locate(page);

  await target.hover();
  await expect.poll(() => readScales(target)).toEqual({ element: 1, surface: 1 });
  await page.mouse.down();

  return target;
}

for (const testCase of CASES) {
  test(`${testCase.name}を押している場合、ラベルを縮めず、面だけを縮める`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    const target = await press(page, testCase);

    await expect.poll(async () => (await readScales(target)).surface).toBeLessThan(0.99);
    expect((await readScales(target)).element).toBe(1);
  });

  test(`動きを減らす設定で${testCase.name}を押している場合、面も縮めない`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });

    const target = await press(page, testCase);

    expect(await target.evaluate((element) => element.matches(':active'))).toBe(true);
    expect(await readScales(target)).toEqual({ element: 1, surface: 1 });
  });
}

// summary は縮みで確かめない。面を ::before に持たず、層の色（--state-layer-color）を変えるため
test('記事の折りたたみの summary を押している場合、層を押下の色にする', async ({ page }) => {
  const summary = await press(page, {
    name: '記事の折りたたみの summary',
    path: POST,
    locate: (post) => post.locator('.post-content details:not([open]) > summary').first(),
  });
  // 押下の色を期待値に書き写さず、変数から求める。色の濃さを変えても、変数を使っている限り通すため
  const pressedLayer = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('div'));
    probe.style.backgroundImage = 'linear-gradient(var(--state-layer-active-color), var(--state-layer-active-color))';
    const { backgroundImage } = getComputedStyle(probe);
    probe.remove();

    return backgroundImage;
  });

  await expect(summary).toHaveCSS('background-image', pressedLayer);
});
