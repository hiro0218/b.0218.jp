// @vitest-environment node
import postcss, { type AtRule, type Declaration, type Node, type Root } from 'postcss';
import ts from 'typescript';
import { lineOf, listFiles, parseSource, readRepoFile, TEST_OR_STORY } from './repoFiles';

const KEYFRAMES_FILE = 'src/ui/styled/theme/keyframes.ts';

// WCAG 2.3.3 の motion animation から外れる、色と不透明度の変化。表示の切り替えだけの値も動きを作らない
const NON_MOTION = new Set([
  'background-color',
  'border-color',
  'caret-color',
  'color',
  'content-visibility',
  'display',
  'fill',
  'opacity',
  'outline-color',
  'overlay',
  'stroke',
  'text-decoration-color',
  'visibility',
]);

// 対を持たない動きのうち、prefers-reduced-motion で止めるかをまだ決めていないもの。理由と並べて残し、決めたら止める指定を足して外す
const UNDECIDED = new Map([
  [
    'src/components/Page/Post/PostArticle.tsx: animation: scrollProgress 1ms linear both',
    'スクロールの位置を示す進捗バーで、時間ではなくスクロールで進む。止めると進捗を示さなくなる',
  ],
  [
    'src/ui/styles/components/table-scrollable.css: animation-name: table-scroll-fade',
    'スクロールの位置で左右のマスクの幅を変える。動くのはマスクだけで、表の位置と大きさは変わらない',
  ],
  [
    'src/components/Page/_shared/ArticleCard.tsx: transition: box-shadow var(--transition-slow)',
    '枠を描く box-shadow の色と太さ(1px から 2px)を変える。要素の位置と大きさは変わらない',
  ],
  [
    'src/ui/styles/base/index.css: transition: background-color var(--transition-slow), opacity var(--transition-slow), box-shadow var(--transition-slow), text-decoration-color var(--transition-slow)',
    'フォーカス枠の box-shadow が、太さ 0 から広がって現れる。要素の位置と大きさは変わらない',
  ],
]);

// 同じファイルの別の selector が、reduce で !important を付けて止めるもの。selector が別の要素を指す形なので、selector の並びでは対を結べない
const PAIRED_BY_IMPORTANT = new Map([
  [
    'src/components/UI/IconSwap.tsx: transition: opacity var(--icon-swap-duration) var(--icon-swap-ease), transform var(--icon-swap-duration) var(--icon-swap-ease)',
    'Root の `> [data-icon]` が IconSlot を指して止める',
  ],
  [
    'src/components/Page/_shared/PostTimeline.tsx: transition: top var(--resize-duration) var(--easings-ease-spring2), left var(--resize-duration) var(--easings-ease-spring2), width var(--resize-duration) var(--easings-ease-spring2), height var(--resize-duration) var(--easings-ease-spring2), transform var(--transition-fast), background-color var(--transition-fast), opacity var(--transition-fast)',
    'hover の `::after` を、状態を問わない `&::after` が止める',
  ],
]);

const files = listFiles(['src']).filter((file) => /\.(css|ts|tsx)$/.test(file) && !TEST_OR_STORY.test(file));

type StyleRoot = { root: Root; firstLine: number };

/** CSS ファイルの全体と、TS の `css`・`styled` のテンプレート。Panda は静的に抽出するので、テンプレートは補間を持たない */
function parseStyles(file: string): StyleRoot[] {
  if (file.endsWith('.css')) return [{ root: postcss.parse(readRepoFile(file), { from: file }), firstLine: 1 }];
  if (!/\b(css|styled)\s*[`.(]/.test(readRepoFile(file))) return [];
  const source = parseSource(file);
  const result: StyleRoot[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isTaggedTemplateExpression(node) && /^(css$|styled[.(])/.test(node.tag.getText(source))) {
      result.push({
        root: postcss.parse(node.template.getText(source).slice(1, -1), { from: file }),
        firstLine: lineOf(source, node.template.getStart(source)),
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return result;
}

const roots = new Map(files.map((file) => [file, parseStyles(file)]));

function keyText(name: ts.PropertyName): string {
  return ts.isStringLiteral(name) ? name.text : name.getText();
}

function objectValuedEntries(object: ts.ObjectLiteralExpression): [string, ts.ObjectLiteralExpression][] {
  return object.properties.flatMap((property) =>
    ts.isPropertyAssignment(property) && ts.isObjectLiteralExpression(property.initializer)
      ? [[keyText(property.name), property.initializer]]
      : [],
  );
}

function defineKeyframesArguments(source: ts.SourceFile): ts.ObjectLiteralExpression[] {
  const result: ts.ObjectLiteralExpression[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.getText() === 'defineKeyframes') {
      const [definitions] = node.arguments;
      if (definitions && ts.isObjectLiteralExpression(definitions)) result.push(definitions);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return result;
}

/** 各 keyframes の各コマが変える property。Panda の defineKeyframes と、CSS の @keyframes から集める */
function collectKeyframes(): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  for (const definitions of defineKeyframesArguments(parseSource(KEYFRAMES_FILE))) {
    for (const [name, frames] of objectValuedEntries(definitions)) {
      const properties = objectValuedEntries(frames).flatMap(([, frame]) =>
        frame.properties.flatMap((property) =>
          property.name ? [keyText(property.name).replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)] : [],
        ),
      );
      result.set(name, new Set(properties));
    }
  }
  for (const fileRoots of roots.values()) {
    for (const { root } of fileRoots) {
      root.walkAtRules('keyframes', (atRule) => {
        const properties = new Set<string>();
        atRule.walkDecls((decl) => {
          properties.add(decl.prop);
        });
        result.set(atRule.params, properties);
      });
    }
  }
  return result;
}

const keyframes = collectKeyframes();

const TIMING_KEYWORDS = new Set([
  'allow-discrete',
  'alternate',
  'alternate-reverse',
  'backwards',
  'both',
  'ease',
  'ease-in',
  'ease-in-out',
  'ease-out',
  'forwards',
  'infinite',
  'linear',
  'normal',
  'paused',
  'reverse',
  'running',
  'step-end',
  'step-start',
]);

/** shorthand の 1 項目のうち、時間・数・関数・キーワードでない最初の語(transition の property、animation の名前) */
function leadingIdent(item: string): string | undefined {
  return postcss.list.space(item).find((token) => /^-*[a-z][\w-]*$/i.test(token) && !TIMING_KEYWORDS.has(token));
}

type Family = 'transition' | 'animation';

function familyOf(prop: string): Family | undefined {
  if (prop.startsWith('transition')) return 'transition';
  if (prop.startsWith('animation')) return 'animation';
  return undefined;
}

function isZeroDuration(value: string): boolean {
  return postcss.list.comma(value).every((item) => /^0(\.0+1?)?(m?s)?$/.test(item));
}

/** 宣言が動きを作るか。定義の分からない keyframes は、動きを作るものとして扱う */
function makesMotion(decl: Declaration): boolean {
  const { value } = decl;
  if (value === 'none') return false;
  switch (decl.prop) {
    case 'transition':
      return postcss.list.comma(value).some((item) => !NON_MOTION.has(leadingIdent(item) ?? 'all'));
    case 'transition-property':
      return postcss.list.comma(value).some((property) => !NON_MOTION.has(property));
    case 'animation':
    case 'animation-name':
      return postcss.list.comma(value).some((item) => {
        const name = decl.prop === 'animation' ? leadingIdent(item) : item;
        if (!name || name === 'none') return false;
        const properties = keyframes.get(name);
        return !properties || [...properties].some((property) => !NON_MOTION.has(property));
      });
    default:
      return false;
  }
}

/** 宣言が、同じ family の動きを止めるか(動きのない値か、0.01s 以下の長さ) */
function stopsMotion(decl: Declaration): boolean {
  if (decl.prop === 'transition-duration' || decl.prop === 'animation-duration') return isZeroDuration(decl.value);
  if (['transition', 'transition-property', 'animation', 'animation-name'].includes(decl.prop))
    return !makesMotion(decl);
  return false;
}

function mediaAncestors(node: Node): AtRule[] {
  const result: AtRule[] = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && (parent as AtRule).name === 'media') result.push(parent as AtRule);
  }
  return result;
}

const REDUCE = /\(\s*prefers-reduced-motion:\s*reduce\s*\)/;
const ALLOW_MOTION =
  /\(\s*prefers-reduced-motion:\s*no-preference\s*\)|\bnot\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/;

/** 宣言を囲む rule の selector を外側から並べたもの。@media・@supports は飛ばす */
function selectorPath(node: Node): string[][] {
  const path: string[][] = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'rule') path.unshift(postcss.list.comma((parent as postcss.Rule).selector));
  }
  return path;
}

function covers(stopper: string[][], motion: string[][]): boolean {
  return (
    stopper.length === motion.length &&
    stopper.every((selectors, level) => motion[level]?.every((selector) => selectors.includes(selector)))
  );
}

function findUnpaired(): { key: string; line: number; importantStopperInFile: boolean }[] {
  return [...roots].flatMap(([file, fileRoots]) => {
    const importantStoppers = new Set<Family>();
    const unpaired = fileRoots.flatMap(({ root, firstLine }) => {
      const stoppers: { family: Family; path: string[][] }[] = [];
      const motions: { decl: Declaration; family: Family }[] = [];
      root.walkDecls((decl) => {
        const family = familyOf(decl.prop);
        if (!family) return;
        const media = mediaAncestors(decl);
        if (media.some((atRule) => ALLOW_MOTION.test(atRule.params))) return;
        if (media.some((atRule) => REDUCE.test(atRule.params))) {
          if (!stopsMotion(decl)) return;
          stoppers.push({ family, path: selectorPath(decl) });
          if (decl.important) importantStoppers.add(family);
          return;
        }
        if (makesMotion(decl)) motions.push({ decl, family });
      });
      return motions
        .filter(({ decl, family }) => {
          const path = selectorPath(decl);
          return !stoppers.some((stopper) => stopper.family === family && covers(stopper.path, path));
        })
        .map(({ decl, family }) => ({
          family,
          key: `${file}: ${decl.prop}: ${decl.value.replace(/\s+/g, ' ')}`,
          line: firstLine + (decl.source?.start?.line ?? 1) - 1,
        }));
    });
    // importantStopperInFile は内側で決めない。ファイルのすべてのテンプレートを歩き終えるまで、importantStoppers が決まらないため
    return unpaired.map(({ family, ...entry }) => ({
      ...entry,
      importantStopperInFile: importantStoppers.has(family),
    }));
  });
}

const unpairedMotions = findUnpaired();

test('位置・大きさ・形を変える transition と animation は、prefers-reduced-motion で止める対を持つ', () => {
  const violations = unpairedMotions
    .filter(({ key }) => !UNDECIDED.has(key) && !PAIRED_BY_IMPORTANT.has(key))
    .map(({ key, line }) => `${key} (${line} 行)`);

  expect(violations).toEqual([]);
});

test('!important で止めるとした動きは、同じファイルに reduce の !important の対を持つ', () => {
  const unpaired = new Map(unpairedMotions.map((entry) => [entry.key, entry]));

  expect([...PAIRED_BY_IMPORTANT.keys()].filter((key) => !unpaired.get(key)?.importantStopperInFile)).toEqual([]);
});

test('許可リストは、対を持たない動きだけを持つ', () => {
  const unpaired = new Set(unpairedMotions.map(({ key }) => key));

  expect([...UNDECIDED.keys()].filter((key) => !unpaired.has(key))).toEqual([]);
});
