# Panda CSS スタイリング規則

## 前提

本プロジェクトは PandaCSS を `syntax: 'template-literal'`（`panda.config.mts`）で採用している。利用可能な API は `css` / `styled` / `cx`（すべて `@/ui/styled` 経由）のみで、`patterns`（`stack` / `center` / `grid` / `container` 等）と `recipes` / `cva` は **生成されず利用できない**。object-literal API（`css({ color: '...' })` 等）も使用しない。

## Import

- `@/ui/styled` から `css/styled/cx` を import
- `~/styled-system/*` の直接 import は禁止

## Hover States

- `:hover` を直接書く
- `@media (any-hover: hover)` は手動で書かない（PostCSS が自動処理）

## CSS Variables

- 色 / 余白 / font-size / font-weight は CSS 変数を使用
- 直接値 (16px / #fff / red 等) は禁止（例外は [layout.md](../components/layout.md#zero-margin-principle) の Zero Margin Principle を参照）
- `0`、`line-height` の単位なし数値、border width、opacity、transition duration、`font-size: 1em`（親の大きさに揃える）、sr-only の `margin: -1px`（視覚的に隠す）はこの項目の直接値禁止対象外。ただし対応する design token が存在する場合は token を優先する
- ただし CSS キーワード値 (`italic`, `solid`, `none`, `inherit` 等) は型としてキーワードしか取れないため変数化対象外。ただし `font-weight` のキーワード（`bold`・`normal`・`bolder`・`lighter`）は例外にせず、`--font-weights-*` を使う
- 強制: Stylelint（`stylelint.config.js`）が、コミット時と CI の `lint` ジョブで次を検出する。JSX の `style` は検出しない
  - margin・padding・gap の px・rem の直接値（`declaration-property-value-disallowed-list`）
  - `font-family`・`font-size`・`letter-spacing`・`line-height`・`border-radius` の値は、`declaration-property-value-allowed-list` が、トークンの CSS 変数と一部の値に限る（`font-size` は `var(--font-sizes-*)`・`1em`・`inherit`、`line-height` は `var(--line-heights-*)`・`var(--grid-line-height-*)`・単位のない数・`inherit`、`border-radius` は `var(--radii-sm)`・`var(--radii-md)`・`var(--radii-full)`・`0`・`inherit`。`src/ui/styles/components/data-footnotes.css` だけは `letter-spacing: 1px` も許す）
  - 重なり順: `z-index` は `--z-index-*`・`0`・`-1` などに限る（[tokens.md](../design-system/tokens.md#重なり順)。`declaration-property-value-allowed-list`）
  - 影と枠線（[principles.md](../design-system/principles.md) の「線と面」）: `border` 系（`border-radius` などを除く）は `none`・`0` だけ、`box-shadow` は `none` とフォーカス枠だけを許す（`declaration-property-value-allowed-list`）
  - 色の直接値: 16 進と名前の色（`color-no-hex`・`color-named`）
  - 色相（[tokens.md](../design-system/tokens.md) の「色の運用」）: `--colors-accent-*`・`--colors-blue-*` などのパレット。`color` の `--colors-gray-1000` と、`--colors-gray-600` 以下（`declaration-property-value-disallowed-list`）
  - 太さ 500・600・900・キーワード（`bold`・`normal`・`bolder`・`lighter`）と `--font-weights-bolder`、余白の `--spacing-50`・`--spacing-200`・`--spacing-900`、グラデーション（同じ色を 2 つ並べた `linear-gradient` と、mask を除く。色が移り変わらない斜線の区切り（`repeating-linear-gradient`）は例外で、行ごとに理由を書いて抑制している）（`declaration-property-value-disallowed-list`）
  - 文書が部品ごとに認める例外（注意枠の色相、Display の 900、部品の内側の 2px・12px）は、`stylelint.config.js` の `VALUE_EXCEPTIONS` でファイル単位に外す。そのほかの既存の違反は、行ごとに理由を書いて抑制している

色・余白・typography は design system の契約である。直接値は一貫性、テーマ変更、レビュー可能性を壊すため、例外値はデザイン判断ではなく CSS の機械的な値として扱える場合に限る。

## Dynamic Styling

- Panda CSS は静的コンパイルのため、動的値は CSS 変数経由で渡す

Panda CSS は build 時に class を静的抽出する。runtime 値を `css()` に直接入れると抽出できないため、class 構造は静的に保ち、値だけ CSS custom property で渡す。

## 状態とスタイル

部品の状態をスタイルへ出す手段は、次の順に選ぶ。

1. ネイティブの状態: `:disabled`・`[open]`・`:focus-visible` など
2. ARIA の状態: `[aria-current='page']` など（`Page/Archive/Pagination.tsx`）
3. `data-<状態>={boolean}` を属性として出し、`[data-<状態>='true']` で選ぶ（`UI/Toast.tsx` の `data-visible`）
4. 値が連続して変わるものは、CSS 変数で渡す（上の「Dynamic Styling」）

React は `data-x={false}` を `data-x="false"` として描画する。属性の有無で選ぶ `[data-x]` は `false` のときも一致するので、必ず `[data-x='true']` で選ぶ。

`stateLayer`（`src/ui/styled/components/stateLayerControl.ts`）は、hover と active の層を `background-image` で重ねる。重ねる側の class に `background-image` を持たせない。同じ property を持つ class と合成すると、適用順が定まらないためである。

`data-slot` は、部品の境界を越えて選ぶときだけ付ける。例: 親の部品が、子の部品の中の要素を選ぶ（`UI/CodeBlock/CopyButton.tsx` の `copy-button` を `UI/CodeBlock.tsx` が選ぶ）。

## css テンプレートの呼び出し位置

- 補間なしの `` css`...` `` はモジュールスコープ定数に hoist し、コンポーネントの render 本体内で呼ばない
- 動的な切り替えは、hoist 済み定数から選ぶ。条件式か対応表で選ぶ
  - 条件式の例: `UI/Layout/Cluster.tsx` の `isWide && wideStyle`
  - 対応表の例: `UI/Layout/SectionInner.tsx` の `sizeStyles[size]`

`css()` は呼び出しごとにテンプレート文字列をパースする（メモ化されるのはクラス名の算出のみ）。render 本体内で呼ぶと SSG では全ページ分の無駄なパースになる。React Compiler の自動 memoize はコンポーネントインスタンス内の再レンダーにのみ効くため、この問題は防げない（[performance.md](./performance.md) 参照）。

## Shorthand vs Longhand

shorthand プロパティは省略された sub-property を **initial 値で暗黙的に上書き** するため、別箇所で設定した longhand が壊れる事故が起きやすい。以下の shorthand は原則禁止し、個別プロパティを使う。

### `background` 禁止

- 単独の色指定 (`background: red`, `background: var(--colors-...)`, `background: transparent`, `background: none`) は longhand (`background-color`) を使う
- `url(...)` / `gradient(...)` を含む値は shorthand を許容（複数 sub-property を一括指定する正当な用途）

### `font` 禁止

- `font: 16px sans-serif` は `font-style` / `font-variant` / `font-weight` / `font-stretch` / `line-height` を暗黙リセット。`line-height` の事故が頻発
- 代わりに `font-size` / `font-family` / `font-weight` / `line-height` を個別指定
- 例外: CSS-wide keywords (`font: inherit`, `font: initial`, `font: unset`, `font: revert`) は許容

### 共通

- 強制: Stylelint `declaration-property-value-disallowed-list`（`stylelint.config.js`）
- 上記以外の shorthand (`border`, `border-radius`, `transition`, `animation`, `padding`, `margin`, `inset` 等) は禁止対象外。慣用的な使用を許容
- JSX inline style (`style={{ background: ..., font: ... }}`) は Stylelint 対象外。`backgroundColor` / `fontSize` 等の longhand を使うこと

## 動きを減らす設定

- 要素の位置・大きさ・形を変える transition と animation（`transform`・`height`・`top` などを変えるもの）は、`@media (prefers-reduced-motion: reduce)` の中で止めるか、色と不透明度だけの transition に減らす。動きを `@media (prefers-reduced-motion: no-preference)` の中にだけ書いてもよい
- 色（`color`・`background-color` など）と `opacity` だけを変える transition と animation は、止めなくてよい。WCAG 2.3.3 の motion animation は、色と不透明度の変化を含まない。ぼかし（`filter: blur()`）は含む
- 止める指定は、動きを書いた selector と同じ selector の中に書く（`UI/Toast.tsx`）。別の selector から `!important` で止める形は、検査が対を結べない
- 強制: `build/shared/reducedMotion.test.ts` が、src の CSS と `css`・`styled` のテンプレートを調べ、対の無い動きをファイルと行で示して失敗する。animation は、keyframes（`src/ui/styled/theme/keyframes.ts` と CSS の `@keyframes`）が変える property で判定する。止めるかを決めていない動き（スクロールで進む進捗バー、box-shadow の枠の変化など）は、同じファイルの `UNDECIDED` に理由と並べてある
- 検査しないもの: JSX の `style`、JS からの動き（`src/lib/browser/smoothScroll.ts` は、自分で `prefers-reduced-motion` を読む）

## 参照

- Zero Margin: [layout.md](../components/layout.md#zero-margin-principle)
- デザイン原則: [principles.md](../design-system/principles.md)、トークン階層: [tokens.md](../design-system/tokens.md#トークン階層)
