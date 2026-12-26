import path from 'node:path';
import ts from 'typescript';
import {
  defineKeyframesArguments,
  keyText,
  listFiles,
  objectLiteralDeclarations,
  parseSource,
  readRepoFile,
  TEST_OR_STORY,
} from './repoFiles';

// knip は export と依存だけを調べ、部品の props・デザイントークン・public/ のファイルが使われなくなっても落ちない

const src = listFiles(['src']).filter((file) => /\.(tsx?|css)$/.test(file) && !file.endsWith('.d.ts'));
const product = src.filter((file) => !TEST_OR_STORY.test(file));

function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

describe('部品の props', () => {
  // 部品の story とテストは、props を使う側に数えない。画面から渡されなくなった props が残るため。src/stories/ は部品を使って画面を組むので数える
  const callers = src.filter(
    (file) => file.endsWith('.tsx') && (!TEST_OR_STORY.test(file) || file.startsWith('src/stories/')),
  );
  const sources = new Set(src);

  /** 部品を `<ファイル>: <名前>` で表す関数。同じ名前の部品が別のファイルにもあるので、import 元のファイルまでたどる */
  function componentIds(file: string): (name: string) => string {
    const imported = new Map<string, string>();
    for (const statement of parseSource(file).statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const specifier = statement.moduleSpecifier.text;
      const base = specifier.startsWith('.')
        ? path.join(path.dirname(file), specifier)
        : specifier.replace(/^@\//, 'src/');
      const from = [`${base}.tsx`, `${base}.ts`, `${base}/index.tsx`].find((candidate) => sources.has(candidate));
      const bindings = statement.importClause?.namedBindings;
      if (!from || !bindings || !ts.isNamedImports(bindings)) continue;
      for (const { name, propertyName } of bindings.elements) {
        imported.set(name.text, `${from}: <${(propertyName ?? name).text}>`);
      }
    }
    return (name) => imported.get(name) ?? `${file}: <${name}>`;
  }

  const passed = new Map<string, Set<string>>();
  // spread を受ける部品と、JSX のタグ以外で値として参照される部品は、渡される props を構文だけでは決められない
  const undecidable = new Set<string>();

  const isPlainReference = (node: ts.Identifier) => {
    const { parent } = node;
    return (
      ts.isJsxOpeningLikeElement(parent) ||
      ts.isJsxClosingElement(parent) ||
      ts.isImportSpecifier(parent) ||
      ts.isExportSpecifier(parent) ||
      ts.isTypeReferenceNode(parent) ||
      ts.isTypeQueryNode(parent) ||
      ts.isPropertyAccessExpression(parent) ||
      ts.isDeclarationStatement(parent) ||
      (ts.isVariableDeclaration(parent) && parent.name === node)
    );
  };

  for (const file of callers) {
    const idOf = componentIds(file);
    walk(parseSource(file), (node) => {
      if (ts.isIdentifier(node) && /^[A-Z]/.test(node.text) && !isPlainReference(node))
        undecidable.add(idOf(node.text));
      if (!ts.isJsxOpeningLikeElement(node)) return;
      const id = idOf(node.tagName.getText());
      const props = passed.get(id) ?? new Set<string>();
      passed.set(id, props);
      if (ts.isJsxOpeningElement(node)) props.add('children');
      for (const attribute of node.attributes.properties) {
        if (ts.isJsxSpreadAttribute(attribute)) undecidable.add(id);
        else props.add(attribute.name.getText());
      }
    });
  }

  /** ファイルの直下で宣言した部品と、その props の型 */
  function componentsOf(file: string): { id: string; type: ts.TypeNode }[] {
    const functions = parseSource(file).statements.flatMap((statement): [ts.Node | undefined, ts.Node][] => {
      if (ts.isFunctionDeclaration(statement)) return [[statement.name, statement]];
      if (!ts.isVariableStatement(statement)) return [];
      return statement.declarationList.declarations.flatMap(({ name, initializer }) =>
        initializer ? [[name, initializer]] : [],
      );
    });
    return functions.flatMap(([name, fn]) => {
      const type = ts.isFunctionDeclaration(fn) || ts.isArrowFunction(fn) ? fn.parameters[0]?.type : undefined;
      return name && type ? [{ id: `${file}: <${name.getText()}>`, type }] : [];
    });
  }

  /** props の型に書いたメンバー。別のファイルの型と、Omit などで作る型のメンバーは含まない */
  function membersOf(file: string, type: ts.TypeNode): readonly ts.TypeElement[] {
    if (ts.isTypeLiteralNode(type)) return type.members;
    if (ts.isIntersectionTypeNode(type)) return type.types.flatMap((part) => membersOf(file, part));
    if (!ts.isTypeReferenceNode(type)) return [];
    const name = type.typeName.getText();
    return parseSource(file).statements.flatMap((statement) => {
      if (ts.isInterfaceDeclaration(statement) && statement.name.text === name) return [...statement.members];
      return ts.isTypeAliasDeclaration(statement) && statement.name.text === name
        ? [...membersOf(file, statement.type)]
        : [];
    });
  }

  const checked = product
    .filter((file) => file.endsWith('.tsx'))
    .flatMap((file) =>
      componentsOf(file)
        .filter(({ id }) => passed.has(id) && !undecidable.has(id))
        .map(({ id, type }) => ({ id, members: membersOf(file, type) })),
    );

  test('部品の props は、story とテスト以外の呼び出しのどれかが渡す(渡されない props は、型と、その値で分かれる実装ごと消す)', () => {
    const unused = checked.flatMap(({ id, members }) =>
      members.flatMap((member) => {
        const prop = member.name && keyText(member.name);
        return prop && !passed.get(id)?.has(prop) ? [`${id} の ${prop}`] : [];
      }),
    );

    expect(checked.length).toBeGreaterThan(0);
    expect(unused).toEqual([]);
  });
});

describe('デザイントークン', () => {
  const THEME = 'src/ui/styled/theme';
  // 段でそろえた尺度。使う段だけを残すと間の段が抜けるので、段ごとには調べない
  const SCALES = new Set(['fontSizes', 'lineHeights', 'radii', 'shadows', 'spacing'].map((name) => `tokens/${name}`));
  // ダークモードに対応するときに使う。消さないと docs/design-system/principles.md で決めている
  const FOR_DARK_MODE = ['colors.grayDark', 'colors.grayDarkA'];

  const styles = product.map(readRepoFile).join('\n');
  const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  const keysOf = (object: ts.ObjectLiteralExpression) =>
    object.properties.flatMap(({ name }) => (name ? [keyText(name)] : []));

  /** `export default` した、トークンのオブジェクトの名前。色は色相(`colors.gray`)までで、その中の段は含まない */
  const tokens = product.flatMap((file) => {
    const group = path.relative(THEME, file).replace(/\.ts$/, '');
    if (!/^(tokens|semanticTokens)\/\w+$/.test(group) || SCALES.has(group)) return [];
    const source = parseSource(file);
    const exported = source.statements.find(ts.isExportAssignment)?.expression.getText();
    return objectLiteralDeclarations(source)
      .filter(({ name }) => name === exported)
      .flatMap(({ object }) => keysOf(object).map((key) => ({ category: path.basename(group), key })));
  });

  const isUsed = ({ category, key }: { category: string; key: string }) =>
    new RegExp(String.raw`--${kebab(category)}-${kebab(key)}(-\d+)?(?![\w-])|\{${category}\.${key}[.}]`).test(styles);
  const unused = tokens.filter((token) => !isUsed(token)).map(({ category, key }) => `${category}.${key}`);

  test('トークンは、CSS 変数(--colors-gray-100)か参照({colors.gray.100})で使う(使わないトークンは消す。色は色相ごとに調べ、段でそろえた尺度は調べない)', () => {
    expect(tokens.length).toBeGreaterThan(0);
    expect(unused.filter((name) => !FOR_DARK_MODE.includes(name))).toEqual([]);
  });

  test('ダークモード用に残すトークンは、まだ使われていない(使い始めたら FOR_DARK_MODE から外す)', () => {
    expect(FOR_DARK_MODE.filter((name) => !unused.includes(name))).toEqual([]);
  });

  test('keyframes.ts の keyframes は、animation か animation-name で使う(使わない keyframes は消す)', () => {
    const names = defineKeyframesArguments().flatMap(keysOf);
    const animations = Array.from(styles.matchAll(/animation(?:-name|Name)?['"]?\s*:([^;}]*)/g), ([, value]) => value);

    expect(names.length).toBeGreaterThan(0);
    expect(
      names.filter((name) => !animations.some((value) => new RegExp(String.raw`\b${name}\b`).test(value))),
    ).toEqual([]);
  });
});

test('public/ のファイルは、コードか設定のどれかがファイル名で参照する(参照の無いファイルは消す。外部サービスが所有者の確認に読む <名前>.html.html は除く)', () => {
  const files = listFiles();
  const inPublic = files.filter((file) => file.startsWith('public/'));
  // ブラウザ・クローラー・Cloudflare が決まった名前で読みに来るので、参照が要らない
  const WELL_KNOWN = new Set(['_headers', '_redirects', 'robots.txt', 'favicon.ico']);
  const readers = files
    .filter((file) => /\.([cm]?[jt]sx?|css|jsonc?|xml|html|webmanifest|sh|ya?ml)$|\/_(headers|redirects)$/.test(file))
    .filter((file) => file !== 'package-lock.json' && !TEST_OR_STORY.test(file))
    .map(readRepoFile)
    .join('\n');

  // 前の文字まで見る。icon.png が、別のファイル app-icon.png の参照に当たらないように
  const isReferenced = (name: string) => ['/', "'", '"', '`'].some((before) => readers.includes(`${before}${name}`));

  const unused = inPublic.filter((file) => {
    const name = path.basename(file);
    return !WELL_KNOWN.has(name) && !name.endsWith('.html.html') && !isReferenced(name);
  });

  expect(inPublic.length).toBeGreaterThan(0);
  expect(unused).toEqual([]);
});
