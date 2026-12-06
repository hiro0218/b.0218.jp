const NOT_ADOPTED = '採らない指定です（docs/design-system/typography-adoption.md の「採らない指定」）';
const COLOR_TOKEN = "色は var(--colors-*) のトークンから選んでください（DESIGN.md の Do's and Don'ts）";

const ALLOWED_VALUES = {
  'font-family': ['/^var\\(--fonts-/', 'inherit'],
  'font-size': ['/^var\\(--font-sizes-/', '1em', 'inherit'],
  'letter-spacing': ['/^var\\(--letter-spacings-/', 'normal', 'inherit'],
  'line-height': ['/^var\\(--(line-heights|grid-line-height)-/', '/^\\d*\\.?\\d+$/', 'inherit'],
  'border-radius': ['/^var\\(--radii-(sm|md|full)\\)$/', '0', 'inherit'],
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
    if (/^(border|box-shadow)/.test(name) && name !== 'border-radius') {
      return `"${name}: ${value}" は影か枠線です。線はフォーカス枠とリンクの下線に限り、面と余白で分けてください（docs/design-system/principles.md の「線と面」）`;
    }
    if (name === 'line-height') {
      return `"${name}: ${value}" は使えない値です。行の高さは --line-heights-*・--grid-line-height-* か、単位のない値にしてください（docs/design-system/typography.md の「行の高さは格子にそろえる」）`;
    }
    return `"${name}: ${value}" は使えない値です。文字はトークン（docs/design-system/typography.md）、角丸は sm・md・full（DESIGN.md）から選んでください`;
  },
};

// 色相は Alert のような状態色の部品に限る。部品は VALUE_EXCEPTIONS で外す
const HUE = /--colors-(accent|blue|grass|green|orange|pink|purple|red|sky|yellow)-/;
const GRAY_1000 = /--colors-gray-1000\)/;
const LIGHT_GRAY = /--colors-gray-(25|50|75|100|200|300|400|500|600)\)/;
// 900 は Display だけに使う。Display の部品は VALUE_EXCEPTIONS で外す
const DISPLAY_WEIGHT = /--font-weights-bolder\)/;
// 2px と 12px は部品の内側だけに使う。その部品は VALUE_EXCEPTIONS で外す
const INNER_SPACING = /--spacing-(50|200)\)/;
const OFF_RHYTHM_SPACING = /--spacing-(50|200|900)\)/;
// 同じ色を 2 つ並べた linear-gradient は、状態の層を background-image で重ねる単色の面で、色は移り変わらない
const GRADIENT = /(?<![\w-])(?:repeating-)?(?:linear|radial|conic)-gradient\((?!\s*(var\(--[\w-]+\))\s*,\s*\1\s*\))/;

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
    '/--spacing-900\\)/',
  ],
  'hanging-punctuation': ['/\\blast\\b/'],
  'text-autospace': ['/ideograph-alpha/'],
  'text-indent': ['/\\bhanging\\b/'],
  'text-transform': ['/\\b(uppercase|capitalize)\\b/'],
  '/.*/': [HUE],
  color: [GRAY_1000, LIGHT_GRAY],
  // mask のフェードは、グラデーションの規則の例外か未判定のため検査しない
  '/^(?!(-webkit-)?mask)/': [GRADIENT],
  'font-weight': ['/^(500|600|900)$/', DISPLAY_WEIGHT],
};

const DISALLOWED_VALUES_OPTIONS = {
  message: (name, value) => {
    const longhands = {
      background: 'background-color / background-image など',
      font: 'font-size / font-family / font-weight / line-height など',
    };
    if (HUE.test(value)) {
      return `"${name}: ${value}" は色相です。強調はフォーカス表示の focus-ring だけで、状態色は Alert のように意味が定義された部品に限ります（docs/design-system/tokens.md の「色の運用」）`;
    }
    if (name === 'color' && GRAY_1000.test(value)) {
      return `"${name}: ${value}" は使いません。主の文字は gray-900 にしてください（docs/design-system/tokens.md の「色の運用」）`;
    }
    if (name === 'color' && LIGHT_GRAY.test(value)) {
      return `"${name}: ${value}" は、載る面で 4.5:1 に届かないことがあります。副の文字は gray-700 にし、比を確かめた所だけ理由を書いて抑制してください（docs/design-system/tokens.md の「色の運用」）`;
    }
    if (name === 'font-weight') {
      return `"${name}: ${value}" は使いません。太さは 400・700 の 2 段で、900 は Display（ページ見出し・記事タイトル・Home のプロフィール名）だけです（DESIGN.md の Overview）`;
    }
    if (OFF_RHYTHM_SPACING.test(value)) {
      return `"${name}: ${value}" は、ブロックどうしの距離に使う 9 段にありません。2px と 12px は部品の内側だけに使います（DESIGN.md の Layout）`;
    }
    if (GRADIENT.test(value)) {
      return `"${name}: ${value}" はグラデーションです。面は単色にしてください（DESIGN.md の Do's and Don'ts）`;
    }
    if (name in longhands) {
      return `"${name}" shorthand は省略された sub-property を initial 値で上書きします。${longhands[name]}個別プロパティを使用してください`;
    }
    if (/^(hanging-punctuation|text-autospace|text-indent|text-transform)$/.test(name)) {
      return `"${name}: ${value}" は${NOT_ADOPTED}`;
    }
    return `"${name}: ${value}" は px・rem の直接値です。var(--spacing-*) を使ってください（docs/design-system/spacing.md）`;
  },
};

// 行ごとの抑制にせず、ファイル単位で外す。docs が部品ごとに例外と定める所は、その部品に足す行も同じ判断で許すため
const VALUE_EXCEPTIONS = {
  // 注意枠は種類ごとの色相を使う（DESIGN.md の Colors）
  // 部品の内側の 2px と 12px は、DESIGN.md の Layout の「部品の内側の微調整」に挙げた所に限る
  'src/components/UI/Alert.tsx': [HUE, INNER_SPACING],
  'src/components/Page/_shared/Tag.tsx': [INNER_SPACING],
  'src/components/App/Search/SearchDialog/options.styles.ts': [INNER_SPACING],
  'src/components/Page/Archive/Chart.tsx': [INNER_SPACING],
  // Display の 900（DESIGN.md の Overview）。base CSS は、ページ見出しだけに使う h1 に指定する。mark の左右 2px も部品の内側の例外
  'src/ui/styles/base/index.css': [DISPLAY_WEIGHT, INNER_SPACING],
  'src/components/Page/Home/Hero.tsx': [DISPLAY_WEIGHT],
  'src/components/Page/Post/Header.tsx': [DISPLAY_WEIGHT],
};

function disallowedValuesWithout(exempt) {
  const entries = Object.entries(DISALLOWED_VALUES)
    .map(([property, patterns]) => [property, patterns.filter((pattern) => !exempt.includes(pattern))])
    .filter(([, patterns]) => patterns.length > 0);
  return [Object.fromEntries(entries), DISALLOWED_VALUES_OPTIONS];
}

module.exports = {
  extends: ['stylelint-config-recommended', 'stylelint-config-recess-order'],
  // 抑制には規則名と `-- 理由` を書かせ、何も抑えていない抑制は残さない
  reportDescriptionlessDisables: true,
  reportNeedlessDisables: true,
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
    // @mixin の引数（line-clamp 2）は postcss-mixins の書き方で、標準の at-rule の文法に無い
    'at-rule-prelude-no-invalid': [true, { ignoreAtRules: ['mixin'] }],
    'media-feature-name-disallowed-list': [
      ['any-hover'],
      { message: ':hover を直接書いてください。PostCSS が自動で any-hover ラップします' },
    ],
    'color-hex-length': 'short',
    'color-no-hex': [true, { message: (hex) => `${hex} は色の直接値です。${COLOR_TOKEN}` }],
    'color-named': ['never', { message: (name) => `${name} は色の直接値です。${COLOR_TOKEN}` }],
    'color-no-invalid-hex': true,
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
      ['text-fit', 'hyphens', '/text-stroke/', 'font-size-adjust'],
      { message: (property) => `"${property}" は${NOT_ADOPTED}` },
    ],
    'at-rule-disallowed-list': [
      ['font-face'],
      {
        message: () => 'Web フォントは読み込みません（docs/design-system/typography.md の「書体はトークンから選ぶ」）',
      },
    ],
    'selector-disallowed-list': [
      ['/\\.-w?br\\b/'],
      { message: (selector) => `"${selector}" の手動の改行指定は${NOT_ADOPTED}` },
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
        'custom-property-pattern': null,
        'function-name-case': null,
        'function-no-unknown': null,
        'no-invalid-double-slash-comments': null,
        'no-invalid-position-declaration': null,
        'nesting-selector-no-missing-scoping-root': null,
      },
    },
    // 注釈の番号の字間 1px は typography.md が認める例外。抑制コメントでなくこのファイルに限って許す
    {
      files: ['src/ui/styles/components/data-footnotes.css'],
      rules: {
        'declaration-property-value-allowed-list': [
          { ...ALLOWED_VALUES, 'letter-spacing': [...ALLOWED_VALUES['letter-spacing'], '1px'] },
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
