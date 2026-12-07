// @vitest-environment node
import ts from 'typescript';
import { hasPublicEntry, listFiles, parseSource, TEST_OR_STORY } from './repoFiles';

// re-export だけのファイルのうち、残すもの
const ALLOWED_REEXPORTS = new Map([
  [
    'src/ui/styled.ts',
    '~/styled-system を直接 import させず、ここを唯一の経由点にする(生成物の置き場所が変わっても、直す所を 1 つにするため)',
  ],
]);

const files = listFiles(['src', 'build']).filter((file) => /\.[cm]?[jt]sx?$/.test(file) && !TEST_OR_STORY.test(file));
const fileSet = new Set(files);

function moduleSpecifiers(source: ts.SourceFile): string[] {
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
    if (hasPublicEntry(dir, (file) => fileSet.has(file))) return dir;
  }
  return undefined;
}

test('配置型 B の内部実装は、その module の外の本番コードから import しない(公開入口を通す)', () => {
  const violations = files
    .filter((file) => file.startsWith('src/'))
    .flatMap((file) =>
      moduleSpecifiers(parseSource(file))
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
    const { statements } = parseSource(file);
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
