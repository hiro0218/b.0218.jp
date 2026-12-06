// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// JAPANESE_TEXT_ROOT は、変異を入れた複製に検査を当てて、検出力を確かめるときだけ使う
const ROOT = process.env.JAPANESE_TEXT_ROOT ?? path.resolve(__dirname, '../..');

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
const TEST_FUNCTIONS = new Set(['test', 'it', 'describe']);
const IDENTIFIERS = /^[\w$.@/#:<>()[\]-]+( \/ [\w$.@/#:<>()[\]-]+)*$/;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src', 'build', 'tests'], {
  cwd: ROOT,
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => /\.(ts|tsx|mts|js|mjs)$/.test(file) && existsSync(path.join(ROOT, file)));

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(path.join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true);
}

function lineOf(source: ts.SourceFile, position: number): number {
  return source.getLineAndCharacterOfPosition(position).line + 1;
}

/** 和文でなくてよいコメント: 道具への指示、参照先(URL・@see)、コードの識別子だけのもの、`====` や `---- 識別子 ----` の区切り */
function isExempt(body: string): boolean {
  return (
    /^(oxlint|eslint|stylelint)-(disable|enable)/.test(body) ||
    /^@(ts-expect-error|ts-ignore|ts-nocheck|vitest-environment|jsxImportSource|see)\b/.test(body) ||
    /^(#|@)__PURE__/.test(body) ||
    /^https?:\/\/\S+$/.test(body) ||
    IDENTIFIERS.test(body) ||
    !/[A-Za-z]/.test(body) ||
    /^[-=]+ [\w$.-]+ [-=]+$/.test(body)
  );
}

function commentBody(raw: string): string {
  return raw
    .replace(/^\/\/\/?|^\/\*\*?|\*\/$/g, '')
    .split('\n')
    .map((line) => line.replace(/^\s*\*?\s?/, '').trim())
    .filter(Boolean)
    .join(' ');
}

function findComments(file: string): string[] {
  const source = parse(file);
  const text = source.getFullText();
  const ranges = new Map<number, ts.CommentRange>();
  const collect = (found: ts.CommentRange[] | undefined) => {
    for (const range of found ?? []) ranges.set(range.pos, range);
  };
  // getChildren は区切りの記号も返すので、`}` の直前のように、どの構文の前後でもない位置のコメントも拾える
  const visit = (node: ts.Node) => {
    // JSX の本文は `//` を含んでもコメントではない
    if (node.kind === ts.SyntaxKind.JsxText) return;
    collect(ts.getLeadingCommentRanges(text, node.pos));
    collect(ts.getTrailingCommentRanges(text, node.end));
    // `{/* ... */}` の式の無い JSX の波括弧の中は、どの子の前でもない
    if (ts.isJsxExpression(node) && !node.expression)
      collect(ts.getLeadingCommentRanges(text, node.getStart(source) + 1));
    for (const child of node.getChildren(source)) visit(child);
  };
  visit(source);

  return [...ranges.values()].flatMap((range) => {
    const body = commentBody(text.slice(range.pos, range.end));
    if (!body || JAPANESE.test(body) || isExempt(body)) return [];
    return [`${file}:${lineOf(source, range.pos)}: ${body}`];
  });
}

/** `test.each(table)('題', fn)` や `test.describe('題', fn)` の題と、describe の題か */
function testTitle(
  node: ts.CallExpression,
): { title: ts.StringLiteral | ts.TemplateLiteral; isDescribe: boolean } | undefined {
  let callee: ts.Expression = node.expression;
  let isDescribe = false;
  while (ts.isPropertyAccessExpression(callee) || ts.isCallExpression(callee)) {
    if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'describe') isDescribe = true;
    callee = callee.expression;
  }
  if (!ts.isIdentifier(callee) || !TEST_FUNCTIONS.has(callee.text)) return undefined;
  const [title] = node.arguments;
  if (!title || !(ts.isStringLiteral(title) || ts.isTemplateLiteral(title))) return undefined;
  return { title, isDescribe: isDescribe || callee.text === 'describe' };
}

/** 題のうち、`${...}` を除いた地の文 */
function staticText(title: ts.StringLiteral | ts.TemplateLiteral): string {
  if (ts.isStringLiteral(title) || ts.isNoSubstitutionTemplateLiteral(title)) return title.text;
  return [title.head.text, ...title.templateSpans.map((span) => span.literal.text)].join('');
}

function findTestTitles(file: string): string[] {
  const source = parse(file);
  const violations: string[] = [];
  const visit = (node: ts.Node) => {
    const found = ts.isCallExpression(node) ? testTitle(node) : undefined;
    if (found) {
      const text = staticText(found.title);
      // describe は対象の関数名だけを題にしてよい。地の文に英字が無い題は、値を差し込んで組み立てている
      const exempt = (found.isDescribe && IDENTIFIERS.test(text)) || !/[A-Za-z]/.test(text);
      if (!JAPANESE.test(text) && !exempt)
        violations.push(`${file}:${lineOf(source, found.title.getStart(source))}: ${found.title.getText(source)}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return violations;
}

function findStoryNames(file: string): string[] {
  const source = parse(file);
  return source.statements.flatMap((statement) => {
    if (!ts.isVariableStatement(statement)) return [];
    if (!statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return [];
    return statement.declarationList.declarations.flatMap((declaration) => {
      let initializer = declaration.initializer;
      while (initializer && (ts.isSatisfiesExpression(initializer) || ts.isAsExpression(initializer)))
        initializer = initializer.expression;
      if (!initializer || !ts.isObjectLiteralExpression(initializer)) return [];
      return initializer.properties.flatMap((property) => {
        if (!ts.isPropertyAssignment(property) || property.name.getText(source) !== 'name') return [];
        const value = property.initializer.getText(source);
        return JAPANESE.test(value) ? [] : [`${file}:${lineOf(source, property.getStart(source))}: ${value}`];
      });
    });
  });
}

test('src・build のコメントは和文で書く', () => {
  expect(files.filter((file) => /^(src|build)\//.test(file)).flatMap(findComments)).toEqual([]);
});

test('テストの題は和文で書く', () => {
  expect(files.filter((file) => /\.(test|spec)\.(ts|tsx)$/.test(file)).flatMap(findTestTitles)).toEqual([]);
});

test('story の name は和文で書く', () => {
  expect(files.filter((file) => file.endsWith('.stories.tsx')).flatMap(findStoryNames)).toEqual([]);
});
