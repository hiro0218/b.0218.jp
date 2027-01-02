import { expect, type Locator, type Page, test } from '@playwright/test';
import { waitForHydration } from '../helpers/hydration';
import {
  getSearchInput,
  openSearchDialogByTrigger,
  openSearchDialogWith,
  SEARCH_DIALOG_NAME,
} from '../helpers/searchDialog';

const POST_URL = /\.html$/;
const DIALOG_DESCRIPTION = '記事タイトルまたはタグから検索できます';

// body を違反にしない。モーダルの外へ焦点が出ると、ブラウザの UI へ移り、文書の焦点は body になるため
const FOCUS_OUTSIDE_DIALOG = ':focus:not(body, dialog[open], dialog[open] *)';

test('/ キーを押した場合、検索ダイアログを開き、入力欄に焦点を置く', async ({ page }) => {
  await page.goto('/');

  const dialog = await openSearchDialogWith(page, () => page.keyboard.press('/'));

  await expect(dialog).toHaveAccessibleDescription(DIALOG_DESCRIPTION);
  await expect(getSearchInput(dialog)).toBeFocused();
});

// 入力欄の外の Esc は keydown が届かず、ブラウザの cancel で閉じる。cancel をブラウザの既定のままにすると、ダイアログだけが閉じて開閉の状態が残り、開き直せない
test('入力欄の外で Esc を押した場合も、検索ダイアログを閉じ、開き直せる', async ({ page }) => {
  await page.goto('/');
  const dialog = await openSearchDialogByTrigger(page);
  await dialog.getByRole('button', { name: '検索を閉じる' }).focus();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: SEARCH_DIALOG_NAME }).click();
  await expect(dialog).toBeVisible();
});

// 高さを既定のままにしない。低い画面でだけ、showModal() の既定の焦点が入力欄でなくなりうる(SearchDialog.tsx の useLayoutEffect のコメント)
test('画面が低い場合も、検索ダイアログを開いたとき入力欄に焦点を置く', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 300 });
  await page.goto('/');

  const dialog = await openSearchDialogByTrigger(page);

  await expect(getSearchInput(dialog)).toBeFocused();
});

test('ダイアログの外(背景)を押した場合、検索ダイアログを閉じる', async ({ page }) => {
  await page.goto('/');
  const dialog = await openSearchDialogByTrigger(page);

  await page.mouse.click(5, 5);

  await expect(dialog).toBeHidden();
});

// 背面のスクロール止めは、ダイアログ側ではなく base/index.css の body:has(dialog[open]) が担う
test('検索ダイアログを開いている間、背面のページをスクロールさせない', async ({ page }) => {
  await page.goto('/');
  await openSearchDialogByTrigger(page);

  await expect(page.locator('body')).toHaveCSS('overflow', 'clip');
});

// 行を見える位置へ動かす処理は、CSS の scroll-padding・scroll-margin に頼り、jsdom のテストはスタブで通る
test('結果が一覧の高さを超える場合、End で選んだ行は、一覧の見える範囲に入る', async ({ page }) => {
  await page.goto('/');
  const dialog = await openSearchDialogByTrigger(page);
  await getSearchInput(dialog).fill('CSS');
  await expect(dialog.getByRole('status')).toContainText('件の検索結果');

  await page.keyboard.press('End');

  await expect(dialog.getByRole('option', { selected: true })).toBeInViewport({ ratio: 1 });
});

// 幅を広いままにしない。語が 1 行に収まり、折り返しも横のスクロールも起きないため
test('最近の検索の語が幅に収まらない場合、スクロールバーを出さずに 1 行に並べ、↓ で選んだ語を見える範囲に入れる', async ({
  page,
}) => {
  const queries = Array.from({ length: 5 }, (_, index) => `長い検索キーワード${index + 1}`);
  await page.addInitScript((stored) => localStorage.setItem('recent-searches', JSON.stringify(stored)), queries);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  const dialog = await openSearchDialogByTrigger(page);
  const row = dialog.getByRole('group', { name: '最近の検索' });
  const chips = row.getByRole('option');
  await expect(chips.last()).not.toBeInViewport({ ratio: 1 });

  for (let count = 0; count < queries.length; count += 1) await page.keyboard.press('ArrowDown');

  await expect(chips.last()).toBeInViewport({ ratio: 1 });
  const tops = await chips.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
  await expect(row).toHaveCSS('scrollbar-width', 'none');
});

const paint = (option: Locator) => option.evaluate((element) => getComputedStyle(element).backgroundColor);

// 最近の検索の語を 2 件置いて開き、↓ で selectedIndex 番目まで進める。0・1 番目が語、2 番目からが記事の行
async function openWithSelection(page: Page, selectedIndex: number) {
  await page.addInitScript(() => localStorage.setItem('recent-searches', JSON.stringify(['css', 'react'])));
  await page.goto('/');
  const dialog = await openSearchDialogByTrigger(page);
  for (let count = 0; count <= selectedIndex; count += 1) await page.keyboard.press('ArrowDown');

  return { options: dialog.getByRole('option'), current: dialog.getByRole('option', { selected: true }) };
}

// 単体テストにしない。jsdom は Panda の CSS を読み込まず、色と transition を比べられないため。
// 語と行は色の決め方が別々なので、どちらも確かめる
for (const { kind, selectedIndex, hoveredIndex } of [
  { kind: '最近の検索の語', selectedIndex: 0, hoveredIndex: 1 },
  { kind: '候補の記事の行', selectedIndex: 2, hoveredIndex: 3 },
]) {
  test(`マウスを載せただけの${kind}と、選んでいる${kind}は、別の色で示す`, async ({ page }) => {
    const { options, current } = await openWithSelection(page, selectedIndex);
    const hovered = options.nth(hoveredIndex);

    await hovered.hover();

    expect(await paint(hovered)).not.toBe(await paint(current));
  });

  // 選んでいる語・行の色を、hover の色との勝ち負けに任せない。生成される CSS では hover が選択中に勝ち、マウスを載せた間だけ濃さが薄くなるため
  test(`選んでいる${kind}にマウスを載せた場合も、色は載せる前と変えない`, async ({ page }) => {
    const { current } = await openWithSelection(page, selectedIndex);
    const before = await paint(current);

    await current.hover();

    expect(await paint(current)).toBe(before);
  });

  // 選ばれていない語・行を transition: none にしない。マウスを載せただけの行が即座に染まり、サイトのほかの一覧と動きがそろわないため
  test(`選んでいる${kind}は色を即座に、マウスを載せただけの${kind}は一覧の行と同じ速さで切り替える`, async ({
    page,
  }) => {
    const { options, current } = await openWithSelection(page, selectedIndex);
    const hovered = options.nth(hoveredIndex);

    await hovered.hover();

    await expect(current).toHaveCSS('transition-duration', '0s');
    await expect(hovered).toHaveCSS('transition-duration', '0.1s');
  });
}

test('閉じるボタンを押した場合、検索ダイアログを閉じる', async ({ page }) => {
  await page.goto('/');
  const dialog = await openSearchDialogByTrigger(page);

  await dialog.getByRole('button', { name: '検索を閉じる' }).click();

  await expect(dialog).toBeHidden();
});

for (const key of ['Tab', 'Shift+Tab']) {
  test(`${key} を繰り返し押した場合も、焦点は検索ダイアログの外へ出ない`, async ({ page }) => {
    await page.goto('/');
    await openSearchDialogByTrigger(page);

    // ダイアログの中の焦点を取れる要素より多く押し、一周させる
    for (let count = 0; count < 12; count += 1) {
      await page.keyboard.press(key);
      await expect(page.locator(FOCUS_OUTSIDE_DIALOG)).toHaveCount(0);
    }
  });
}

test('候補の記事を選んだ場合、記事へ移動し、検索ダイアログを閉じる', async ({ page }) => {
  await page.goto('/');
  const dialog = await openSearchDialogByTrigger(page);

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(POST_URL);
  await expect(dialog).toBeHidden();
});

// 設定の既定(reducedMotion: 'reduce')だけで確かめない。拡大縮小の遷移が外れ、すべての遷移の終わりを待って外す経路の一部を通らないため
test('Esc を押した場合、検索ダイアログを閉じ、検索ボタンに焦点を戻す', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const dialog = await openSearchDialogByTrigger(page);

  await page.keyboard.press('Escape');

  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: SEARCH_DIALOG_NAME })).toBeFocused();
});

// 閉じる操作（Esc で起きる cancel）を Playwright から送らない。送るまでの遅れで、開き切ったあとに閉じる場合と見分けられなくなるため、ページの中で時刻を決めて送る。
// dialog をロールで探さない。開く前には無く、ページの中で毎フレーム読むため。body の直下へ portal で置かれる
test('開く途中に Esc で閉じた場合、開き切った姿へ跳ばずに、その時点の濃さから閉じていく', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await waitForHydration(page);
  const sampling = page.locator('body').evaluate(
    (body) =>
      new Promise<{ before: number; after: number[] }>((resolve) => {
        let openedAt: number | null = null;
        let before = Number.NaN;
        const after: number[] = [];
        const sample = () => {
          const dialog = [...body.children].find((child) => child instanceof HTMLDialogElement);
          if (dialog instanceof HTMLDialogElement && dialog.open && openedAt === null) openedAt = performance.now();
          const opacity = dialog ? Number(getComputedStyle(dialog).opacity) : 0;
          if (openedAt !== null && Number.isNaN(before) && performance.now() - openedAt > 50) {
            before = opacity;
            dialog?.dispatchEvent(new Event('cancel', { cancelable: true }));
          } else if (!Number.isNaN(before)) {
            after.push(opacity);
          }
          if (!Number.isNaN(before) && after.length >= 15) {
            resolve({ before, after });
            return;
          }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }),
  );

  await page.getByRole('button', { name: SEARCH_DIALOG_NAME }).click();
  const { before, after } = await sampling;

  expect(before).toBeLessThan(1);
  expect(Math.max(...after)).toBeLessThanOrEqual(before);
  await expect(page.getByRole('dialog', { name: SEARCH_DIALOG_NAME })).toBeHidden();
});

// 開いた直後の濃さは、Playwright から読むと遅れて開き切ったあとの値になるため、ページの中で毎フレーム読む
for (const { operation, isInstant, operate } of [
  {
    operation: '/ キー',
    isInstant: true,
    operate: (page: Page) => openSearchDialogWith(page, () => page.keyboard.press('/')),
  },
  { operation: '検索ボタン', isInstant: false, operate: openSearchDialogByTrigger },
]) {
  test(`${operation}で開いた場合、検索ダイアログと背景を${isInstant ? '即座に出す' : '薄い姿から出す'}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const sampling = page.locator('body').evaluate(
      (body) =>
        new Promise<number[][]>((resolve) => {
          const samples: number[][] = [];
          const sample = () => {
            const dialog = [...body.children].find((child) => child instanceof HTMLDialogElement);
            if (dialog?.open) {
              samples.push([undefined, '::backdrop'].map((pseudo) => Number(getComputedStyle(dialog, pseudo).opacity)));
            }
            if (samples.length >= 15) resolve(samples);
            else requestAnimationFrame(sample);
          };
          requestAnimationFrame(sample);
        }),
    );

    await operate(page);
    const samples = await sampling;

    for (const part of [0, 1]) {
      expect(Math.min(...samples.map((opacities) => opacities[part])) === 1).toBe(isInstant);
    }
  });
}

// locator.click で押さない。押せるようになるまで待つため、閉じ終えてから押した場合と見分けられない
test('閉じる途中に検索ボタンを押した場合、押下は背景に吸われず、検索ダイアログを開き直す', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: SEARCH_DIALOG_NAME });
  const dialog = await openSearchDialogByTrigger(page);
  const box = await trigger.boundingBox();
  if (!box) throw new Error('検索ボタンの位置を取れない');

  await page.keyboard.press('Escape');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect(dialog).toBeVisible();
  await expect(getSearchInput(dialog)).toBeFocused();
});

// 設定の既定(reducedMotion: 'reduce')だけで確かめない。高さを動かす遷移があっても、その設定では止まり、遅れを見分けられないため
test('入力で結果の件数が変わった場合、一覧の高さは遅れずに結果の高さになる', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const dialog = await openSearchDialogByTrigger(page);
  await expect(dialog.getByRole('listbox')).toBeVisible();

  // 記録の開始と入力を並行させない。結果が先に出ると、入力前の高さが残らず、高さの変化を確かめられないため
  const recording = await dialog.getByRole('listbox').evaluateHandle((listbox) => {
    const samples: { boxHeight: number; contentHeight: number }[] = [];
    const sample = () => {
      const maxHeight = Number.parseFloat(getComputedStyle(listbox).maxHeight);
      samples.push({ boxHeight: listbox.clientHeight, contentHeight: Math.min(listbox.scrollHeight, maxHeight) });
      requestAnimationFrame(sample);
    };
    sample();

    return samples;
  });
  await getSearchInput(dialog).pressSequentially('n');
  const samples = await recording.evaluate(
    (recorded) => new Promise<typeof recorded>((resolve) => setTimeout(() => resolve(recorded), 800)),
  );

  await expect(dialog.getByRole('listbox', { name: '検索結果' })).toBeVisible();
  expect(new Set(samples.map(({ contentHeight }) => contentHeight)).size).toBeGreaterThan(1);
  expect(samples.filter(({ boxHeight, contentHeight }) => boxHeight < contentHeight - 1)).toEqual([]);
});
