import { expect, type Page, test } from '@playwright/test';

// ズームできる画像のある記事
const POST_WITH_IMAGE = '/202606100222.html';

// 設定の既定（reducedMotion: 'reduce'）で確かめない。ズームの遷移が 0s になり、遷移の途中に操作できないため
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

async function openPost(page: Page) {
  await page.goto(POST_WITH_IMAGE);
  const trigger = page.locator('article img + button[aria-expanded]').first();
  await trigger.scrollIntoViewIfNeeded();
  // 押す前に hover して Dialog を読み込んでおく。読み込みを待つ間に遷移が終わり、遷移の途中を確かめられなくなるため
  await trigger.hover();
  await expect(page.locator('dialog:has(img)')).toBeAttached();

  return { trigger, dialog: page.locator('dialog:has(img)') };
}

// 押した直後に次の操作を送らない。遷移は前後の姿を写し終えるまで動き出さず、その間は画面が押す前のまま止まり、クリックは html に届いて捨てられる。
// expect で待たない。再試行の間隔（最初は 100 ms）の間に遷移の大半が過ぎ、遷移の途中を確かめられなくなるため、毎フレーム確かめる
// 遷移の途中に向きを変える操作は、elapsedMs を渡して動き出した直後に送らない。直後だと残りの時間がほぼ無く、途中の状態を確かめられない
async function waitForZoomMoving(page: Page, elapsedMs = 0) {
  await page.waitForFunction(
    (minTime) =>
      document.documentElement
        .getAnimations({ subtree: true })
        .some(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect.pseudoElement?.startsWith('::view-transition') &&
            Number(animation.currentTime) >= minTime,
        ),
    elapsedMs,
  );
}

test('開く遷移の途中に Esc を押した場合、ズームを閉じ、焦点をトリガーに戻す', async ({ page }) => {
  const { trigger, dialog } = await openPost(page);
  await trigger.click();
  await waitForZoomMoving(page);

  await page.keyboard.press('Escape');

  await expect(dialog).not.toHaveAttribute('open');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
});

// 終わるまでの時間で確かめず、アニメーションが取り消されたことで確かめる。時間は開発サーバーの負荷で揺れる。
// 2 回の Esc を実時間の遷移に間に合わせず、遷移が動き出したフレームでアニメーションを止めてから押す。trace の記録が操作ごとに
// 100〜300 ms かかり、Esc が 0.25 秒の拡大を過ぎてから届くと、取り消すものが残らない。同じ理由で、見張りは押す前に置く。
// 止めたものの再生は、dialog の close の中で戻し、テストの次の操作を待たない。待つ間に閉じた dialog が描画から外れると、
// ブラウザが遷移を打ち切り、取り消されずに残った拡大も finished にならない
test('開く遷移の途中に Esc を 2 回押した場合、ズームを閉じ、拡大の遷移を最後まで再生しない', async ({ page }) => {
  const { trigger, dialog } = await openPost(page);
  const zoomAnimations = await dialog.evaluateHandle((element: HTMLDialogElement) => {
    const endings = Promise.withResolvers<string[]>();
    const frozen = new Promise<void>((resolve) => {
      const freezeWhenMoving = () => {
        const animations = document.documentElement
          .getAnimations({ subtree: true })
          .filter(
            (animation) =>
              animation.effect instanceof KeyframeEffect &&
              animation.effect.pseudoElement?.startsWith('::view-transition'),
          );
        if (!animations.some((animation) => Number(animation.currentTime) >= 50)) {
          requestAnimationFrame(freezeWhenMoving);
          return;
        }

        for (const animation of animations) {
          animation.pause();
        }
        element.addEventListener(
          'close',
          () => {
            for (const animation of animations) {
              if (animation.playState === 'paused') {
                animation.play();
              }
            }
          },
          { once: true },
        );
        endings.resolve(
          Promise.all(
            animations.map((animation) =>
              animation.finished.then(
                () => 'finished',
                () => 'canceled',
              ),
            ),
          ),
        );
        resolve();
      };
      requestAnimationFrame(freezeWhenMoving);
    });

    return { endings: endings.promise, frozen };
  });
  await trigger.click();
  await zoomAnimations.evaluate((handle) => handle.frozen);

  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await expect(dialog).not.toHaveAttribute('open');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  const endings = await zoomAnimations.evaluate((handle) => handle.endings);
  expect(endings.length).toBeGreaterThan(0);
  expect(endings).not.toContain('finished');
});

test('開く遷移の途中に背景を押した場合、ズームを閉じる', async ({ page }) => {
  const { trigger, dialog } = await openPost(page);
  await trigger.click();
  await waitForZoomMoving(page);

  await page.mouse.click(5, 5);

  await expect(dialog).not.toHaveAttribute('open');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

// ::backdrop の opacity の計算値で確かめない。計算値は、ブラウザが top layer を描いていない間も進むため、画面を写して比べる。
// 遷移を止めずに写さない。写す間に遷移が終わると、開き切った画面を写し、遷移の途中を確かめられない
test('スクロールした位置で開いた場合、開く遷移の途中も背景の濃淡を描く', async ({ page }) => {
  const { trigger } = await openPost(page);
  // スクロールしていない位置では、スクロール止めが遷移に掛かっても top layer は描かれ、確かめたい状態にならない
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const corner = { x: 0, y: 0, width: 8, height: 8 };
  const before = await page.screenshot({ clip: corner });
  const frozen = page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const freezeWhenMoving = () => {
          const animations = document.documentElement
            .getAnimations({ subtree: true })
            .filter(
              (animation) =>
                animation.effect instanceof KeyframeEffect &&
                animation.effect.pseudoElement?.startsWith('::view-transition'),
            );
          if (!animations.some((animation) => Number(animation.currentTime) >= 100)) {
            requestAnimationFrame(freezeWhenMoving);
            return;
          }

          for (const animation of animations) {
            animation.pause();
          }
          resolve();
        };
        requestAnimationFrame(freezeWhenMoving);
      }),
  );

  await trigger.click();
  await frozen;
  const during = await page.screenshot({ clip: corner });

  expect(await page.evaluate(() => document.activeViewTransition !== null)).toBe(true);
  expect(during.equals(before)).toBe(false);
});

async function openZoomFully(page: Page) {
  const { trigger, dialog } = await openPost(page);
  await trigger.click();
  // 開き切ったことを、拡大した画像の view-transition-name が none であることで待たない。遷移が始まる前も none のため、開く途中に Esc を押してしまう
  await expect(dialog).toHaveAttribute('open');
  await page.waitForFunction(() => document.activeViewTransition === null);
  const box = await trigger.boundingBox();
  if (!box) throw new Error('トリガーの位置を取れない');

  return { trigger, dialog, triggerCenter: { x: box.x + box.width / 2, y: box.y + box.height / 2 } };
}

// 閉じた後も、濃淡が消えるまで dialog は描画に残る。その間に UA 既定の白地と枠が見えないことを確かめる
test('開き切ってから Esc で閉じた場合、閉じた後に残る dialog は白地と枠を描かない', async ({ page }) => {
  const { dialog } = await openZoomFully(page);

  await page.keyboard.press('Escape');

  const closedStyle = await dialog.evaluate(
    (element: HTMLDialogElement) =>
      new Promise<{ display: string; backgroundColor: string; borderWidth: string }>((resolve) => {
        const read = () => {
          if (element.open) {
            requestAnimationFrame(read);
            return;
          }
          const style = getComputedStyle(element);
          resolve({
            display: style.display,
            backgroundColor: style.backgroundColor,
            borderWidth: style.borderTopWidth,
          });
        };
        read();
      }),
  );
  // display が none なら、残っている間を確かめられていない
  expect(closedStyle.display).not.toBe('none');
  expect(closedStyle.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  expect(closedStyle.borderWidth).toBe('0px');
});

// locator.click で押し直さない。押せるようになるまで待つため、閉じ終えてから押した場合と見分けられない
test('閉じる遷移の途中にトリガーを押した場合、押下は捨てられず、ズームを開き直す', async ({ page }) => {
  const { trigger, dialog, triggerCenter } = await openZoomFully(page);
  await page.keyboard.press('Escape');
  await waitForZoomMoving(page);

  await page.mouse.click(triggerCenter.x, triggerCenter.y);

  await expect(dialog).toHaveAttribute('open');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
});

// 合成した click で確かめない。当たり判定を通らず、背景を押したつもりの click が、背後の本文に届くかを確かめられない
test('閉じる遷移の途中に開き直した場合、開いたと示している間の背景のクリックは、背後へ届かずズームを閉じる', async ({
  page,
}) => {
  const { trigger, dialog, triggerCenter } = await openZoomFully(page);
  const url = page.url();
  await page.keyboard.press('Escape');
  await waitForZoomMoving(page, 100);
  await page.mouse.click(triggerCenter.x, triggerCenter.y);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await page.mouse.click(5, 5);

  await expect(dialog).not.toHaveAttribute('open');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(page.url()).toBe(url);
});

test('閉じる遷移の途中に開き直した場合、開いたと示している間の Esc でズームを閉じる', async ({ page }) => {
  const { trigger, dialog, triggerCenter } = await openZoomFully(page);
  await page.keyboard.press('Escape');
  await waitForZoomMoving(page, 100);
  await page.mouse.click(triggerCenter.x, triggerCenter.y);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await page.keyboard.press('Escape');

  await expect(dialog).not.toHaveAttribute('open');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('開く遷移の途中に閉じた場合、閉じたと示している間にトリガーを押すと、ズームを開き直す', async ({ page }) => {
  const { trigger, dialog } = await openPost(page);
  const box = await trigger.boundingBox();
  if (!box) throw new Error('トリガーの位置を取れない');
  await trigger.click();
  await waitForZoomMoving(page, 100);
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect(dialog).toHaveAttribute('open');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
});
