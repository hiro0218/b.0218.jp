# Panda CSS スタイリング規則

## CSS Variables

直接値の例外を新しく認めるのは、デザイン判断ではなく CSS の機械的な値として扱える場合に限る。色・余白・typography は design system の契約で、直接値は一貫性、テーマ変更、レビューのしやすさを壊すためである。

## 状態とスタイル

部品の状態をスタイルへ出す手段は、次の順に選ぶ。

1. ネイティブの状態: `:disabled`・`[open]`・`:focus-visible` など
2. ARIA の状態: `[aria-current='page']` など（`Page/Archive/Pagination.tsx`）
3. `data-<状態>={boolean}` を属性として出し、`[data-<状態>='true']` で選ぶ（`UI/Toast.tsx` の `data-visible`）
4. 値が連続して変わるものは、CSS 変数で渡す

`data-slot` は、部品の境界を越えて選ぶときだけ付ける。例: 親の部品が、子の部品の中の要素を選ぶ（`UI/CodeBlock/CopyButton.tsx` の `copy-button` を `UI/CodeBlock.tsx` が選ぶ）。

## 参照

- Zero Margin: [layout.md](../components/layout.md#zero-margin-principle)
- デザイン原則: [principles.md](../design-system/principles.md)、トークン階層: [tokens.md](../design-system/tokens.md#トークン階層)
