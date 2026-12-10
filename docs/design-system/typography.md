# タイポグラフィ

文字の指定（書体、太さ、大きさ、行の高さ、字詰め、折り返し）を足す・変えるときの規則を定める。まだ決めていない点と採らない指定は [typography-adoption.md](./typography-adoption.md) にある。

## 指定する場所は適用範囲で選ぶ

サイト全体に効く指定は、部品に書き足さず base CSS（`src/ui/styles/base/index.css`）に置く。継承する指定を部品ごとに書くと、同じ判断が複数の部品へ散るためである。

## 書体はトークンから選ぶ

- 桁や文字幅をそろえて読むもの（[DESIGN.md](../../DESIGN.md#typography) の mono の一覧）は `--fonts-family-monospace`、それ以外の文章は `--fonts-family-sans-serif` を使う。
- 太さや斜体を足すときは、書体がその字形を持つことを確かめる（合成の太字と斜体は使わない）。

## 行の高さ

- 長さの行の高さ（`--grid-line-height-*`）を指定した要素の中に、大きさの違う文字（`pre`、表、`code`、`sup` など）を置くときは、子の行の高さを指定し直す。子へは倍率ではなく長さとして継承されるためである。
- `line-height: 1` は文章に使わない。行の箱を伸ばしたくない小さな要素（`code`、`sup`、`::marker` など）と、1 行に収まる数字やアイコンの箱に限る。

## 字詰め

- 値が変わる数字と、縦に並べて比べる数字には `font-variant-numeric: tabular-nums` を指定する。
- `font-feature-settings` は、指定のたびに機能の一覧全体を置き換える（`body` の `'chws'` は、`'palt'` を指定した要素では効かない）。ある要素に機能を足すときは、残したい機能も同じ宣言に書く。

## 折り返し

- `word-break: auto-phrase` は、見出し、タイトル、目次の項目のような短い文にだけ使う。本文には使わない。
- 行数で打ち切って省略するのは、高さが固定の `LinkPreview`（題名とドメインを 1 行、説明を 1 行）だけにする。一覧とカードのタイトルは全文を出す。日付、件数、金額は省略しない。行数で打ち切る文章の中に、リンクやボタンを置かない。

## 行長は列の幅で決める

- 和文の 1 行の字数は、列の幅 ÷ 文字の大きさ ÷ (1 + 字間) で見積もる。記事本文（18px、字間 0.04em）は、幅 800px で 42 字ほど、640px 未満で 21 字ほどになる（計算値で、ブラウザでの実測ではない）。
- 列の幅、文字の大きさ、字間のどれかを変えるときは、この見積もりで 1 行の字数が上の範囲を外れないかを確かめる。

## 言語は lang 属性で示す

`<html>` の `lang` は `ja` である。`word-break: auto-phrase` のように言語を見て働く指定があるので、英語の段落には `lang="en"` を付ける。記事の本文は `_article` の参照先のリポジトリで直す。

## 対応していないブラウザがある指定は段階的な強化にする

`package.json` の `browserslist` に未対応のブラウザがある指定は、効かなくても読める場合にだけ足す。足すときは、効かないブラウザでの表示を指定の近くのコメントに書き、Stylelint の `plugin/browser-compat` の無効化はその行に限る。

## 参照

- 未決事項と採らない指定: [typography-adoption.md](./typography-adoption.md)
- 使い方: [DESIGN.md](../../DESIGN.md#typography)
- デザイン原則: [principles.md](./principles.md)
- Panda CSS 規則: [styling.md](../conventions/styling.md)
