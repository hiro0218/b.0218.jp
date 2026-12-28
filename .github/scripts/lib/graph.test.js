import { findImportChain, measureModules, parseGraph } from './graph.js';

const client = (path) => `[project]/${path} [app-client] (ecmascript)`;
const module = (path, sync = [], async = []) => ({
  type: 'module',
  ident: client(path),
  path: `[project]/${path}`,
  dependencies: { sync: sync.map(client), async: async.map(client), traced: [] },
});
const part = (route, filename, path, compressed_size) => ({
  type: 'part',
  route,
  filename,
  source_path: `[project]/${path}`,
  size: compressed_size * 3,
  compressed_size,
});
const route = (name, bootstrap, references) => ({
  type: 'route',
  route: name,
  entries: [
    { entry_kind: 'client_bootstrap', module_ident: client(bootstrap) },
    {
      entry_kind: 'server',
      module_ident: '[project]/server.js [app-rsc] (ecmascript)',
      client_references: references.map((path) => ({ module_ident: client(path) })),
    },
  ],
});
const meta = (schema_version = 1) => ({ type: 'meta', schema_version });
const toJsonl = (...records) => `${records.map((record) => JSON.stringify(record)).join('\n')}\n`;
const graphOf = (...records) => parseGraph(toJsonl(meta(), ...records));

test('知らない版のグラフの場合、読まずに例外を投げる', () => {
  const jsonl = toJsonl(meta(2), part('/', '[client-fs]/_next/static/chunks/a.js', 'src/a.ts', 100));

  expect(() => parseGraph(jsonl)).toThrow('schema_version');
});

test('ルートが初回に読み込むチャンクのモジュールだけを、パスごとに合計して返す', () => {
  const graph = graphOf(
    part('/', '[client-fs]/_next/static/chunks/a.js', 'src/a.ts', 100),
    part('/', '[client-fs]/_next/static/chunks/b.js', 'src/a.ts', 20),
    part('/', '[client-fs]/_next/static/chunks/lazy.js', 'src/lazy.ts', 999),
    part('/', '[output]/.next/server/chunks/ssr/a.js', 'src/a.ts', 999),
    part('/about', '[client-fs]/_next/static/chunks/a.js', 'src/a.ts', 100),
  );

  const modules = measureModules(graph, '/', ['static/chunks/a.js', 'static/chunks/b.js']);

  expect(modules).toEqual({ '[project]/src/a.ts': 120 });
});

test('初回に読み込むチャンクがグラフに無い場合、undefined を返す', () => {
  expect(measureModules(parseGraph(''), '/', ['static/chunks/a.js'])).toBeUndefined();
});

test('対象に着く経路が複数ある場合、最短の経路を返す', () => {
  const graph = graphOf(
    route('/', 'bootstrap.js', ['src/Far.tsx', 'src/Near.tsx']),
    module('bootstrap.js'),
    module('src/Far.tsx', ['src/middle.ts']),
    module('src/middle.ts', ['node_modules/zod/index.js']),
    module('src/Near.tsx', ['node_modules/zod/index.js']),
    module('node_modules/zod/index.js'),
  );

  const chain = findImportChain(graph, '/', new Set(['[project]/node_modules/zod/index.js']));

  expect(chain).toEqual(['[project]/src/Near.tsx', '[project]/node_modules/zod/index.js']);
});

test('動的な import だけで着くモジュールの場合、空の経路を返す', () => {
  const graph = graphOf(
    route('/', 'bootstrap.js', ['src/Button.tsx']),
    module('bootstrap.js'),
    module('src/Button.tsx', [], ['node_modules/zod/index.js']),
    module('node_modules/zod/index.js'),
  );

  expect(findImportChain(graph, '/', new Set(['[project]/node_modules/zod/index.js']))).toEqual([]);
});

test('1 つのファイルが複数のモジュールに分かれている場合、経路の続く同じパスを 1 つにして返す', () => {
  const barrel = module('node_modules/zod/external.js', ['node_modules/zod/core.js']);
  const reExport = {
    ...module('node_modules/zod/external.js', ['node_modules/zod/external.js']),
    ident: client('node_modules/zod/external.js <export object>'),
  };
  const graph = graphOf(
    route('/', 'bootstrap.js', ['src/Button.tsx']),
    module('bootstrap.js'),
    module('src/Button.tsx', ['node_modules/zod/external.js <export object>']),
    reExport,
    barrel,
    module('node_modules/zod/core.js'),
  );

  expect(findImportChain(graph, '/', new Set(['[project]/node_modules/zod/core.js']))).toEqual([
    '[project]/src/Button.tsx',
    '[project]/node_modules/zod/external.js',
    '[project]/node_modules/zod/core.js',
  ]);
});
