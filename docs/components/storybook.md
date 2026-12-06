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
- `preview.tsx` の `parameters.a11y.test` を `'error'` にしてある。Vitest の `storybook` プロジェクト（`npm run test:stories`）で story を描画したとき、axe の違反があるとテストが失敗する。CI では `.github/workflows/pr-validation.yml` の `stories` ジョブが実行する

## 検査

`build/shared/storyCoverage.test.ts`（`npm test` の unit テスト）が、次を検査する。

- `src/components/UI/` の公開入口（配置型 B の内部実装と、テスト・story を除く `.tsx`）は、同じディレクトリに同名の `*.stories.tsx` を持つ。story を持たない公開入口は、理由を添えて同じファイルの `WITHOUT_STORY` に足す
- `src/components/` の story の `title` は、ファイルのパスから求めた値と一致する。値は、`src/components/` と `.stories.tsx` を除いたパスから `_shared` を除き、末尾の 2 つが同じ名前（`Avatar/Avatar`）なら 1 つにしたものである（`src/components/UI/Alert.stories.tsx` なら `UI/Alert`、`src/components/UI/Avatar/Avatar.stories.tsx` なら `UI/Avatar`）。いま一致しない story は `TITLE_MISMATCHES` に並べてある。`title` を変えると story の ID が変わり、VRT の基準画像を撮り直すことになるため、基準画像の更新と同時に直す
- `play` を持つ story と、`src/stories/design-tokens/` の story は、`!manifest` のタグを持つ（meta の `tags` に書けば、ファイルの全 story に効く）。[manifest curation](#manifest-curation) のうち、複合ストーリーとアンチパターンのデモは検査しない
- `src/components/UI/` の公開入口が export する部品（大文字で始まる名前の、関数宣言と、関数を入れた変数）は、`@summary` 付きの JSDoc を持つ（[typescript.md](../conventions/typescript.md#jsdoc)）

## ストーリー命名

- `export const` 名: PascalCase の英語（`Default`, `WithIcon`, `Disabled`）
- `name` プロパティ: 日本語（Sidebar 表示用）。`build/shared/japaneseText.test.ts` が、和文を含まない `name` を検出する
- 名前は **1 概念の変更点** を表現する（`Primary` ◯ / `SizesAndVariants` ✗）

## 参照

- Props 設計: [props-and-jsdoc.md](./props-and-jsdoc.md#props-設計)
- JSDoc: [props-and-jsdoc.md](./props-and-jsdoc.md#jsdoc--storybook-説明)
- TypeScript JSDoc: [typescript.md](../conventions/typescript.md#jsdoc)
- [Storybook AI Best Practices](https://storybook.js.org/docs/ai/best-practices)
