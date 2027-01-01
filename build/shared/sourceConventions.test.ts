import { lstatSync, readlinkSync } from 'node:fs';
import path from 'node:path';
import postcss, { type Declaration, type Rule } from 'postcss';
import ts from 'typescript';
import { unstable_readConfig } from 'wrangler';
import {
  hasPublicEntry,
  isStyleTemplate,
  lineOf,
  listFiles,
  parseSource,
  readRepoFile,
  ROOT,
  TEST_OR_STORY,
} from './repoFiles';

const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;
const SOURCE_FILE = /\.[cm]?[jt]sx?$/;

const srcAll = listFiles(['src']);
const srcFiles = srcAll.filter((file) => SOURCE_FILE.test(file) && !file.endsWith('.d.ts'));
const srcNonTests = srcFiles.filter((file) => !TEST_FILE.test(file));
const srcProduct = srcFiles.filter((file) => !TEST_OR_STORY.test(file));
const tsxProduct = srcProduct.filter((file) => file.endsWith('.tsx'));

function* descendants(node: ts.Node): Generator<ts.Node> {
  yield node;
  for (const child of node.getChildren()) yield* descendants(child);
}

const nodeCache = new Map<string, ts.Node[]>();

/** ファイルの全ノード。1 つのファイルを複数のテストが調べるので、結果を使い回す */
function nodesOf(file: string): ts.Node[] {
  const cached = nodeCache.get(file);
  if (cached) return cached;
  const nodes = [...descendants(parseSource(file))];
  nodeCache.set(file, nodes);
  return nodes;
}

function at(file: string, node: ts.Node): string {
  const source = node.getSourceFile();
  return `${file}:${lineOf(source, node.getStart(source))}`;
}

/** `files` の中で `match` に当たるノードの位置。`label` を渡すと、位置のあとに足す */
function locate<T extends ts.Node>(
  files: readonly string[],
  match: (node: ts.Node) => node is T,
  label?: (node: T) => string,
): string[];
function locate(
  files: readonly string[],
  match: (node: ts.Node) => boolean,
  label?: (node: ts.Node) => string,
): string[];
function locate(files: readonly string[], match: (node: ts.Node) => boolean, label?: (node: ts.Node) => string) {
  return files.flatMap((file) =>
    nodesOf(file)
      .filter(match)
      .map((node) => (label ? `${at(file, node)}: ${label(node)}` : at(file, node))),
  );
}

type JsxTag = ts.JsxOpeningElement | ts.JsxSelfClosingElement;
const isJsxTag = (node: ts.Node): node is JsxTag => ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node);

function jsxAttribute(tag: JsxTag, name: string): ts.JsxAttribute | undefined {
  return tag.attributes.properties.find(
    (property): property is ts.JsxAttribute => ts.isJsxAttribute(property) && property.name.getText() === name,
  );
}

/** CSS ファイルと、CSS テンプレートの本文 */
const styleTexts = [
  ...srcProduct.flatMap((file) =>
    nodesOf(file)
      .filter(isStyleTemplate)
      .map((node) => ({ file, text: node.template.getText() })),
  ),
  ...srcAll.filter((file) => file.endsWith('.css')).map((file) => ({ file, text: readRepoFile(file) })),
];

/** export する値の名前(関数・変数・`export { }`)。型だけの export は含まない */
function exportedNames(file: string): string[] {
  return parseSource(file).statements.flatMap((statement) => {
    if (ts.isExportDeclaration(statement)) {
      const clause = statement.exportClause;
      if (statement.isTypeOnly || !clause || !ts.isNamedExports(clause)) return [];
      return clause.elements.filter((element) => !element.isTypeOnly).map((element) => element.name.text);
    }
    if (!ts.canHaveModifiers(statement)) return [];
    if (!ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return [];
    if (ts.isFunctionDeclaration(statement)) return [statement.name?.text ?? ''];
    return ts.isVariableStatement(statement)
      ? statement.declarationList.declarations.map((declaration) => declaration.name.getText())
      : [];
  });
}

describe("'use client' を付けるファイル", () => {
  // 'use client' を付けるのに、hook・イベントハンドラー・ブラウザ API のどれも使わないファイル
  const WITHOUT_CLIENT_FEATURE = new Map([
    [
      'src/components/UI/IconButton.tsx',
      'Tooltip へ渡す要素を Client Component の中で作る。Server Component が作った要素は lazy の node で届き、Tooltip の cloneElement で type が undefined になるため',
    ],
    ['src/components/UI/IconLink.tsx', 'IconButton.tsx と同じく、Tooltip へ渡す要素を Client Component の中で作るため'],
  ]);
  const BROWSER_GLOBALS = new Set([
    'window',
    'document',
    'navigator',
    'location',
    'history',
    'localStorage',
    'sessionStorage',
    'matchMedia',
    'getComputedStyle',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'IntersectionObserver',
    'ResizeObserver',
    'MutationObserver',
  ]);

  const isClientFile = (file: string) => {
    const [first] = parseSource(file).statements;
    return (
      !!first &&
      ts.isExpressionStatement(first) &&
      ts.isStringLiteral(first.expression) &&
      first.expression.text === 'use client'
    );
  };

  /** hook の呼び出し（`useRef<T>(` を含む）、on で始まる JSX の属性、ブラウザのグローバルの参照 */
  const usesClientFeature = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const callee = ts.isPropertyAccessExpression(node.expression) ? node.expression.name : node.expression;
      return ts.isIdentifier(callee) && /^use([A-Z]|$)/.test(callee.text);
    }
    if (ts.isJsxAttribute(node)) return /^on[A-Z]/.test(node.name.getText());
    if (!ts.isIdentifier(node) || !BROWSER_GLOBALS.has(node.text)) return false;
    const { parent } = node;
    return !(ts.isPropertyAccessExpression(parent) && parent.name === node) && !ts.isPropertyAssignment(parent);
  };

  test("'use client' のファイルは、hook・on* のイベントハンドラー・ブラウザ API のどれかを使う(Server Component を既定にし、client の JS を増やさないため)", () => {
    const needless = srcProduct
      .filter((file) => isClientFile(file) && !WITHOUT_CLIENT_FEATURE.has(file))
      .filter((file) => !nodesOf(file).some(usesClientFeature));

    expect(needless).toEqual([]);
  });

  test('許可リストのファイルは、まだ client の機能を使わない', () => {
    const stale = [...WITHOUT_CLIENT_FEATURE.keys()].filter(
      (file) => !srcProduct.includes(file) || !isClientFile(file) || nodesOf(file).some(usesClientFeature),
    );

    expect(stale).toEqual([]);
  });
});

describe('src/components の名前', () => {
  // 責務が読めない語。CodeBlock は HTML 要素の総称でなく、Markdown のコードブロックを指す固有の語なので除く
  const VAGUE_WORDS = new Set(['Block', 'Wrapper', 'Widget', 'Module', 'Text']);
  const vagueWords = (name: string) =>
    name
      .replaceAll('CodeBlock', '')
      .split(/(?=[A-Z])/)
      .filter((word) => VAGUE_WORDS.has(word));
  const components = srcFiles.filter((file) => file.startsWith('src/components/'));

  const componentNames = components.flatMap((file) => {
    const exported = TEST_OR_STORY.test(file) ? [] : exportedNames(file).filter((name) => /^[A-Z]/.test(name));
    return [path.basename(file).split('.')[0], ...exported].map((name) => ({ file, name }));
  });

  test('ファイル名と export する部品の名前に Block・Wrapper・Widget・Module・Text を使わない(何を受け持つかが名前から読めないため)', () => {
    const vague = componentNames
      .filter(({ name }) => vagueWords(name).length > 0)
      .map(({ file, name }) => `${file}: ${name}: ${vagueWords(name).join(', ')}`);

    expect(componentNames.length).toBeGreaterThan(0);
    expect(vague).toEqual([]);
  });

  test('ファイル名と export する部品の名前を、単独の Inner・Outer・Container にしない(何の内側・外側かが読めないため。SectionInner のように対象を表す語を付ける)', () => {
    const bare = componentNames
      .filter(({ name }) => /^(Inner|Outer|Container)$/.test(name))
      .map(({ file, name }) => `${file}: ${name}`);

    expect(bare).toEqual([]);
  });

  test('公開入口 Name.tsx と並ぶ Name/ の中のファイルは、名前を Name で始めない(ディレクトリ名と重なり、パスが長くなるだけのため)', () => {
    const fileSet = new Set(srcFiles);
    const prefixed = components.filter((file) => {
      const dir = path.dirname(file);
      return hasPublicEntry(dir, (entry) => fileSet.has(entry)) && path.basename(file).startsWith(path.basename(dir));
    });

    expect(prefixed).toEqual([]);
  });
});

test('Functional の部品は、script・link・meta・style・noscript か、部品か、null だけを描画する(視覚 DOM を持たない副作用の層なので、表示は UI・Page・App に置く)', () => {
  const ALLOWED = new Set(['script', 'link', 'meta', 'style', 'noscript']);
  const visual = locate(
    srcProduct.filter((file) => /^src\/components\/Functional\/[^/]+\.tsx$/.test(file)),
    (node): node is JsxTag =>
      isJsxTag(node) && /^[a-z]/.test(node.tagName.getText()) && !ALLOWED.has(node.tagName.getText()),
    (tag) => `<${tag.tagName.getText()}>`,
  );

  expect(visual).toEqual([]);
});

describe('dist の読み書き', () => {
  // dist.ts の readDist・writeDist を通さずに dist/ を触る所。どれも JSON を読み書きしない
  const DIRECT_DIST_ACCESS = new Map([
    ['build/shared/paths.ts', 'dist/ のパスを定義する'],
    ['build/shared/checkDist.ts', 'predev で dist/ の JSON の有無だけを確かめる'],
  ]);
  const buildFiles = listFiles(['build']).filter(
    (file) => SOURCE_FILE.test(file) && !TEST_FILE.test(file) && file !== 'build/shared/dist.ts',
  );
  const touchesDist = (node: ts.Node) =>
    (ts.isPropertyAccessExpression(node) &&
      node.expression.getText() === 'BUILD_PATHS' &&
      node.name.text.startsWith('dist')) ||
    (ts.isStringLiteralLike(node) && /^dist(\/|$)/.test(node.text));

  test('build で dist/ を読み書きするのは build/shared/dist.ts だけ(読み書きを DistFiles の型に通すため。ほかは readDist・writeDist を使う)', () => {
    const direct = locate(
      buildFiles.filter((file) => !DIRECT_DIST_ACCESS.has(file)),
      touchesDist,
      (node) => node.getText(),
    );

    expect(direct).toEqual([]);
  });

  test('許可リストのファイルは、まだ dist/ を直接触る', () => {
    const stale = [...DIRECT_DIST_ACCESS.keys()].filter(
      (file) => !buildFiles.includes(file) || !nodesOf(file).some(touchesDist),
    );

    expect(stale).toEqual([]);
  });
});

describe('CSS テンプレート', () => {
  test('css`` と styled.x`` に ${} の式を埋めない(値の切り替えは、hoist した定数から選ぶか CSS 変数で渡す)', () => {
    const interpolated = locate(srcNonTests, (node) => isStyleTemplate(node) && ts.isTemplateExpression(node.template));

    expect(locate(srcNonTests, isStyleTemplate).length).toBeGreaterThan(0);
    expect(interpolated).toEqual([]);
  });

  test('css`` と styled.x`` を関数の中で呼ばない(呼び出しごとにテンプレートを解析し、SSG では全ページ分の無駄な解析になるため。モジュールの直下に置く)', () => {
    const nested = locate(srcNonTests, (node) => {
      if (!isStyleTemplate(node)) return false;
      for (let current = node.parent; current; current = current.parent) {
        if (ts.isFunctionLike(current)) return true;
      }
      return false;
    });

    expect(nested).toEqual([]);
  });
});

/** `text` の規則のうち、セレクタが `selector` に当たるもの。入れ子の規則の宣言にも、walkDecls で届く */
function rulesMatching(text: string, selector: RegExp): Rule[] {
  const rules: Rule[] = [];
  // テンプレートは、前後のバッククォートを除いて解析する
  postcss.parse(text.startsWith('`') ? text.slice(1, -1) : text).walkRules(selector, (rule) => {
    rules.push(rule);
  });

  return rules;
}

function hasDeclaration(rule: Rule, property: string | RegExp, match: (declaration: Declaration) => boolean) {
  let isFound = false;
  rule.walkDecls(property, (declaration) => {
    isFound ||= match(declaration);
  });

  return isFound;
}

describe('状態の見た目', () => {
  test('無効の操作（:disabled・aria-disabled）の規則は、opacity で薄くする(有効な操作と同じ濃さのままだと、押せるように見えるため)', () => {
    const disabledRules = styleTexts.flatMap(({ file, text }) =>
      rulesMatching(text, /:disabled|\[aria-disabled=['"]true['"]\]/).map((rule) => ({ file, rule })),
    );

    const undimmed = disabledRules
      .filter(({ rule }) => !hasDeclaration(rule, 'opacity', () => true))
      .map(({ file }) => file);

    expect(disabledRules.length).toBeGreaterThan(0);
    expect(undimmed).toEqual([]);
  });

  // 面の値を決めているファイルと、変数を使えないファイル
  const HAND_WRITTEN_STATE_SURFACES = new Map([
    ['src/components/App/Search/SearchDialog/options.styles.ts', '未移行。選択中の行の面と一緒に直す'],
    [
      'src/components/Page/Archive/Chart.tsx',
      '行の面を、棒の色・文字の色と同じ時間で変える。面だけを層の時間にすると、棒より先に変わる',
    ],
    ['src/components/Page/NotFound/Content.tsx', '濃い面のボタン。黒を重ねる面は、濃い面の上で見えない'],
    ['src/components/UI/LinkPreview.tsx', '未移行。焦点の面と一緒に直す'],
    ['src/ui/styles/tools/index.css', '未移行。面の濃さが違い、iconControl の data-active の面との重なりと一緒に直す'],
  ]);
  const isSharedLayer = ({ prop, value }: Declaration) =>
    (prop === '--state-layer-color' && /^(?:var\(--state-layer-(?:hover|active)-color\)|transparent)$/.test(value)) ||
    (prop === 'background-color' && /^var\(--state-layer-(?:hover|active)-color\)$/.test(value));

  const handWritten = new Set(
    styleTexts
      .filter(({ text }) =>
        rulesMatching(text, /:(?:hover|active)\b/).some((rule) =>
          hasDeclaration(rule, /^(?:background|--state-layer-color$)/, (declaration) => !isSharedLayer(declaration)),
        ),
      )
      .map(({ file }) => file),
  );

  test('hover・active の規則は、面の色を --state-layer-color に --state-layer-hover-color・--state-layer-active-color で渡す(色を部品ごとに書くと、濃さと切り替わる速さがずれるため。class を付けられる要素は、stateLayerControl.ts の stateLayer か stateLayerControl を cx で重ねる)', () => {
    expect([...handWritten].filter((file) => !HAND_WRITTEN_STATE_SURFACES.has(file))).toEqual([]);
  });

  test('面を手書きする一覧のファイルは、まだ面を手書きしている(直したら、一覧から消す)', () => {
    expect([...HAND_WRITTEN_STATE_SURFACES.keys()].filter((file) => !handWritten.has(file))).toEqual([]);
  });

  /** 規則を直接包む規則。間の @media などは飛ばす */
  const ownerRule = (rule: Rule) => {
    let parent = rule.parent;
    while (parent && parent.type !== 'rule' && parent.type !== 'root') parent = parent.parent;

    return parent;
  };
  const isSurface = ({ value }: Declaration) => value !== 'transparent' && value !== 'none';
  // 押せない要素の hover
  const HOVER_ONLY_SURFACES = new Map([
    ['src/ui/styles/base/index.css: &:hover', '表の行。操作でなく、hover は読んでいる行を追うための面'],
  ]);

  test('hover で面を出す規則は、同じ要素の active の規則で、面を変えるか縮める(hover だけだと、押している間の面が hover のまま変わらず、タッチの画面では押しても何も変わらないため。押せない要素は、理由を付けて HOVER_ONLY_SURFACES に足す)', () => {
    const hoverOnly = styleTexts.flatMap(({ file, text }) => {
      // hover と active を別々に解析しない。包む規則が同じかを、同じ木のノードで比べるため
      const rules = rulesMatching(text, /:(?:hover|active)\b/);
      const pressed = new Set(
        rules
          .filter(
            (rule) =>
              rule.selector.includes(':active') &&
              hasDeclaration(rule, /^(?:background|--state-layer-color$|transform$|scale$)/, isSurface),
          )
          .map(ownerRule),
      );

      return rules
        .filter(
          (rule) =>
            rule.selector.includes(':hover') &&
            hasDeclaration(rule, /^(?:background|--state-layer-color$)/, isSurface) &&
            !pressed.has(ownerRule(rule)),
        )
        .map((rule) => `${file}: ${rule.selector}`);
    });

    expect(hoverOnly.filter((rule) => !HOVER_ONLY_SURFACES.has(rule))).toEqual([]);
    // 一覧に、もう当たらない行を残さない。直した要素の例外が残ると、後から同じ場所に足した hover だけの面を通すため
    expect([...HOVER_ONLY_SURFACES.keys()].filter((rule) => !hoverOnly.includes(rule))).toEqual([]);
  });
});

describe('data-* 属性', () => {
  // 値が式でも、属性の有無で選んでよいもの
  const PRESENCE_SELECTABLE = new Map([['data-card', '値は常にカードの種類の文字列で、false にならない']]);

  const expressionAttributes = new Set(
    tsxProduct.flatMap((file) =>
      nodesOf(file)
        .filter((node): node is ts.JsxAttribute => ts.isJsxAttribute(node))
        .filter((attribute) => attribute.name.getText().startsWith('data-'))
        .filter((attribute) => attribute.initializer && ts.isJsxExpression(attribute.initializer))
        .map((attribute) => attribute.name.getText()),
    ),
  );

  test('式で値を渡す data-* 属性を、CSS で [data-x] のように有無だけで選ばない(React は false を "false" として描画し、有無の選択は false のときも当たるため。[data-x=\'true\'] で選ぶ)', () => {
    const presenceOnly = styleTexts.flatMap(({ file, text }) =>
      Array.from(text.matchAll(/\[(data-[\w-]+)\]/g), ([, name]) => name)
        .filter((name) => expressionAttributes.has(name) && !PRESENCE_SELECTABLE.has(name))
        .map((name) => `${file}: [${name}]`),
    );

    expect(expressionAttributes.size).toBeGreaterThan(0);
    expect(presenceOnly).toEqual([]);
  });

  test('許可リストの属性は、まだ式で値を渡す', () => {
    expect([...PRESENCE_SELECTABLE.keys()].filter((name) => !expressionAttributes.has(name))).toEqual([]);
  });
});

test('src/app のルートグループは (ArchivePage)・(PostPage)・(SinglePage) だけ(ページの種類ごとに 1 つのグループに分けるため)', () => {
  const groups = new Set(
    srcAll
      .filter((file) => file.startsWith('src/app/'))
      .flatMap((file) => file.split('/').filter((segment) => /^\(.+\)$/.test(segment))),
  );

  expect([...groups].sort()).toEqual(['(ArchivePage)', '(PostPage)', '(SinglePage)']);
});

test('src/app の動的セグメント([x])の page・route は、generateStaticParams を export する(SSG で全ページをビルド時に生成するため)', () => {
  const dynamicRoutes = srcProduct.filter(
    (file) =>
      file.startsWith('src/app/') &&
      file.split('/').some((segment) => /^\[.+\]$/.test(segment)) &&
      /^(page|route)\.[jt]sx?$/.test(path.basename(file)),
  );
  expect(dynamicRoutes.length).toBeGreaterThan(0);
  expect(dynamicRoutes.filter((file) => !exportedNames(file).includes('generateStaticParams'))).toEqual([]);
});

describe('遅延読み込み', () => {
  const LAZY_LOADERS = new Map([
    [
      'src/components/App/Search/SearchProvider.tsx',
      '検索ダイアログは、開く操作(ボタンへの hover・focus、「/」と Cmd・Ctrl+K)のあとに必要になる。全ページの初期 JS に入れないため',
    ],
    [
      'src/components/App/Search/engineLoader.ts',
      '検索インデックス(dist/search.json)は、検索ダイアログを開くまで要らない。全ページの初期 JS に入れないため',
    ],
    [
      'src/components/UI/ZoomImage/Controller.tsx',
      'Dialog は react-aria の FocusScope などを含み、静的に import すると記事ページの初期 JS が増える。ズームは操作してから必要になるため',
    ],
  ]);

  /** import()・next/dynamic・React.lazy。import type と型の位置の import('x') は、JS を分けないので当たらない */
  const isLazyLoad = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) {
      return (
        !node.importClause?.isTypeOnly &&
        ts.isStringLiteral(node.moduleSpecifier) &&
        node.moduleSpecifier.text === 'next/dynamic'
      );
    }
    if (!ts.isCallExpression(node)) return false;
    const callee = node.expression;
    return callee.kind === ts.SyntaxKind.ImportKeyword || /^(React\.)?lazy$/.test(callee.getText());
  };

  test('import()・next/dynamic・React.lazy を使うのは、許可リストのファイルだけ(部品は静的に import し、初期 JS の増分が実測で大きいものだけを遅らせるため)', () => {
    const lazy = locate(
      srcProduct.filter((file) => !LAZY_LOADERS.has(file)),
      isLazyLoad,
      (node) => node.getText().split('\n')[0],
    );

    expect(lazy).toEqual([]);
  });

  test('許可リストのファイルは、まだ遅延読み込みを使う', () => {
    const stale = [...LAZY_LOADERS.keys()].filter(
      (file) => !srcProduct.includes(file) || !nodesOf(file).some(isLazyLoad),
    );

    expect(stale).toEqual([]);
  });
});

describe('行数・幅で打ち切る省略', () => {
  const TRUNCATING_FILES = new Map([
    ['src/components/UI/LinkPreview.tsx', '高さが固定で、題名とドメインを 1 行、説明を 1 行に収める'],
  ]);
  const TRUNCATION = /(?<![\w-])(?:-webkit-)?line-clamp\b|text-overflow\s*:\s*ellipsis\b/;
  const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '');

  const truncating = new Set(
    styleTexts.filter(({ text }) => TRUNCATION.test(withoutComments(text))).map(({ file }) => file),
  );

  test('line-clamp・text-overflow: ellipsis を使うのは、許可リストのファイルだけ(一覧のタイトルは全文を出すため)', () => {
    expect([...truncating].filter((file) => !TRUNCATING_FILES.has(file))).toEqual([]);
  });

  test('許可リストのファイルは、まだ省略を指定する', () => {
    expect([...TRUNCATING_FILES.keys()].filter((file) => !truncating.has(file))).toEqual([]);
  });
});

describe('採らない API と書き方', () => {
  test('部品の props に render を足さない(要素の差し替えは as で受けるため)', () => {
    const renderProps = locate(
      srcProduct.filter((file) => file.startsWith('src/components/')),
      (node) => ts.isPropertySignature(node) && node.name.getText() === 'render',
    );

    expect(renderProps).toEqual([]);
  });

  test('primitive/・behaviors/ のディレクトリを作らない(部品が小さく利用箇所も少ないので、hook は部品の本体に書き、層を足さない)', () => {
    const layered = srcAll.filter((file) =>
      file.split('/').some((segment) => /^(primitives?|behaviors?)$/.test(segment)),
    );

    expect(layered).toEqual([]);
  });

  // popover="hint" は oxlint.config.mts の react/forbid-dom-props が検査する
  test('<meta name="text-scale"> と metadata の text-scale を使わない(browserslist の下限が対応していない、実験的な指定のため)', () => {
    // JSX の name="text-scale" も、metadata の 'text-scale' も、文字列のリテラルとして当たる
    const textScale = locate(srcNonTests, (node) => ts.isStringLiteralLike(node) && node.text === 'text-scale');

    expect(textScale).toEqual([]);
  });

  test('JSX の style に background・font の shorthand を書かない(省いた sub-property を initial 値で上書きするため。longhand を使う)', () => {
    /** style={{ ... }} のオブジェクトの直下にあるか */
    const inStyleObject = ({ parent: object }: ts.Node) =>
      ts.isObjectLiteralExpression(object) &&
      ts.isJsxExpression(object.parent) &&
      ts.isJsxAttribute(object.parent.parent) &&
      object.parent.parent.name.getText() === 'style';
    const shorthands = locate(
      srcNonTests,
      (node) =>
        (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) &&
        /^['"]?(background|font)['"]?$/.test(node.name.getText()) &&
        inStyleObject(node),
    );

    expect(shorthands).toEqual([]);
  });

  test('JSX の <script> に src を付けない(外部の script は next/script の Script で読み、読み込みの時機を Next.js に任せるため)', () => {
    const rawScripts = locate(
      srcNonTests,
      (node) => isJsxTag(node) && node.tagName.getText() === 'script' && !!jsxAttribute(node, 'src'),
    );

    expect(rawScripts).toEqual([]);
  });

  test('src/hooks の hook は、テスト以外の 2 つ以上のファイルから import される(1 つの部品だけが使う hook は、その部品のディレクトリに置くため)', () => {
    const hooks = srcNonTests.filter((file) => /^src\/hooks\/[^/]+\.ts$/.test(file));
    const importers = (hook: string) => {
      const name = path.basename(hook, '.ts');
      return srcNonTests.filter((file) =>
        parseSource(file).statements.some(
          (statement) =>
            (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) &&
            statement.moduleSpecifier &&
            ts.isStringLiteral(statement.moduleSpecifier) &&
            statement.moduleSpecifier.text === `@/hooks/${name}`,
        ),
      );
    };
    const lonely = hooks
      .map((hook) => ({ hook, count: importers(hook).length }))
      .filter(({ count }) => count < 2)
      .map(({ hook, count }) => `${hook}: ${count}`);

    expect(hooks.length).toBeGreaterThan(0);
    expect(lonely).toEqual([]);
  });

  // oxlint の typescript/no-dynamic-delete にしない。`delete obj[key]` しか検出せず、`delete obj.key` と `delete obj['key']` を通すため
  test('本番コードで delete 演算子を使わない(キーを足し引きする辞書は Map にし、除外はスプレッドの残りで作る)', () => {
    const files = listFiles(['src', 'build', 'scripts']).filter(
      (file) => SOURCE_FILE.test(file) && !file.endsWith('.d.ts') && !TEST_OR_STORY.test(file),
    );

    expect(locate(files, ts.isDeleteExpression)).toEqual([]);
  });
});

describe('テストの書き方', () => {
  const tests = listFiles(['src', 'build', 'scripts', 'tests']).filter(
    (file) => SOURCE_FILE.test(file) && (TEST_FILE.test(file) || file.startsWith('tests/')),
  );

  test('test.fails・test.fail() の直前の行に、欠陥の原因をコメントで書く(直ったときに印を外す判断ができるように)', () => {
    const unexplained = locate(tests, (node) => {
      if (
        !ts.isPropertyAccessExpression(node) ||
        !/^(test|it)$/.test(node.expression.getText()) ||
        !/^fails?$/.test(node.name.text) ||
        !ts.isCallExpression(node.parent)
      )
        return false;
      const source = node.getSourceFile();
      const previous = source.text.split('\n')[lineOf(source, node.getStart()) - 2]?.trim() ?? '';
      return !previous.startsWith('//') && !previous.endsWith('*/');
    });

    expect(unexplained).toEqual([]);
  });
});

describe('コードコメント', () => {
  // styled のテンプレートの中の CSS コメントも調べるため、構文木でなく文字列から取り出す
  // 直前の文字を見るのは、文字列の中の URL と glob（'**/*.ts'）をコメントの始まりと取り違えないため
  const COMMENTS = [
    { files: /\.([cm]?[jt]sx?|css|jsonc)$/, comment: /(?<![\w*:'"`/])(?:\/\*[\s\S]*?\*\/|\/\/.*)/g },
    // uses: の行の版は、固定したハッシュがどの版かを示す注記なので調べない
    { files: /\.(sh|ya?ml)$/, comment: /(?<!\S)(?<!uses:.*)#.*/g },
  ];
  // 引用符で始まる値は、書式の例として許す
  const DATE = /(?<!["'`\d])20\d{2}[-/年]\d{1,2}(?!\d)/;
  // WCAG の番号は、達成基準の名前であって依存の版ではない
  const VERSION = /(?<!WCAG |[\d.])\d+\.\d+\.\d+(?![\d.])/;

  test('コメントに日付と依存の版番号を書かない(書いた時点でしか正しくなく、更新されずに残るため。理由と、その記述が要らなくなる条件を書く)', () => {
    const found = listFiles().flatMap((file) => {
      const pattern = COMMENTS.find(({ files }) => files.test(file))?.comment;
      if (!pattern) return [];
      const text = readRepoFile(file);
      return [...text.matchAll(pattern)].flatMap(({ 0: comment, index }) => {
        const stale = DATE.exec(comment) ?? VERSION.exec(comment);
        if (!stale) return [];
        const line = text.slice(0, index + stale.index).split('\n').length;
        return [`${file}:${line}: ${stale[0]}`];
      });
    });

    expect(found).toEqual([]);
  });
});

const workflows = listFiles(['.github/workflows']).filter((file) => /\.ya?ml$/.test(file));

// continue-on-error を置くのは vrt.yml の Run Playwright VRT の 1 か所だけ。PR では差分があっても、差分の収集・artifact の upload・PR へのコメントを続けるため。
// 一致する行ごとに 1 件を数えるので、vrt.yml の 2 か所目もほかのファイルの 1 か所目も失敗する
test('continue-on-error は vrt.yml の 1 か所にだけ置く(失敗した検査を成功として通さないため)', () => {
  const found = workflows.flatMap((file) =>
    readRepoFile(file)
      .split('\n')
      .filter((line) => /^\s*continue-on-error:/.test(line))
      .map(() => file),
  );

  expect(found).toEqual(['.github/workflows/vrt.yml']);
});

test('workflow の起動に pull_request_target を使わない(GitHub が公開リポジトリで既定で禁止していて、起動に失敗するため。pull_request を使い、Dependabot の PR で要る secrets は Dependabot の secrets にも登録する)', () => {
  const found = workflows.filter((file) =>
    readRepoFile(file)
      .split('\n')
      .some((line) => /^[^#]*\bpull_request_target\b/.test(line)),
  );

  expect(found).toEqual([]);
});

test('workflow は、最上位に permissions を書く(書かないと GITHUB_TOKEN がリポジトリの既定の書き込み権限を持つため。使う権限だけを書き、write-all にしない)', () => {
  const missing = workflows.filter((file) => !/^permissions:(?!\s*write-all)/m.test(readRepoFile(file)));

  expect(missing).toEqual([]);
});

test('CLAUDE.md と AGENTS.md は、.github/copilot-instructions.md へのシンボリックリンク(指示の実体を 1 つにするため)', () => {
  const targets = ['CLAUDE.md', 'AGENTS.md'].map((file) => {
    const full = path.join(ROOT, file);
    return `${file} -> ${lstatSync(full).isSymbolicLink() ? readlinkSync(full) : '(実体のファイル)'}`;
  });

  expect(targets).toEqual([
    'CLAUDE.md -> .github/copilot-instructions.md',
    'AGENTS.md -> .github/copilot-instructions.md',
  ]);
});

// wrangler が実際に解決する設定で比べる。env は routes を継承するため、wrangler.jsonc の字面だけでは判定できない
test('wrangler の preview 環境は本番のルートを持たず、本番と同じアセットの設定を使う(PR のプレビューが b.0218.jp を奪わず、本番と同じ配信を確かめられるように)', () => {
  const resolve = (env?: string) =>
    unstable_readConfig({ config: path.join(ROOT, 'wrangler.jsonc'), env }, { hideWarnings: true });
  const production = resolve();
  const preview = resolve('preview');

  expect(production.routes?.length).toBeGreaterThan(0);
  expect({
    routes: preview.routes,
    workers_dev: preview.workers_dev,
    assets: preview.assets,
    compatibility_date: preview.compatibility_date,
  }).toEqual({
    routes: [],
    workers_dev: true,
    assets: production.assets,
    compatibility_date: production.compatibility_date,
  });
});

// --env を省いた deploy は最上位の routes を使う。プレビューで省くと、PR の Worker が b.0218.jp を奪う
test('workflow の wrangler deploy は、本番が最上位の環境、プレビューが preview 環境を指定する', () => {
  const found = workflows
    .flatMap((file) =>
      readRepoFile(file)
        .split('\n')
        .filter((line) => !line.trim().startsWith('#') && /wrangler deploy\b/.test(line))
        .map((line) => `${file}: ${line.match(/--env[= ]("[^"]*"|\S+)/)?.[1] ?? '(指定なし)'}`),
    )
    .toSorted();

  expect(found).toEqual(['.github/workflows/deploy.yml: ""', '.github/workflows/preview.yml: preview']);
});

// 食い違っても、削除側は「Worker が無い」を成功にするため、Worker が残ることに workflow の結果からは気づけない
test('プレビューを作る workflow と削除する workflow は、Worker 名・concurrency・対象の PR の条件が同じ', () => {
  const sharedLines = (lines: string[]) =>
    lines
      .filter((line) => /^\s*(if: github\.event\.pull_request|group:|cancel-in-progress:|WORKER_NAME:)/.test(line))
      .map((line) => line.trim())
      .toSorted();
  // preview.yml は cwv など deploy 以外の job も concurrency を持つため、deploy の範囲だけを照合する。
  // 並べ替えて比べる。deploy の `if:` と concurrency の並びが、削除側と異なるため
  const previewLines = readRepoFile('.github/workflows/preview.yml').split('\n');
  const start = previewLines.indexOf('  deploy:');
  const nextJob = previewLines.findIndex((line, index) => index > start && /^ {2}[\w-]+:$/.test(line));
  const deploy = sharedLines(previewLines.slice(start, nextJob === -1 ? undefined : nextJob));

  expect(deploy).toHaveLength(4);
  expect(sharedLines(readRepoFile('.github/workflows/preview-cleanup.yml').split('\n'))).toEqual(deploy);
});

// 拡張子が .html 1 つのファイルは、Cloudflare Workers が拡張子なしの URL へ転送する。所有権の確認は転送をたどらず、失敗する
test('public/ の HTML は、/<名前>.html のまま返るように <名前>.html.html で置く', () => {
  const redirected = listFiles(['public']).filter((file) => file.endsWith('.html') && !file.endsWith('.html.html'));

  expect(redirected).toEqual([]);
});
