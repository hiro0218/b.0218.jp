import { expect, test } from 'vitest';
import { type LockedPackages, listLockedVersions } from './hashSources';

const createPackages = (overrides: LockedPackages = {}): LockedPackages => ({
  'node_modules/renderer': { version: '1.0.0', integrity: 'sha512-renderer', dependencies: { engine: '^1.0.0' } },
  'node_modules/engine': { version: '1.2.0', integrity: 'sha512-engine' },
  'node_modules/linter': { version: '3.0.0', integrity: 'sha512-linter', dependencies: { engine: '^2.0.0' } },
  'node_modules/linter/node_modules/engine': { version: '2.0.0', integrity: 'sha512-engine-2' },
  ...overrides,
});

test('import していないパッケージだけが更新された場合、同じ版の一覧を返す', () => {
  const updated = createPackages({
    'node_modules/linter': { version: '3.1.0', integrity: 'sha512-linter-next', dependencies: { engine: '^2.0.0' } },
    'node_modules/linter/node_modules/engine': { version: '2.1.0', integrity: 'sha512-engine-2-next' },
  });

  expect(listLockedVersions(['renderer'], updated)).toEqual(listLockedVersions(['renderer'], createPackages()));
});

test('import したパッケージの依存が更新された場合、異なる版の一覧を返す', () => {
  const updated = createPackages({ 'node_modules/engine': { version: '1.3.0', integrity: 'sha512-engine-next' } });

  expect(listLockedVersions(['renderer'], updated)).not.toEqual(listLockedVersions(['renderer'], createPackages()));
});

test('依存が内側の node_modules にもある場合、外側でなく内側の版を返す', () => {
  expect(listLockedVersions(['linter'], createPackages())).toEqual([
    'node_modules/linter@3.0.0 sha512-linter',
    'node_modules/linter/node_modules/engine@2.0.0 sha512-engine-2',
  ]);
});

test('スコープ付きパッケージの下位パスを import した場合、パッケージの版を返す', () => {
  const packages = createPackages({ 'node_modules/@scope/tokens': { version: '4.0.0', integrity: 'sha512-tokens' } });

  expect(listLockedVersions(['@scope/tokens/dist/variables.json'], packages)).toEqual([
    'node_modules/@scope/tokens@4.0.0 sha512-tokens',
  ]);
});

test('Node の組み込みモジュールを import した場合、一覧に入れない', () => {
  expect(listLockedVersions(['node:fs/promises', 'path'], createPackages())).toEqual([]);
});

test('import したパッケージが package-lock.json に無い場合、throw する', () => {
  expect(() => listLockedVersions(['missing'], createPackages())).toThrow('missing');
});

test('この環境に入らない optional の依存がある場合、飛ばして残りの版を返す', () => {
  const packages = createPackages({
    'node_modules/engine': {
      version: '1.2.0',
      integrity: 'sha512-engine',
      optionalDependencies: { 'engine-win32': '1.2.0' },
    },
  });

  expect(listLockedVersions(['engine'], packages)).toEqual(['node_modules/engine@1.2.0 sha512-engine']);
});
