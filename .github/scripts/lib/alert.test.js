import { buildAlerts, deriveState } from './alert.js';

const THRESHOLD = 1000;
const ZOD = '[project]/node_modules/zod/core.js';

const page = (gzip, modules) => ({ raw: gzip * 3, gzip, modules });
const bundle = (routes, globalGzip = 0) => ({ ...routes, __global: { raw: globalGzip * 3, gzip: globalGzip } });
// ident は、パスと同じ文字列にする
const graphOf = ({ entries, imports }) => ({
  entries: new Map(Object.entries(entries)),
  modules: new Map(Object.entries(imports).map(([path, targets]) => [path, { path, imports: targets }])),
  parts: new Map(),
});
const EMPTY_GRAPH = graphOf({ entries: {}, imports: {} });
const build = (params) => buildAlerts({ graph: EMPTY_GRAPH, threshold: THRESHOLD, ...params });

test('増加がしきい値を超えた場合だけ、警告を返す', () => {
  const base = bundle({ '/at': page(100, {}), '/over': page(100, {}), '/less': page(5000, {}) });
  const head = bundle({ '/at': page(1100, {}), '/over': page(1101, {}), '/less': page(100, {}) });

  expect(build({ base, head }).map(({ routes }) => routes)).toEqual([[{ route: '/over', before: 100, after: 1101 }]]);
});

test('全ルートが共通で読む JS だけが増えた場合も、ルートの初期 JS の増加として返す', () => {
  const base = bundle({ '/': page(0, {}), '/about': page(300, {}) }, 5000);
  const head = bundle({ '/': page(0, {}), '/about': page(300, {}) }, 8000);

  const [alert] = build({ base, head });

  expect(alert.delta).toBe(3000);
  expect(alert.routes).toEqual([
    { route: '/', before: 5000, after: 8000 },
    { route: '/about', before: 5300, after: 8300 },
  ]);
});

test('比較元に無いルートの場合、警告を返さない', () => {
  const base = bundle({ '/': page(100, {}) });
  const head = bundle({ '/': page(100, {}), '/new': page(9000, {}) });

  expect(build({ base, head })).toEqual([]);
});

test('増加量か原因が違うルートの場合、別の警告にして増加の大きい順に返す', () => {
  const base = bundle({ '/a': page(100, {}), '/b': page(100, {}), '/c': page(100, {}) });
  const head = bundle({
    '/a': page(2100, { '[project]/src/a.ts': 2000 }),
    '/b': page(2100, { '[project]/src/b.ts': 2000 }),
    '/c': page(4100, { '[project]/src/a.ts': 2000 }),
  });

  expect(build({ base, head }).map(({ routes }) => routes.map(({ route }) => route))).toEqual([['/c'], ['/a'], ['/b']]);
});

test('パッケージのファイルは 1 つの原因にまとめ、版を上げてファイルの構成が変わった場合も差だけを返す', () => {
  const base = bundle({
    '/': page(100, { '[project]/node_modules/@scope/lib/old.js': 500, '[project]/src/a.ts': 10 }),
  });
  const head = bundle({
    '/': page(3000, {
      '[project]/node_modules/@scope/lib/new.js': 700,
      '[project]/node_modules/@scope/lib/node_modules/zod/core.js': 900,
      '[project]/node_modules/zod/index.js': 100,
      '[project]/src/a.ts': 10,
      '[project]/src/b.ts': 50,
    }),
  });

  const [{ causes, unexplainedBytes }] = build({ base, head });

  expect(causes).toMatchObject([
    { name: 'zod', isPackage: true, isNew: true, delta: 1000 },
    { name: '@scope/lib', isPackage: true, isNew: false, delta: 200 },
    { name: 'src/b.ts', isPackage: false, isNew: true, delta: 50 },
  ]);
  expect(unexplainedBytes).toBe(2900 - 1250);
});

test('原因の手前で最後に通るこのリポジトリのファイルを、import しているファイルとして返す', () => {
  const graph = graphOf({
    entries: { '/': ['[project]/src/Button.tsx'] },
    imports: {
      '[project]/src/Button.tsx': ['[project]/src/schema.ts'],
      '[project]/src/schema.ts': ['[project]/node_modules/form/index.js'],
      '[project]/node_modules/form/index.js': [ZOD],
      [ZOD]: [],
    },
  });
  const base = bundle({ '/': page(100, { '[project]/node_modules/form/index.js': 80 }) });
  const head = bundle({ '/': page(3100, { '[project]/node_modules/form/index.js': 80, [ZOD]: 3000 }) });

  const [{ causes }] = build({ base, head, graph });

  expect(causes).toEqual([
    {
      name: 'zod',
      isPackage: true,
      isNew: true,
      delta: 3000,
      importer: 'src/schema.ts',
      chain: ['src/Button.tsx', 'src/schema.ts', 'node_modules/form/index.js', 'node_modules/zod/core.js'],
    },
  ]);
});

test.each([
  ['比較元', { gzip: 100 }, page(3100, { [ZOD]: 3000 })],
  ['今回の計測', page(100, {}), { gzip: 3100 }],
])('%sにモジュール別の内訳が無い場合、原因を空にし、増加の全部を説明できない分として返す', (_, before, after) => {
  const [alert] = build({ base: bundle({ '/': before }), head: bundle({ '/': after }) });

  expect(alert).toMatchObject({ delta: 3000, causes: [], unexplainedBytes: 3000 });
});

test.each([
  { alerts: [{}], wasAlerted: false, state: 'alert' },
  { alerts: [{}], wasAlerted: true, state: 'alert' },
  { alerts: [], wasAlerted: true, state: 'resolved' },
  { alerts: null, wasAlerted: true, state: 'unknown' },
  { alerts: [], wasAlerted: false, state: 'none' },
  { alerts: null, wasAlerted: false, state: 'none' },
])('今回の警告が $alerts、前回の警告の有無が $wasAlerted の場合、$state を返す', ({ state, ...params }) => {
  expect(deriveState(params)).toBe(state);
});
