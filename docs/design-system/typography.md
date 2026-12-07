# タイポグラフィ

文字の指定（書体、太さ、大きさ、行の高さ、字詰め、折り返し）を足す・変えるときの規則を定める。和文を主とする横書きのページが対象である。本文の約物は詰めず、見出しの約物は詰める。値の一覧はこの文書に書かない。

まだ決めていない点と採らない指定は [typography-adoption.md](./typography-adoption.md) にある。

## 指定する場所は適用範囲で選ぶ

| 適用範囲                   | 指定する場所                                    |
| -------------------------- | ----------------------------------------------- |
| 値（書体、太さ、大きさ）   | `src/ui/styled/theme/tokens/`                   |
| 役割を持つ行の高さ         | `src/ui/styled/theme/semanticTokens/`           |
| 計算して格子にそろえる高さ | base CSS（`src/ui/styles/base/index.css`）      |
| サイト全体の組版           | base CSS の `body` と要素セレクタ               |
| 記事本文                   | `src/ui/styles/components/post-content/`        |
| 部品だけの指定             | その部品のスタイル                              |
| 値の写し                   | [DESIGN.md](../../DESIGN.md#typography)（派生） |

サイト全体に効く指定は、部品に書き足さず base CSS に置く。継承する指定を部品ごとに書くと、同じ判断が複数の部品へ散るためである。

## 書体はトークンから選ぶ

- 文章は `--fonts-family-sans-serif`、桁や文字幅をそろえて読むもの（コード、日付、件数など）は `--fonts-family-monospace` を使う。
- Web フォントは読み込まない。一覧の先頭の Noto Sans JP は、端末に入っている場合にだけ当たる。
- 合成の太字と斜体は使わない（base CSS の `font-synthesis: none`）。太さや斜体を足すときは、書体がその字形を持つことを確かめる。
- 和文を含む要素に `font-size-adjust` を指定しない。欧文の書体の比で、和文の字も拡大・縮小される。

## 太さは数値のトークンで指定する

- 太さは `--font-weights-*` を使う。`bold`・`normal` のキーワードと、親の太さで結果が変わる `bolder`・`lighter` は使わない（Stylelint が検出する）。
- どの太さをどこに使うかは [DESIGN.md](../../DESIGN.md#overview) の Overview にある。
- 和文の `<em>` は斜体にせず、`--font-weights-bold` の太字にする（base CSS の `em:lang(ja)`）。`font-synthesis: none` の下では斜体が合成されないので、斜体の指定だけでは通常の文字と区別できない。
- `<i>`、`<cite>`、`<dfn>`、`<address>`、`<var>` の既定の斜体は変えない。強調を表す要素ではないので、太字にしない。

## 文字の大きさは利用者の設定に追従させる

- 文字の大きさは rem で出力する。px の値は、ブラウザの文字サイズの設定を大きくしても変わらない。
- 画面の幅に応じて大きさを変えるときは、`clampFontSize` を使う。最小値と最大値の間を `clamp()` でつなぐ。
- 部品の中で親の大きさに合わせるときだけ、`font-size: 1em` を直接書く。
- 見出しは本文より小さくしない。記事本文の `h6` は `h5` の大きさにし、副の文字色で分ける。

## 行の高さは格子にそろえる

- 値は行の高さのトークン（`--line-heights-*`）から選ぶ。
- 縦グリッド（4px）にそろえる箇所では、base CSS の `--grid-line-height-*` を使う。この変数を指定した `line-height` は長さになり、子へは倍率ではなく長さとして継承される。
- 長さの行の高さを指定した要素の中に、大きさの違う文字（`pre`、表、`code`、`sup` など）を置くときは、子の行の高さを指定し直す。
- 上の 2 つ以外では、単位のない値を使う。`line-height: 1` は、文章には使わない。行の箱を伸ばしたくない小さな要素（`code`、`sup`、`::marker` など）と、1 行に収まる数字やアイコンの箱に限る。

## 字詰めは見出しと本文で分ける

| 対象                                                    | 指定                                                                  |
| ------------------------------------------------------- | --------------------------------------------------------------------- |
| 見出し、一覧のタイトル                                  | `'palt'` で詰め、カーニングする                                       |
| 本文                                                    | `palt` を付けない                                                     |
| 和文と英数字の間                                        | `body` の `text-autospace: normal`                                    |
| `pre`、`textarea`、ボタン以外の `input`、編集できる領域 | `text-autospace: no-autospace`                                        |
| 行頭の括弧                                              | `body` の `text-spacing-trim: trim-start`                             |
| `pre`                                                   | `text-spacing-trim: space-all`                                        |
| 値が変わる数字、縦に並べて比べる数字                    | `font-variant-numeric: tabular-nums`                                  |
| 字間                                                    | `--letter-spacings-*` のトークンから選ぶ（注釈の番号の `1px` は例外） |

`font-feature-settings` は、指定のたびに機能の一覧全体を置き換える。`body` の `'chws'` は、`'palt'` を指定した要素では効かない。ある要素に機能を足すときは、残したい機能も同じ宣言に書く。

## 折り返しは言語と要素で分ける

- 禁則は `body` の `line-break: strict` に任せる。
- 見出しは `word-break: auto-phrase` と `text-wrap: balance` にする。指定は base CSS の `h1`〜`h6` にあるので、部品で書き足さない。`balance` は `@supports` の中に入れない（理由は [typography-adoption.md](./typography-adoption.md#見出しの-balance-は全ブラウザに残す)）。
- `word-break: auto-phrase` は、見出し、タイトル、目次の項目のような短い文にだけ使う。本文には使わない。
- 長い語や URL は `overflow-wrap` で折る。記事本文は全体に `anywhere` を指定している。大きな文字の見出しには、長い英単語が画面の外へ出ないように指定する。`word-break: break-word` は非推奨の値なので使わない。
- インラインコードは、例外として `word-break: break-all` で折る。理由は記事本文の CSS のコメントにある。
- 一覧とカードのタイトルは行数を制限せず、全文を出す。高さが固定の `LinkPreview` は例外で、題名とドメインを 1 行に、説明を 1 行に省略する。日付、件数、金額は省略しない。行数で打ち切る文章の中に、リンクやボタンを置かない。

## 行長は列の幅で決める

- 本文の列は、content（48rem）か article（50rem）で、50rem を上限にする（`semanticTokens/sizes.ts`）。これより広い列に本文を置かない。
- 和文の 1 行の字数は、列の幅 ÷ 文字の大きさ ÷ (1 + 字間) で見積もる。記事本文（18px、字間 0.04em）は、幅 800px で 42 字ほどになる（計算値で、ブラウザでの実測ではない）。640px 未満は 21 字ほどである（[DESIGN.md](../../DESIGN.md#typography) の Prose）。
- 列の幅、文字の大きさ、字間のどれかを変えるときは、この見積もりで 1 行の字数が上の範囲を外れないかを確かめる。

## 言語は lang 属性で示す

`<html>` の `lang` は `ja` である。`word-break: auto-phrase` のように言語を見て働く指定があるので、英語の段落には `lang="en"` を付ける。記事の本文は `_article` の参照先のリポジトリで直す。

## 対応していないブラウザがある指定は段階的な強化にする

`package.json` の `browserslist` に未対応のブラウザがある指定は、効かなくても読める場合にだけ足す。足すときは、効かないブラウザでの表示を指定の近くのコメントに書き、Stylelint の `plugin/browser-compat` の無効化はその行に限る。

## 強制手段

| 規則                                                                                | 手段                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `font` の shorthand を使わない                                                      | Stylelint の `declaration-property-value-disallowed-list`                                                                                                                                   |
| 対応していないブラウザがあるプロパティ                                              | Stylelint の `plugin/browser-compat` が検出する                                                                                                                                             |
| `auto-phrase` のような値だけの未対応                                                | 文書のみ（`plugin/browser-compat` は検出しない）                                                                                                                                            |
| 書体、文字の大きさ、字間、行の高さはトークンから選ぶ                                | Stylelint の `declaration-property-value-allowed-list`（`font-family`・`font-size`・`letter-spacing`・`line-height`。`stylelint.config.js` の `TOKEN_VALUES`）。JSX の `style` は検査しない |
| 太さの 500・600・900、キーワード（`bold` など）、`--font-weights-bolder` を使わない | Stylelint の `declaration-property-value-disallowed-list`。キーワードは `bold`・`normal`・`bolder`・`lighter`。太さのトークンから選ぶことは文書のみ                                         |
| 流体の文字サイズを rem で出力する                                                   | テスト（`src/ui/lib/fonts.test.ts`）                                                                                                                                                        |
| 字詰め、折り返し、言語の規則                                                        | 文書のみ                                                                                                                                                                                    |
| 本文の列の幅と 1 行の字数                                                           | 文書のみ                                                                                                                                                                                    |

## 参照

- 未決事項と採らない指定: [typography-adoption.md](./typography-adoption.md)
- 値と使い方: [DESIGN.md](../../DESIGN.md#typography)
- デザイン原則: [principles.md](./principles.md)
- Panda CSS 規則: [styling.md](../conventions/styling.md)
