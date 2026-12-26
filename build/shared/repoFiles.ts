import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// CHECK_ROOT は、変異を入れた複製に検査を当てて、検出力を確かめるときだけ使う
export const ROOT = process.env.CHECK_ROOT ?? path.resolve(__dirname, '../..');

export const TEST_OR_STORY = /\.(test|stories)\.[jt]sx?$/;

/** `git ls-files` の一覧から、削除して未コミットのファイルを除いたもの。`untracked` が false なら、コミットされたファイルだけを返す */
export function listFiles(pathspecs: readonly string[] = [], { untracked = true } = {}): string[] {
  const args = ['ls-files', '--cached', ...(untracked ? ['--others', '--exclude-standard'] : []), ...pathspecs];
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((file) => file && existsSync(path.join(ROOT, file)));
}

export function readRepoFile(file: string): string {
  return readFileSync(path.join(ROOT, file), 'utf8');
}

const parsed = new Map<string, ts.SourceFile>();

/** 1 つのファイルを複数のテストが調べるので、パースの結果を使い回す。`scriptKind` を省くと拡張子で決まる */
export function parseSource(file: string, scriptKind?: ts.ScriptKind): ts.SourceFile {
  const key = `${scriptKind ?? ''}:${file}`;
  const cached = parsed.get(key);
  if (cached) return cached;
  const source = ts.createSourceFile(file, readRepoFile(file), ts.ScriptTarget.Latest, true, scriptKind);
  parsed.set(key, source);
  return source;
}

export function lineOf(source: ts.SourceFile, position: number): number {
  return source.getLineAndCharacterOfPosition(position).line + 1;
}

/** トップレベルの変数宣言のうち、初期値が satisfies・as を外すとオブジェクトリテラルになるもの。`statement` は宣言を持つ文で、JSDoc は宣言でなくこの文に付く */
export function objectLiteralDeclarations(
  source: ts.SourceFile,
): { name: string; object: ts.ObjectLiteralExpression; exported: boolean; statement: ts.VariableStatement }[] {
  return source.statements.flatMap((statement) => {
    if (!ts.isVariableStatement(statement)) return [];
    const exported = statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false;
    return statement.declarationList.declarations.flatMap((declaration) => {
      let initializer = declaration.initializer;
      while (initializer && (ts.isSatisfiesExpression(initializer) || ts.isAsExpression(initializer)))
        initializer = initializer.expression;
      if (!initializer || !ts.isObjectLiteralExpression(initializer)) return [];
      return [{ name: declaration.name.getText(source), object: initializer, exported, statement }];
    });
  });
}

/** ディレクトリ `dir` と同名の、配置型 B の公開入口があるか(`dir` の中は内部実装) */
export function hasPublicEntry(
  dir: string,
  exists: (file: string) => boolean,
  extensions: readonly string[] = ['.tsx', '.ts'],
): boolean {
  return extensions.some((extension) => exists(`${dir}${extension}`));
}

export function keyText(name: ts.PropertyName): string {
  return ts.isStringLiteral(name) ? name.text : name.getText();
}

/** keyframes.ts の `defineKeyframes` に渡すオブジェクト */
export function defineKeyframesArguments(): ts.ObjectLiteralExpression[] {
  const result: ts.ObjectLiteralExpression[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.getText() === 'defineKeyframes') {
      const [definitions] = node.arguments;
      if (definitions && ts.isObjectLiteralExpression(definitions)) result.push(definitions);
    }
    ts.forEachChild(node, visit);
  };
  visit(parseSource('src/ui/styled/theme/keyframes.ts'));
  return result;
}
