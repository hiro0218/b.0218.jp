# Storybook 規約

## Story 単一責任

1 ストーリーは **1 つの概念・ユースケース** のみを示し、名前もその 1 つの変更点を表す。

- ✅ `Primary`, `WithIcon`, `Disabled` のように変更点が 1 つ
- ❌ `SizesAndVariants` のように複数軸を同時表示する
- ❌ `FullContent` / `全属性` のように全 props を同時指定する

レイアウトリファレンスとして最大構成や全 variant の一覧を残したい場合は、複合ストーリーにしてよい。複合ストーリーと、アンチパターンや非推奨 API のデモには、**必ず** `tags: ['!manifest']` を付与し、AI manifest から除外する。

## Descriptive WHY

ストーリーの説明には「**いつ・なぜ使うか**」を書き、「何を表示するか」は書かない。responsive や visual state のストーリーでも、幅や見た目だけを説明せず、その状態を保証したい利用文脈を書く。

```tsx
// ✅ WHY を記述
parameters: {
  docs: {
    description: {
      story: '取り消し不能な操作やデータ損失の可能性がある場合に使用する。',
    },
  },
},

// ❌ WHAT しか書いていない
parameters: {
  docs: {
    description: {
      story: '警告アイコンと背景色が表示される。',
    },
  },
},
```
