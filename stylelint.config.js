const COLOR_TOKEN =
  '色は var(--colors-*) のトークンから選んでください。トークンの外の色は、載る面ごとに 4.5:1 を確かめた段から外れるため';
const WEB_FONT = 'Web フォントは読み込みません。端末にある書体を使い、書体はトークンから選びます';
const WEB_FONT_AXES = 'Web フォントを読み込まず端末にある書体を使うので、軸を持つ書体が当たるとは限らないため';
const NO_DECORATION = '使う箇所が無く、装飾を抑えるため';

// 採らない指定と、その理由。使う箇所ができたら、ここから外す
const NOT_ADOPTED_PROPERTIES = {
  'text-fit': 'Chromium 系だけが対応する実験的な指定で、Firefox と Safari が対応していないため',
  hyphens: '英語の段落を扱う部品が無いため',
  '/text-stroke/': `縁取り文字は${NO_DECORATION}`,
  'font-size-adjust': '和文を含む要素では、欧文の書体の比で和文の字も拡大・縮小されるため',
  'font-optical-sizing': WEB_FONT_AXES,
  'font-variation-settings': WEB_FONT_AXES,
  'font-variant-caps': `スモールキャップは${NO_DECORATION}`,
};
const NOT_ADOPTED_VALUE_REASONS = {
  'hanging-punctuation': 'いまの allow-end で足り、last を足すと列の幅が変わるため',
  'text-autospace': '日付は数字と記号だけで、アキを入れる和文が無いため',
  'text-indent': '「※」の注釈を扱う部品が無いため',
  'text-transform': `大文字のユーティリティは${NO_DECORATION}`,
};
// 入れ子の & は展開せずに調べるので、base CSS の body の中の :is(&):has(dialog[open]) には当たらない。
// その規則が /archive の読み込みで全要素の再計算を起こさないことは、トレースで確かめた
const NOT_ADOPTED_SELECTORS = {
  '/(^|[\\s>+~,(])(:root|html|body|\\*)([.#:[][^\\s>+~,]*)?:has\\(/':
    ':has() を文書全体に付けています。main や部品など、範囲の狭い要素に付けてください。HTML の読み込み中に要素が挿入されるたびに、全要素のスタイルが計算し直されるためです',
  '/\\.-w?br\\b/':
    '手動の改行指定は採らない指定です。手動で改行を決める見出しが部品に無いため。記事の本文の改行は _article の側で決める',
};

/** `table` のキー（文字列か、/ で囲んだ正規表現）のうち、`name` に当たるものの値 */
function reasonFor(table, name) {
  const key = Object.keys(table).find((pattern) =>
    pattern.startsWith('/') ? new RegExp(pattern.slice(1, -1)).test(name) : pattern === name,
  );
  return key === undefined ? '' : table[key];
}

const TOKEN_VALUES = {
  'font-family': ['/^var\\(--fonts-/', 'inherit'],
  'font-size': ['/^var\\(--font-sizes-/', '1em', 'inherit'],
  'font-weight': ['/^var\\(--font-weights-/', 'inherit'],
  'letter-spacing': ['/^var\\(--letter-spacings-/', 'normal', 'inherit'],
  // 単位のない値は 0 と 1 だけ。1 より大きい倍率は、文章の行の高さのトークンにある
  'line-height': ['/^var\\(--(line-heights|grid-line-height)-/', '0', '1', 'inherit'],
  'border-radius': ['/^var\\(--radii-(sm|md|full)\\)$/', '0', 'inherit'],
};

// 0 と -1 は、疑似要素を親の背面へ回す用途で、段の数値ではない。段の名前は src/ui/styled/theme/tokens/zIndex.ts のキーと同じにする（designTokens.test.ts が照合する）
const Z_INDEX_VALUES = [
  '/^var\\(--z-index-(base|header|overlay)\\)$/',
  'calc(var(--z-index-header) + 1)',
  '0',
  '-1',
  'auto',
  'inherit',
];

const ALLOWED_VALUES = {
  ...TOKEN_VALUES,
  'z-index': Z_INDEX_VALUES,
  '/^border(?!-radius|-collapse|-spacing)/': ['none', '0'],
  // box-shadow を none だけにしない。outline が箱に切られる所では、フォーカス枠を box-shadow で描くため
  'box-shadow': [
    'none',
    'var(--focus-ring-shadow)',
    '/^(inset )?0 0 0 var\\(--border-widths-medium\\) var\\(--colors-focus-ring\\)$/',
  ],
};

const ALLOWED_VALUES_OPTIONS = {
  message: (name, value) => {
    if (name === 'z-index') {
      return `"${name}: ${value}" は使えない値です。重なり順は --z-index-*（base・header・overlay）から選んでください。段の数値を直接書くと、部品どうしの前後がトークンの外で決まるためです。ヘッダーより前に出すものは calc(var(--z-index-header) + 1) で書きます`;
    }
    if (!Object.hasOwn(TOKEN_VALUES, name)) {
      return `"${name}: ${value}" は影か枠線です。影と枠線は使わず、面（塗り）と余白で情報を分けてください。線はフォーカス枠とリンクの下線に限ります。見た目で主張せず、文字と余白で構造が分かるようにするためです`;
    }
    if (name === 'line-height') {
      return `"${name}: ${value}" は使えない値です。行の高さは --line-heights-*・--grid-line-height-* のトークンから選んでください。単位のない値は 0 と 1 だけで、1 は行の箱を伸ばしたくない小さな要素（code・sup・::marker、1 行に収まる数字やアイコンの箱）に限ります。文章に 1 を使うと行が詰まるためです`;
    }
    if (name === 'font-weight') {
      return `"${name}: ${value}" は使えない値です。太さは --font-weights-* のトークンか inherit で指定してください。数値やキーワードを直接書くと、400・700 の 2 段（900 は Display だけ）の外の太さが入るためです`;
    }
    if (name === 'border-radius') {
      return `"${name}: ${value}" は使えない値です。角丸は --radii-sm（4px）・--radii-md（8px）・--radii-full の 3 段だけを使います`;
    }
    return `"${name}: ${value}" は使えない値です。書体・文字の大きさ・字間は --fonts-*・--font-sizes-*・--letter-spacings-* のトークンから選んでください。値を直接書くと、トークンで決めた段の外の値が入るためです`;
  },
};

// 色相は Alert のような状態色の部品に限る
const HUE = /--colors-(accent|blue|grass|green|orange|pink|purple|red|sky|yellow)-/;
const GRAY_1000 = /--colors-gray-1000\)/;
const LIGHT_GRAY = /--colors-gray-(25|50|75|100|200|300|400|500|600)\)/;
// 900 は Display だけに使う
const DISPLAY_WEIGHT = /--font-weights-bolder\)/;
// Display の文字の大きさも、Display を使う部品だけに使う
const DISPLAY_SIZE = /--font-sizes-display\)/;
// 約物の詰めは、見出しと一覧のタイトルだけに付ける
const PALT = /['"]palt['"]/;
// 12px は部品の内側だけに使う
const INNER_SPACING = /--spacing-200\)/;
// section の区切りの 96px は、画面幅で段を切り替える base CSS の --spacing-section から使う
const SECTION_SPACING = /--spacing-1000\)/;
// 余白の段どうしの足し算。スケールにない寸法になる。sizes との足し算と、* -1 の反転は検査しない
const SPACING_SUM = /var\(--spacing-[\w-]+\)\s*[+-]\s*var\(--spacing-/;
// 色の関数で書いた直接の色。トークンから相対色（`hwb(from var(--colors-…) …)`）で作る色は許す
const DIRECT_COLOR = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((?!\s*from\b)/;
// 同じ色を 2 つ並べた linear-gradient は、状態の層を background-image で重ねる単色の面で、色は移り変わらない
const GRADIENT = /(?<![\w-])(?:repeating-)?(?:linear|radial|conic)-gradient\((?!\s*(var\(--[\w-]+\))\s*,\s*\1\s*\))/;

// 強制カラーモードでは box-shadow が描かれず、焦点の枠は outline だけで出る
const OUTLINE_REMOVAL = ['0', 'none'];

const NOT_ADOPTED_VALUES = {
  'hanging-punctuation': ['/\\blast\\b/'],
  'text-autospace': ['/ideograph-alpha/'],
  'text-indent': ['/\\bhanging\\b/'],
  'text-transform': ['/\\b(uppercase|capitalize)\\b/'],
};

// shorthand プロパティが longhand を暗黙的に initial 値へ上書きする事故を防ぐ
// - background: url/gradient を含む値 (画像・グラデーション) は shorthand を許容
// - font: CSS-wide keywords (inherit/initial/unset/revert) のみ許容
// 余白の直接値の検査は 0px を違反にしない。min() と max() の引数では、0 にも単位が要るため
const DISALLOWED_VALUES = {
  background: ['/^(?!.*(url\\(|gradient)).+$/'],
  font: ['/^(?!(inherit|initial|unset|revert)$).+$/'],
  '/^(margin|padding|gap|row-gap|column-gap|scroll-margin|scroll-padding)(-|$)/': [
    /(?<![\w-])-?(?!0px)\d*\.?\d+(px|rem)\b/,
    INNER_SPACING,
    SECTION_SPACING,
    SPACING_SUM,
  ],
  ...NOT_ADOPTED_VALUES,
  '/.*/': [HUE, DIRECT_COLOR],
  color: [GRAY_1000, LIGHT_GRAY],
  // mask のフェードは、グラデーションの規則の例外か未判定のため検査しない
  '/^(?!(-webkit-)?mask)/': [GRADIENT],
  // 数値とキーワードは、ALLOWED_VALUES の font-weight が許さない
  'font-weight': [DISPLAY_WEIGHT],
  'font-size': [DISPLAY_SIZE],
  'font-feature-settings': [PALT],
  outline: OUTLINE_REMOVAL,
};

const DISALLOWED_VALUES_OPTIONS = {
  message: (name, value) => {
    const longhands = {
      background: 'background-color / background-image など',
      font: 'font-size / font-family / font-weight / line-height など',
    };
    if (HUE.test(value)) {
      return `"${name}: ${value}" は色相です。強調はフォーカス表示の focus-ring だけで、状態色は Alert のように意味が定義された部品に限ります。基本を無彩色にし、色相を意味を伝える部品だけに残すためです`;
    }
    if (DIRECT_COLOR.test(value)) {
      return `"${name}: ${value}" は色の関数で書いた直接の色です。${COLOR_TOKEN}。トークンから変えるときは相対色（hwb(from var(--colors-*) …)）で書きます`;
    }
    if (name === 'color' && GRAY_1000.test(value)) {
      return `"${name}: ${value}" は使いません。主の文字は gray-900 にしてください。主の文字が gray-1000 と gray-900 に分かれると、同じ役割の文字の濃さが部品ごとに変わるためです`;
    }
    if (name === 'color' && LIGHT_GRAY.test(value)) {
      return `"${name}: ${value}" は、載る面で 4.5:1 に届かないことがあります。副の文字は gray-700 にし、比を確かめた所だけ理由を書いて抑制してください`;
    }
    if (name === 'font-weight') {
      return `"${name}: ${value}" は使いません。太さは --font-weights-* のトークンで指定します。400・700 の 2 段で、900 は Display（ページ見出し・記事タイトル・Home のプロフィール名）だけです。太さの段を少なくして、見た目で主張しないためです`;
    }
    if (name === 'font-size') {
      return `"${name}: ${value}" は Display の大きさです。Display（ページ見出し・記事タイトル・Home のプロフィール名）は 1 ページに 1 か所だけで、ほかの見出しは --font-sizes-* のほかの段から選んでください`;
    }
    if (name === 'font-feature-settings') {
      return `"${name}: ${value}" は約物を詰める指定です。見出しと一覧のタイトルだけに付け、本文には付けません。指定のたびに機能の一覧全体を置き換え、body の 'chws' も効かなくなるためです`;
    }
    if (SECTION_SPACING.test(value)) {
      return `"${name}: ${value}" は section の区切りの段です。var(--spacing-section) を使ってください。--spacing-1000 を直接書くと、狭い画面でも 96px のままになるためです`;
    }
    if (SPACING_SUM.test(value)) {
      return `"${name}: ${value}" は余白の段どうしを足した値です。余白はスケールの段から 1 つ選んでください。スケールにない寸法を calc() で作ると、段の並びが崩れるためです`;
    }
    if (INNER_SPACING.test(value)) {
      return `"${name}: ${value}" は、ブロックどうしの距離に使う 8 段（4・8・16・24・32・48・64・96px）にありません。12px は部品の内側だけに使います`;
    }
    if (GRADIENT.test(value)) {
      return `"${name}: ${value}" はグラデーションです。面は単色にしてください。見た目で主張せず、塗りと余白で面を分けるためです`;
    }
    if (name === 'outline') {
      return `"${name}: ${value}" は焦点の枠を消します。枠を box-shadow で描く所も、outline は透明のまま残してください（outline: var(--border-widths-medium) solid transparent）。強制カラーモードでは box-shadow が描かれず、透明の outline だけがシステムの色の枠として出るためです。枠を祖先が出す所だけ、理由を書いて抑制します`;
    }
    if (name in longhands) {
      return `"${name}" shorthand は省略された sub-property を initial 値で上書きします。${longhands[name]}個別プロパティを使用してください`;
    }
    if (Object.hasOwn(NOT_ADOPTED_VALUES, name)) {
      return `"${name}: ${value}" は採らない指定です。${reasonFor(NOT_ADOPTED_VALUE_REASONS, name)}`;
    }
    return `"${name}: ${value}" は px・rem の直接値です。var(--spacing-*) を使ってください。余白は 4px を基準単位にしたスケールの段から選ぶためです`;
  },
};

// 行ごとの抑制にせず、ファイル単位で外す。部品ごとに例外と決めた所は、その部品に足す行も同じ判断で許すため
const VALUE_EXCEPTIONS = {
  // 注意枠は、種類（note・tip・important・warning・caution）を色相でも示す
  // 部品の内側の 12px は、タグの左右・注意枠のアイコンと文字の間に限る
  'src/components/UI/Alert.tsx': [HUE, INNER_SPACING],
  'src/components/Page/_shared/Tag.tsx': [INNER_SPACING],
  // Display の 900。base CSS は、ページ見出しだけに使う h1 に指定する。見出しの h1 には palt も付ける
  'src/ui/styles/base/index.css': [DISPLAY_WEIGHT, PALT],
  'src/ui/styles/components/post-content/index.css': [PALT],
  'src/components/Page/Home/Hero.tsx': [DISPLAY_WEIGHT, DISPLAY_SIZE],
  'src/components/Page/Post/Header.tsx': [DISPLAY_WEIGHT, DISPLAY_SIZE, PALT],
  'src/components/UI/Title.tsx': [DISPLAY_SIZE],
};

function disallowedValuesWithout(exempt) {
  const exempted = new Set(exempt);
  const entries = Object.entries(DISALLOWED_VALUES)
    .map(([property, patterns]) => [property, patterns.filter((pattern) => !exempted.has(pattern))])
    .filter(([, patterns]) => patterns.length > 0);
  return [Object.fromEntries(entries), DISALLOWED_VALUES_OPTIONS];
}

// 斜体と太字を変えない要素（強調を表す要素ではなく、合成の斜体も使わないため）。セレクタの対象（最後の複合セレクタ）がこれらの要素のときだけ当たる
const NO_EMPHASIS_ELEMENTS =
  /(?:^|[\s>+~,(])(?:i|cite|dfn|address|var)(?![\w-])[^\s>+~,()]*(?:\([^)]*\)[^\s>+~,()]*)*\s*(?:,|\)|$)/;
// セレクタごとに変えない指定と、その理由。複数に当たるセレクタには、先に書いたものだけが効く
const FIXED_PROPERTIES = [
  {
    selector: NO_EMPHASIS_ELEMENTS,
    properties: ['font-style', 'font-weight'],
    reason:
      'i・cite・dfn・address・var は強調を表す要素ではないので太字にせず、既定の斜体も変えません。合成の斜体を使わないので、斜体を外しても和文の見た目は変わらないためです',
  },
  {
    selector: /\[aria-current\b/,
    properties: ['font-weight'],
    reason:
      '選択状態（aria-current）は太字にせず、面（background-color の塗り）で示してください（docs/design-system/principles.md の「線と面」）',
  },
];

// plugin/browser-compat は範囲で抑制しない。あとから足した未対応の宣言も黙って通るため
const RANGED_COMPAT_DISABLE = /^(?!\s*stylelint-disable(?!-)(?:(?!--)[\s\S])*plugin\/browser-compat)/;

const CLASS_NAME = /^(?!(?:inner|outer|container)$)(?!.*\d$)/i;

module.exports = {
  extends: ['stylelint-config-recommended', 'stylelint-config-recess-order'],
  // 抑制には規則名と `-- 理由` を書かせ、何も抑えていない抑制は残さない
  reportDescriptionlessDisables: true,
  reportNeedlessDisables: true,
  // 規則名を書かない抑制は、全規則とともに plugin/browser-compat も外す
  reportUnscopedDisables: true,
  plugins: [
    'stylelint-plugin-isolate-on-stack',
    'stylelint-declaration-block-no-ignored-properties',
    'stylelint-browser-compat',
  ],
  rules: {
    'at-rule-no-unknown': [
      true,
      {
        ignoreAtRules: ['extend', 'mixin', 'define-mixin'],
      },
    ],
    'media-feature-name-disallowed-list': [
      ['any-hover'],
      { message: ':hover を直接書いてください。PostCSS が自動で any-hover ラップします' },
    ],
    'color-no-hex': [true, { message: (hex) => `${hex} は色の直接値です。${COLOR_TOKEN}` }],
    'color-named': ['never', { message: (name) => `${name} は色の直接値です。${COLOR_TOKEN}` }],
    'length-zero-no-unit': true,
    'no-empty-source': null,
    'plugin/declaration-block-no-ignored-properties': true,
    'selector-pseudo-element-colon-notation': 'double',
    'plugin/browser-compat': [
      true,
      {
        allow: {
          features: ['properties.animation-timeline', 'properties.scroll-timeline', 'properties.view-timeline-name'],
        },
      },
    ],
    'stylelint-plugin-isolate-on-stack/no-redundant-declaration': true,
    'stylelint-plugin-isolate-on-stack/ineffective-on-background-blend': true,
    'declaration-property-value-disallowed-list': [DISALLOWED_VALUES, DISALLOWED_VALUES_OPTIONS],
    'property-disallowed-list': [
      Object.keys(NOT_ADOPTED_PROPERTIES),
      { message: (property) => `"${property}" は採らない指定です。${reasonFor(NOT_ADOPTED_PROPERTIES, property)}` },
    ],
    'at-rule-disallowed-list': [['font-face'], { message: () => WEB_FONT }],
    'selector-pseudo-class-disallowed-list': [
      ['focus', 'focus-within'],
      {
        message: (selector) =>
          `"${selector}" は使いません。クリックやタップで焦点が残り、離れた後も反応が消えないためです。キーボードの焦点は :focus-visible、子の焦点は :has(:focus-visible)、押している間は :active で書いてください`,
      },
    ],
    'selector-disallowed-list': [
      Object.keys(NOT_ADOPTED_SELECTORS),
      { message: (selector) => `"${selector}": ${reasonFor(NOT_ADOPTED_SELECTORS, selector)}` },
    ],
    'rule-selector-property-disallowed-list': [
      Object.fromEntries(FIXED_PROPERTIES.map(({ selector, properties }) => [String(selector), properties])),
      {
        message: (selector, property) =>
          `"${selector}" の "${property}" は変えません。${FIXED_PROPERTIES.find((fixed) => fixed.selector.test(selector))?.reason}`,
      },
    ],
    'comment-pattern': [
      RANGED_COMPAT_DISABLE,
      {
        message:
          'plugin/browser-compat の抑制は、stylelint-disable-line か stylelint-disable-next-line で行に限ってください',
      },
    ],
    'selector-class-pattern': [
      CLASS_NAME,
      {
        message: (selector) =>
          `"${selector}" は使えないクラス名です。末尾に番号を付けず、役割が違えば役割名、見た目の種類が違えば data-variant、位置で選ぶだけなら :nth-child() を使ってください。inner・outer・container は単独で使わず、section-inner のように対象を表す語を付けます。番号や単独の語からは、何を受け持つかが読めないためです`,
      },
    ],
    'declaration-property-value-allowed-list': [ALLOWED_VALUES, ALLOWED_VALUES_OPTIONS],
  },
  overrides: [
    {
      files: ['**/*.{ts,jsx,tsx}'],
      customSyntax: 'postcss-styled-syntax',
      rules: {
        // CSS in JS との相性が悪いため無効化
        'block-no-empty': null,
        'no-invalid-double-slash-comments': null,
        'no-invalid-position-declaration': null,
        'nesting-selector-no-missing-scoping-root': null,
      },
    },
    // 注釈の番号の字間 1px は、字間のトークンの例外。抑制コメントでなくこのファイルに限って許す
    {
      files: ['src/ui/styles/components/data-footnotes.css'],
      rules: {
        'declaration-property-value-allowed-list': [
          { ...ALLOWED_VALUES, 'letter-spacing': [...ALLOWED_VALUES['letter-spacing'], '1px'] },
          ALLOWED_VALUES_OPTIONS,
        ],
      },
    },
    // 本文の上に浮くパネル（開いたナビ・ドロップダウン）の影は、影を足さない規則の例外（DESIGN.md の Elevation & Depth）。抑制コメントでなくこのファイルに限って許す
    {
      files: ['src/components/App/Header/Navigation.tsx', 'src/components/UI/DropdownMenu/styles.ts'],
      rules: {
        'declaration-property-value-allowed-list': [
          { ...ALLOWED_VALUES, 'box-shadow': [...ALLOWED_VALUES['box-shadow'], 'var(--shadows-md)'] },
          ALLOWED_VALUES_OPTIONS,
        ],
      },
    },
    ...Object.entries(VALUE_EXCEPTIONS).map(([file, exempt]) => ({
      files: [file],
      rules: { 'declaration-property-value-disallowed-list': disallowedValuesWithout(exempt) },
    })),
  ],
};
