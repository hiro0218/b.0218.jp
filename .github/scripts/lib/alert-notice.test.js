import { ALERT_MARKER, renderNotice, renderSummary } from './alert-notice.js';

const THRESHOLD = 10240;
const causeOf = (overrides) => ({
  name: 'zod',
  isPackage: true,
  isNew: true,
  delta: 33000,
  importer: 'src/Button.tsx',
  chain: ['src/Button.tsx', 'node_modules/zod/core.js'],
  ...overrides,
});
const alertOf = (overrides) => ({
  routes: [
    { route: '/', before: 100000, after: 130000 },
    { route: '/tags/[slug]', before: 110000, after: 140000 },
  ],
  delta: 30000,
  causes: [causeOf()],
  unexplainedBytes: 0,
  ...overrides,
});
const render = (state, alerts) => renderNotice({ state, alerts, threshold: THRESHOLD });

test('警告の場合、WARNING の中に対象のルート・増加量・原因を並べ、詳細はその外に置く', () => {
  const [block, ...details] = render('alert', [alertOf()]).split('\n\n');

  expect(block.split('\n').every((line) => line.startsWith('>'))).toBe(true);
  expect(block).toContain('[!WARNING]');
  expect(block).toContain('**+30.00 kB**: `/`、`/tags/[slug]`(2 ルート)');
  expect(block).toContain('原因は `zod`');
  expect(details.join('\n\n')).toContain('| `/tags/[slug]` | 110.00 kB | 140.00 kB |');
});

test('原因がある場合、import しているファイルと経路を返す', () => {
  const body = render('alert', [alertOf()]);

  expect(body).toContain('import しているファイル: `src/Button.tsx`');
  expect(body).toContain('`src/Button.tsx` → `node_modules/zod/core.js`');
});

test.each([
  ['新しく入ったパッケージ', { isPackage: true, isNew: true }, 'next/dynamic'],
  ['前からあるパッケージ', { isPackage: true, isNew: false }, '変更履歴'],
  ['このリポジトリのファイル', { isPackage: false, isNew: false }, '新しく import したもの'],
])('原因が%sの場合、それに合う直し方だけを返す', (_, overrides, expected) => {
  const suggestion = render('alert', [alertOf({ causes: [causeOf(overrides)] })])
    .split('\n')
    .filter((line) => line.includes('直し方: '));

  expect(suggestion).toHaveLength(1);
  expect(suggestion[0]).toContain(expected);
});

test('原因が空の場合、特定できないことを返す', () => {
  const [block, ...details] = render('alert', [alertOf({ causes: [], unexplainedBytes: 30000 })]).split('\n\n');

  expect(block).toContain('原因のモジュールは特定できない');
  expect(details.join('\n\n')).toContain('原因のモジュールは特定できない');
});

test('増加の 95% を占める原因より後ろは、並べずに件数と合計だけを返す', () => {
  const causes = [
    causeOf(),
    causeOf({ name: 'src/a.ts', isPackage: false, delta: 60 }),
    causeOf({ name: 'src/b.ts', isPackage: false, delta: 50 }),
  ];

  const body = render('alert', [alertOf({ causes })]);

  expect(body).toContain('ほかの原因 2 件の合計: +0.11 kB');
  expect(body).not.toContain('src/a.ts');
});

test('原因に帰せない増加がある場合、その大きさを返す', () => {
  const body = render('alert', [alertOf({ causes: [causeOf({ delta: 18000 })], unexplainedBytes: 12000 })]);

  expect(body).toContain('+12.00 kB は、どのモジュールによるものか特定できない');
});

// 目印があるコメントの次の実行だけが、解消を伝えられる
test.each([
  { state: 'alert', alerts: [alertOf()], marked: true },
  { state: 'unknown', alerts: null, marked: true },
  { state: 'resolved', alerts: [], marked: false },
  { state: 'none', alerts: [], marked: false },
])('$state の場合、次の実行が読む目印の有無は $marked', ({ state, alerts, marked }) => {
  expect(render(state, alerts).includes(ALERT_MARKER)).toBe(marked);
});

test('伝えることが無い場合、コメントには空文字を返し、サマリーには比較元の有無に合う 1 文を返す', () => {
  const compared = { state: 'none', alerts: [], threshold: THRESHOLD };
  const notCompared = { state: 'none', alerts: null, threshold: THRESHOLD };

  expect(renderNotice(compared)).toBe('');
  expect(renderSummary(compared)).toContain('増えたルートは無い');
  expect(renderSummary(notCompared)).toContain('判定していない');
});
