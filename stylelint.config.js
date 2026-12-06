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
    // shorthand プロパティが longhand を暗黙的に initial 値へ上書きする事故を防ぐ
    // - background: url/gradient を含む値 (画像・グラデーション) は shorthand を許容
    // - font: CSS-wide keywords (inherit/initial/unset/revert) のみ許容
    // 余白の直接値の検査は 0px を違反にしない。min() と max() の引数では、0 にも単位が要るため
    'declaration-property-value-disallowed-list': [
      {
        background: ['/^(?!.*(url\\(|gradient)).+$/'],
        font: ['/^(?!(inherit|initial|unset|revert)$).+$/'],
        '/^(margin|padding|gap|row-gap|column-gap|scroll-margin|scroll-padding)(-|$)/': [
          /(?<![\w-])-?(?!0px)\d*\.?\d+(px|rem)\b/,
        ],
      },
      {
        message: (name, value) => {
          const longhands = {
            background: 'background-color / background-image など',
            font: 'font-size / font-family / font-weight / line-height など',
          };
          return name in longhands
            ? `"${name}" shorthand は省略された sub-property を initial 値で上書きします。${longhands[name]}個別プロパティを使用してください`
            : `"${name}: ${value}" は px・rem の直接値です。var(--spacing-*) を使ってください（docs/design-system/spacing.md）`;
        },
      },
    ],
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
  ],
};
