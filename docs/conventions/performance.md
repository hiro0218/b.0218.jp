# パフォーマンス規則

## React Compiler の範囲

- コンポーネントの render 内と custom hook（名前が `use` で始まる関数）の中は、自動で最適化される（既定の `compilationMode: 'infer'`）
- コンパイラの検証に通らない関数（render 中に `ref.current` を読み書きするなど）は、最適化されずにそのまま出力される（既定の `panicThreshold: 'none'`）。その関数の中の手動の memoization は効く
- 自動最適化は、コンポーネントインスタンスの再レンダーに対するものである。SSG のページ生成は毎回新規のレンダーなので、render 内の定数生成のコスト（`` css`...` `` のテンプレートの解析など）は消えない
- `useMemo`・`useCallback` の抑制コメントの理由には、その関数が最適化されない原因を書く。原因を取り除いたら、memo 化と抑制を消す

## Web パフォーマンス

| メトリクス | 目標    |
| ---------- | ------- |
| LCP        | < 2.5s  |
| INP        | < 200ms |
| CLS        | < 0.1   |
| FCP        | < 1.5s  |
| TBT        | < 200ms |

INP は文書のみの目標値で、PR の計測（`scripts/cwv-summary.ts`）では判定しない。ページを読み込むだけの計測では値が得られないため、TBT で代用する。

- Below-the-fold の画像は `loading="lazy"` にする
- 画像の形式は AVIF / WebP を優先する
- 動的コンテンツによるレイアウトシフトを避ける
