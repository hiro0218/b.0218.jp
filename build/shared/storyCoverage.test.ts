// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// STORY_COVERAGE_ROOT は、過去のコミットを展開した木に検査を当てて、検出力を確かめるときだけ使う
const ROOT = process.env.STORY_COVERAGE_ROOT ?? path.resolve(__dirname, '../..');

const UI_DIR = 'src/components/UI/';

// story を持たない UI の公開入口
const WITHOUT_STORY = new Map([
  ['src/components/UI/IconSwap.tsx', 'aria-hidden の部品で、2 つの状態の見た目は CopyFeedbackIcon の story が示す'],
  [
    'src/components/UI/CodeBlock.tsx',
    '見た目を本文の CSS(post-content)と build の Shiki の出力が決め、story だけでは本文と同じ表示にならない',
  ],
]);

// title がパスと合わない既存の story。title を変えると story の ID が変わり、VRT の基準画像を撮り直すことになるので、基準画像の更新と同時に直す
const TITLE_MISMATCHES = new Set([
  'src/components/App/Logo.stories.tsx',
  'src/components/Page/Post/Likes.stories.tsx',
  'src/components/Page/_shared/ArticleCard.stories.tsx',
  'src/components/Page/_shared/Date.stories.tsx',
  'src/components/Page/_shared/Tag.stories.tsx',
  'src/components/UI/Avatar/AvatarGroup.stories.tsx',
]);

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src'], {
  cwd: ROOT,
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => file && existsSync(path.join(ROOT, file)));
const fileSet = new Set(files);
const stories = files.filter((file) => file.endsWith('.stories.tsx'));

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(path.join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true);
}

/** 配置型 B の内部実装(入口 `Name.tsx` と並ぶ `Name/` の中)を除いた、UI の .tsx */
function listUiEntries(): Array<string> {
  return files.filter((file) => {
    if (!file.startsWith(UI_DIR) || !file.endsWith('.tsx') || /\.(test|stories)\.tsx$/.test(file)) return false;
    return !fileSet.has(`${path.dirname(file)}.tsx`);
  });
}

/** story ファイルのパスから求めた title。`_shared` は層の中の共有置き場なので title に含めず、`Avatar/Avatar` のような重なりは 1 つにする */
function expectedTitle(file: string): string {
  const segments = file
    .replace(/^src\/components\//, '')
    .replace(/\.stories\.tsx$/, '')
    .split('/')
    .filter((segment) => segment !== '_shared');
  if (segments.length >= 2 && segments.at(-1) === segments.at(-2)) segments.pop();
  return segments.join('/');
}

function objectProperty(object: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  for (const property of object.properties) {
    if (ts.isPropertyAssignment(property) && property.name.getText() === name) return property.initializer;
  }
  return undefined;
}

function hasTag(object: ts.ObjectLiteralExpression | undefined, tag: string): boolean {
  const tags = object && objectProperty(object, 'tags');
  return (
    !!tags && ts.isArrayLiteralExpression(tags) && tags.elements.some((e) => ts.isStringLiteral(e) && e.text === tag)
  );
}

function unwrap(expression: ts.Expression | undefined): ts.ObjectLiteralExpression | undefined {
  let current = expression;
  while (current && (ts.isSatisfiesExpression(current) || ts.isAsExpression(current))) current = current.expression;
  return current && ts.isObjectLiteralExpression(current) ? current : undefined;
}

type StoryFile = {
  meta?: ts.ObjectLiteralExpression;
  stories: Array<{ name: string; object: ts.ObjectLiteralExpression }>;
};

function readStoryFile(file: string): StoryFile {
  const source = parse(file);
  const result: StoryFile = { stories: [] };
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    const exported = statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    for (const declaration of statement.declarationList.declarations) {
      const object = unwrap(declaration.initializer);
      if (!object) continue;
      if (declaration.name.getText() === 'meta') result.meta = object;
      else if (exported) result.stories.push({ name: declaration.name.getText(), object });
    }
  }
  return result;
}

test('UI の公開入口は、同じディレクトリに同名の story を持つ', () => {
  const missing = listUiEntries().filter(
    (entry) => !WITHOUT_STORY.has(entry) && !fileSet.has(entry.replace(/\.tsx$/, '.stories.tsx')),
  );

  expect(missing).toEqual([]);
});

test('story の title は、層とパスに合わせる', () => {
  const mismatches = stories
    .filter((file) => file.startsWith('src/components/') && !TITLE_MISMATCHES.has(file))
    .flatMap((file) => {
      const { meta } = readStoryFile(file);
      const title = meta && objectProperty(meta, 'title');
      const actual = title && ts.isStringLiteral(title) ? title.text : undefined;
      return actual === expectedTitle(file) ? [] : [`${file}: ${actual} (期待: ${expectedTitle(file)})`];
    });

  expect(mismatches).toEqual([]);
});

test('play を持つ story と Design Tokens の story は、!manifest のタグで AI manifest から外す', () => {
  const violations = stories.flatMap((file) => {
    const { meta, stories: entries } = readStoryFile(file);
    if (hasTag(meta, '!manifest')) return [];
    const designTokens = file.startsWith('src/stories/design-tokens/');
    return entries
      .filter(({ object }) => (designTokens || objectProperty(object, 'play')) && !hasTag(object, '!manifest'))
      .map(({ name }) => `${file}: ${name}`);
  });

  expect(violations).toEqual([]);
});

test('UI の公開入口が export する部品は、@summary 付きの JSDoc を持つ', () => {
  const missing = listUiEntries().flatMap((file) => {
    const source = parse(file);
    return source.statements.flatMap((statement) => {
      if (
        !ts.canHaveModifiers(statement) ||
        !ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
      )
        return [];
      // 部品は function 宣言と、アロー関数を入れた const の両方で書かれている
      const components: Array<{ name: string; node: ts.Node }> = [];
      if (ts.isFunctionDeclaration(statement) && statement.name)
        components.push({ name: statement.name.text, node: statement });
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          const { initializer } = declaration;
          if (initializer && (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer)))
            components.push({ name: declaration.name.getText(), node: declaration });
        }
      }
      return components
        .filter(({ name }) => /^[A-Z]/.test(name))
        .filter(({ node }) => !ts.getJSDocTags(node).some((tag) => tag.tagName.text === 'summary'))
        .map(({ name }) => `${file}: ${name}`);
    });
  });

  expect(missing).toEqual([]);
});

test('許可リストは、実在するファイルだけを持つ', () => {
  expect([...WITHOUT_STORY.keys(), ...TITLE_MISMATCHES].filter((file) => !fileSet.has(file))).toEqual([]);
});
