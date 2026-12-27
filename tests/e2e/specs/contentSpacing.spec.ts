import { expect, test } from '@playwright/test';

const POST_PATH = '/202612020000.html';
const CODE = '<div data-code-block><pre><code>code</code></pre></div>';
const NESTED_CONTENT = `
  <blockquote><p>段落</p><ul><li>項目</li></ul><p>段落</p><h3>見出し</h3><p>段落</p></blockquote>
  <details open><summary>概要</summary><p>段落</p>${CODE}<ul><li>項目</li></ul><h3>見出し</h3><p>段落</p></details>
  <ol><li><p>段落</p>${CODE}<p>段落</p></li><li><p>次の項目</p></li></ol>
  <table><tbody><tr><td>${CODE}<p>段落</p></td></tr></tbody></table>
  <ul><li>項目</li><li>次の項目<ul><li>入れ子の項目</li></ul></li></ul>
`;

// JavaScript を動かさない。差し込んだ要素を、ハイドレーションが消すため
test.use({ javaScriptEnabled: false });

// 記事の HTML に頼らない。記事の書き換えで、入れ子の組み合わせが無くなるため
test.beforeEach(async ({ page }) => {
  await page.goto(POST_PATH);
  await page.getByRole('main').evaluate((main, html) => {
    const content = document.createElement('section');
    content.className = 'post-content';
    content.ariaLabel = '入れ子の見本';
    content.innerHTML = html;
    main.append(content);
  }, NESTED_CONTENT);
});

for (const { container, expected } of [
  { container: 'blockquote', expected: [24, 24, 48, 16] },
  { container: 'details', expected: [16, 16, 16, 48, 16] },
  { container: 'ol > li:first-child', expected: [8, 8] },
  { container: 'ol', expected: [16] },
  { container: 'td', expected: [8] },
]) {
  test(`${container} の中で要素が隣り合う場合、間を ${expected.join('・')}px あける`, async ({ page }) => {
    const gaps = await page
      .getByRole('region', { name: '入れ子の見本' })
      .locator(container)
      .evaluate((element) => {
        const boxes = [...element.children].map((child) => child.getBoundingClientRect());

        return boxes.slice(1).map((box, index) => Math.round(box.top - boxes[index].bottom));
      });

    expect(gaps).toEqual(expected);
  });
}

for (const { width, expected } of [
  { width: 390, expected: 8 },
  { width: 1280, expected: 4 },
]) {
  test(`幅 ${width}px でリストの項目が隣り合う場合、間を ${expected}px あける`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });

    const gap = await page
      .getByRole('region', { name: '入れ子の見本' })
      .locator(':scope > ul')
      .evaluate((list) => {
        const [first, second] = [...list.children].map((item) => item.getBoundingClientRect());

        return Math.round(second.top - first.bottom);
      });

    expect(gap).toBe(expected);
  });

  test(`幅 ${width}px で項目の中に入れ子のリストが続く場合、親の項目との間を項目どうしと同じ ${expected}px あける`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });

    const [lineItem, parentItem, nestedItem] = await page
      .getByRole('region', { name: '入れ子の見本' })
      .locator(':scope > ul')
      .getByRole('listitem')
      .evaluateAll((items) =>
        items.map((item) => {
          const { top, height } = item.getBoundingClientRect();

          return { top, height };
        }),
      );
    // 親の項目の箱の下端から測らない。箱は入れ子のリストを含むので、文字の行の下端は 1 行だけの項目の高さから求める
    const gap = Math.round(nestedItem.top - (parentItem.top + lineItem.height));

    expect(gap).toBe(expected);
  });
}
