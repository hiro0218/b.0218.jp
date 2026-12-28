import type { Page } from '@playwright/test';

type Point = { x: number; y: number };

const SWIPE_STEPS = 10;

/** from から to まで指を動かして離す */
export async function swipe(page: Page, from: Point, to: Point) {
  // Input.synthesizeScrollGesture にしない。CI の Linux では、成功を返すだけでスクロールしないため
  const session = await page.context().newCDPSession(page);
  const dispatch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Point[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints });

  await dispatch('touchStart', [from]);
  // 一度に移さない。ブラウザがスクロールとみなす前に指が離れるため
  for (let step = 1; step <= SWIPE_STEPS; step++) {
    const ratio = step / SWIPE_STEPS;
    await dispatch('touchMove', [{ x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio }]);
  }
  await dispatch('touchEnd', []);
}
