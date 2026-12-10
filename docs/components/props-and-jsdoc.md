# Props と JSDoc

## Props 設計

Props はコンポーネントの公開契約である。呼び出し側がレイアウト責務、HTML semantics、状態責務を読める名前にする。

- boolean props は表示状態や挙動の切り替えに限定する。複数の boolean が組み合わさって variant になる場合は union / variant prop を検討する
- `className` は公開入口で受けてよい。外部 margin のためではなく、配置先固有の layout integration や Storybook / test のための逃げ道として扱う
- DOM 要素を切り替える props は `as` を基本にする。操作部品は閉じた union（`IconLink` の `'link' | 'externalLink'`）、配置部品は任意の要素（`UI/Layout/Stack.tsx`）を受ける。見出し階層のように用途が限定される場合は `titleTagName` など、意味が分かる名前を使う
- variant の具体値や ARIA role は、既存 token、対象 UI の意味、アクセシビリティ要件に合わせ、呼び出し側が理解できる union 名と DOM semantics を選ぶ

## JSDoc / Storybook 説明

配置型 B の内部実装は、外部公開しない限り `@summary` を要しない。内部実装単体の Storybook を作る、または内部実装を直接テスト対象にする場合は、公開入口との関係が分かる JSDoc を付ける。

Props JSDoc は名前と型で自明なら書かない。次の場合だけ書く。

- ドメイン固有の意味: `type: AlertType` -> `/** 重要度と視覚表現が変わる */`
- 動作が不明: `tooltip?: string` -> `/** ホバー時のツールチップ文字列。指定すると Tooltip でラップする */`
- 単位情報: `size?: 'md' | 'touch'` -> `/** 一辺の長さ。'md'（既定）はタッチの画面 44px・マウスの画面 36px、'touch' は常に 44px（コンパクトな配置でのタッチターゲット） */`
- 使い分けガイド: `titleTagName` -> `/** 一覧ページでは h2、単体では h3 が典型 */`

ストーリーの説明の書き方は [storybook.md](./storybook.md#descriptive-why) にある。
