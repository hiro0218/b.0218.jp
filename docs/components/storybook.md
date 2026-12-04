# Storybook 規約

[Storybook AI Best Practices](https://storybook.js.org/docs/ai/best-practices) に準拠。AI manifest と開発者の両方にとって再現性の高いストーリーを維持する。

## Story 単一責任

1 ストーリーは **1 つの概念・ユースケース** のみを示す。

- ✅ `Primary`, `WithIcon`, `Disabled` のように変更点が 1 つ
- ❌ `SizesAndVariants` のように複数軸を同時表示する
- ❌ `FullContent` / `全属性` のように全 props を同時指定する

### 複合ストーリーが必要な場合

レイアウトリファレンスとして最大構成を残したい場合は許可する。ただし **必ず** `tags: ['!manifest']` を付与し、AI manifest から除外する。

```tsx
export const FullContent: Story = {
  tags: ['!manifest'],
  name: '全属性',
  // ...
};
```

## Descriptive WHY

全ストーリーに説明を書く。書き方は、`parameters.docs.description.story` と、export 直前の JSDoc のどちらでもよい。Storybook が JSDoc を同じ `parameters.docs.description.story` に変換するため、表示は変わらない。両方あるときは `parameters.docs.description.story` が表示される。「**いつ・なぜ使うか**」を書き、「何を表示するか」は書かない。詳細は [props-and-jsdoc.md](./props-and-jsdoc.md#jsdoc--storybook-説明) を参照する。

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

## manifest curation

以下のストーリーには `tags: ['!manifest']` を付与して AI manifest から除外する:

- インタラクションテスト専用（`play` 関数を持つ）
- 複合ストーリー（全属性・最大構成のレイアウト確認用）
- Design Tokens のように動的評価が必要なページ
- アンチパターンや非推奨 API のデモ

## 設定

正は `.storybook/main.ts` と `.storybook/preview.tsx` である。

- props の JSDoc と型情報は、`react-docgen-typescript` で AI manifest に渡す
- autodocs は、`preview.tsx` の `tags: ['autodocs']` で全ストーリーに効く
- ストーリーの `parameters.layout` は、`centered`・`padded`・`fullscreen` から表示に合うものを選ぶ

## ストーリー命名

- `export const` 名: PascalCase の英語（`Default`, `WithIcon`, `Disabled`）
- `name` プロパティ: 日本語（Sidebar 表示用）
- 名前は **1 概念の変更点** を表現する（`Primary` ◯ / `SizesAndVariants` ✗）

## 参照

- Props 設計: [props-and-jsdoc.md](./props-and-jsdoc.md#props-設計)
- JSDoc: [props-and-jsdoc.md](./props-and-jsdoc.md#jsdoc--storybook-説明)
- TypeScript JSDoc: [typescript.md](../conventions/typescript.md#jsdoc)
- [Storybook AI Best Practices](https://storybook.js.org/docs/ai/best-practices)
