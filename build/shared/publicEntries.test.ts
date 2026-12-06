// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// PUBLIC_ENTRIES_ROOT は、過去のコミットを展開した木に検査を当てて、検出力を確かめるときだけ使う
const ROOT = process.env.PUBLIC_ENTRIES_ROOT ?? path.resolve(__dirname, '../..');

const TEST_OR_STORY = /\.(test|stories)\.[jt]sx?$/;

// re-export だけのファイルのうち、残すもの
const ALLOWED_REEXPORTS = new Map([
  ['src/ui/styled.ts', '~/styled-system を直接 import させず、ここを唯一の経由点にする(docs/tooling/linting.md)'],
]);

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src', 'build'], {
  cwd: ROOT,
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => /\.[cm]?[jt]sx?$/.test(file) && !TEST_OR_STORY.test(file) && existsSync(path.join(ROOT, file)));
const fileSet = new Set(files);

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(path.join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true);
}

function moduleSpecifiers(source: ts.SourceFile): Array<string> {
  return source.statements.flatMap((statement) =>
    (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) &&
    statement.moduleSpecifier &&
    ts.isStringLiteral(statement.moduleSpecifier)
      ? [statement.moduleSpecifier.text]
      : [],
  );
}

/** import 先が配置型 B の内部実装なら、その公開入口と同名のディレクトリを返す */
function internalModuleDir(target: string): string | undefined {
  const segments = target.split('/');
  for (let i = 2; i < segments.length; i++) {
    const dir = segments.slice(0, i).join('/');
    if (fileSet.has(`${dir}.tsx`) || fileSet.has(`${dir}.ts`)) return dir;
  }
  return undefined;
}

test('配置型 B の内部実装は、その module の外の本番コードから import しない(公開入口を通す)', () => {
  const violations = files
    .filter((file) => file.startsWith('src/'))
    .flatMap((file) =>
      moduleSpecifiers(parse(file))
        .filter((specifier) => specifier.startsWith('@/components/'))
        .flatMap((specifier) => {
          const dir = internalModuleDir(`src/${specifier.slice(2)}`);
          const inside = dir && (file.startsWith(`${dir}/`) || file.replace(/\.[jt]sx?$/, '') === dir);
          return dir && !inside ? [`${file}: ${specifier}`] : [];
        }),
    );

  expect(violations).toEqual([]);
});

test('import と re-export だけのファイル(barrel)を作らない', () => {
  const barrels = files.filter((file) => {
    if (ALLOWED_REEXPORTS.has(file)) return false;
    const { statements } = parse(file);
    const imported = new Set(
      statements.flatMap((statement) => {
        const bindings = ts.isImportDeclaration(statement) ? statement.importClause : undefined;
        if (!bindings) return [];
        const names = bindings.name ? [bindings.name.text] : [];
        const named = bindings.namedBindings;
        if (named && ts.isNamedImports(named)) names.push(...named.elements.map((element) => element.name.text));
        if (named && ts.isNamespaceImport(named)) names.push(named.name.text);
        return names;
      }),
    );
    const isReexport = (statement: ts.Statement) =>
      ts.isExportDeclaration(statement) &&
      (statement.moduleSpecifier !== undefined ||
        (statement.exportClause !== undefined &&
          ts.isNamedExports(statement.exportClause) &&
          statement.exportClause.elements.every((element) =>
            imported.has((element.propertyName ?? element.name).getText()),
          )));

    return (
      statements.some(isReexport) &&
      statements.every((statement) => ts.isImportDeclaration(statement) || isReexport(statement))
    );
  });

  expect(barrels).toEqual([]);
});

test('re-export の許可リストは、実在するファイルだけを持つ', () => {
  expect([...ALLOWED_REEXPORTS.keys()].filter((file) => !fileSet.has(file))).toEqual([]);
});
