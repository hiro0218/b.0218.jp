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

export const MD_LINK = /\]\(([^)\s]+)\)/g;

// CLAUDE.md と AGENTS.md は実体へのシンボリックリンクなので、実体の中のリンクはリポジトリの根から読まれる
export const linkBase = (doc: string) => (doc === '.github/copilot-instructions.md' ? '' : path.dirname(doc));

const parsed = new Map<string, ts.SourceFile>();

/** 1 つのファイルを複数のテストが調べるので、パースの結果を使い回す */
export function parseSource(file: string): ts.SourceFile {
  const cached = parsed.get(file);
  if (cached) return cached;
  const source = ts.createSourceFile(file, readRepoFile(file), ts.ScriptTarget.Latest, true);
  parsed.set(file, source);
  return source;
}

export function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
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
export function hasPublicEntry(dir: string, exists: (file: string) => boolean): boolean {
  return ['.tsx', '.ts'].some((extension) => exists(`${dir}${extension}`));
}

export function keyText(name: ts.PropertyName): string {
  return ts.isStringLiteral(name) ? name.text : name.getText();
}

/** `css` と `styled.x`・`styled(X)` のタグ付きテンプレート */
export function isStyleTemplate(node: ts.Node): node is ts.TaggedTemplateExpression {
  return ts.isTaggedTemplateExpression(node) && /^(css$|styled[.(])/.test(node.tag.getText());
}

/** keyframes.ts の `defineKeyframes` に渡すオブジェクト */
export function defineKeyframesArguments(): ts.ObjectLiteralExpression[] {
  const result: ts.ObjectLiteralExpression[] = [];
  walk(parseSource('src/ui/styled/theme/keyframes.ts'), (node) => {
    if (ts.isCallExpression(node) && node.expression.getText() === 'defineKeyframes') {
      const [definitions] = node.arguments;
      if (definitions && ts.isObjectLiteralExpression(definitions)) result.push(definitions);
    }
  });
  return result;
}
