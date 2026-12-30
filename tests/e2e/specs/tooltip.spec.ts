import { expect, test } from '@playwright/test';
import { blockExternalRequests } from '../helpers/externalRequests';
import { waitForHydration } from '../helpers/hydration';

const POST = '/20170420164222.html';
// リンクの中央に寄せると、ラベルが画面の左右からはみ出す組み合わせ
const EDGE_CASES = [
  { side: '左', width: 320, path: POST, name: 'はてなブックマークでブックマーク' },
  { side: '左', width: 700, path: POST, name: 'はてなブックマークでブックマーク' },
  { side: '右', width: 320, path: '/archive', name: '年別アーカイブへ' },
];

for (const { side, width, path, name } of EDGE_CASES) {
  test(`幅 ${width}px で${side}端に近いトリガーにポインタを載せた場合、ツールチップの全体を画面内に出す`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    // 外部の通信を止める。広告などの外部スクリプトが後から高さを変えると、ポインタの下からトリガーが外れ、ツールチップが出ないため
    await blockExternalRequests(page);
    await page.goto(path);
    // 読み込みの完了だけで操作に進まない。React Aria は、hydration の前に載ったポインタを拾わず、ツールチップが出ないため
    await waitForHydration(page);
    // hover だけにしない。React Aria は、直前に pointermove を見たあとの hover だけを受けるため
    await page.mouse.move(1, 1);
    const trigger = page.getByRole('main').getByRole('link', { name }).first();
    await trigger.hover();

    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeVisible();
    const box = await tooltip.boundingBox();
    const triggerBox = await trigger.boundingBox();
    if (!box || !triggerBox) throw new Error('ツールチップかトリガーの位置が取れない');

    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    // 画面幅に収まるかだけを見ない。別の要素を基準に遠くへ出ても、左右の端の検査は通るため
    const gap = Math.max(box.y - (triggerBox.y + triggerBox.height), triggerBox.y - (box.y + box.height));
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThanOrEqual(8);
    expect(box.x).toBeLessThan(triggerBox.x + triggerBox.width);
    expect(box.x + box.width).toBeGreaterThan(triggerBox.x);
  });
}
