# Dynamic Element 規則

## Dynamic Element

この節は、`Dynamic Element`（状態遷移やユーザー操作を中心に説明する UI）に適用する。用語は [terminology.md](../design-system/terminology.md) を参照する。Tooltip・DropdownMenu・Toast・ZoomImage・SearchDialog が当たる。部品が小さく、利用箇所も少ないため、構造は増やさない。hook は既定で部品の本体に書き、`primitive/` や `behaviors/` のような層を足さない（分けるかは「構造を分けるか」の節で判断する）。

### 手段の優先順位

次の順に選ぶ。

1. ネイティブ: HTML・CSS・DOM API（`<dialog>` と `showModal()`、`:disabled`、`[open]`、anchor positioning など）
2. React Aria の hook: 個別パッケージ（`@react-aria/*`）から、必要なものだけを import する
3. 自作

React Aria の hook を使う前に、React Aria MCP で props と振る舞いを確かめる。

`react-aria-components` は採らない。初期 JS の予算（`package.json` の `nextBundleAnalysis`）があるためである。`src/` で `react-aria` と `react-aria-components` を import すると、oxlint の `no-restricted-imports` が error にする（[linting.md](../tooling/linting.md#採らない-api)）。

### 対象ブラウザより新しい機能

`package.json` の `browserslist` に届かない機能は、段階的強化でだけ使う。条件は、無くても同じ操作が完了することと、分岐が `@supports` か 1 行の機能検出で済むことである。例: `UI/DropdownMenu/styles.ts` の anchor positioning。`<dialog>` の `closedby`、`popover="hint"`、`interestfor` は使わない。JSX の `closedby` と `interestfor` は oxlint の `react/forbid-dom-props` が error にする。`popover="hint"` は検査していない。`browserslist` の下限のブラウザがこれらに対応したら、`closedby="any"` と popover に置き換える。

### モーダル

新規のモーダルは、`<dialog>` と `showModal()` だけで作り、`useDialog` と `FocusScope` を足さない。`src/` で両者を import すると、oxlint の `no-restricted-imports` が error にする（下の既存のモーダル 2 ファイルは除く）。ダイアログの外は `showModal()` が操作を受け付けなくし、閉じたあとの焦点の復帰もブラウザが行う。既存のモーダルは、ネイティブの `<dialog>` に `useDialog` と `FocusScope` を併用している。対象は `App/Search/SearchDialog.tsx` と `UI/ZoomImage/Dialog.tsx` で、ネイティブだけへ段階的に移す。`useDialog` は iOS Safari の VoiceOver に向けた回避策（0.5 秒待ってから blur して再 focus する）を持つため、移行では iOS 実機で確認する。

### 状態と公開 API

- 状態の置き場は、URL、ネイティブの状態（`[open]` など）、ARIA、本体の `useState`、親の順に選ぶ。
- 画面からの操作と、コードからの呼び出しは、同じ関数を通す。
- 操作できる部位には、すべてアクセシブルな名前を付ける。名前は、見える文字を含める（WCAG 2.5.3）。
- 要素の差し替えは `as` にする。操作部品は閉じた union（`IconLink` の `'link' | 'externalLink'`）、配置部品は任意の要素（`UI/Layout/Stack.tsx`）を受ける。`render` は足さない。
- アイコンだけの部品のルート要素には、`aria-label` を型で必須にする（`IconButton`、`IconLink`）。内側の部位の名前は `<部位>Label` とする（`DropdownMenu` の `triggerLabel`）。
- 部品が受け取った props は、描画する要素へ渡す。ホバーとフォーカスの props は、焦点を取れる要素そのものへ渡す（`UI/Tooltip.tsx`）。
- `apiRef` と `useImperativeHandle` は使わない。`src/` で `react` の `useImperativeHandle` を import すると、oxlint の `no-restricted-imports` が error にする。`apiRef` は検査していない。外からの操作は、次のどちらかで公開する。
  - 親が hook を持って状態を渡す（`Page/Post/Share.tsx` と `UI/Toast.tsx`）
  - Provider と `use<名前>()` を使う（`App/Search/SearchProvider.tsx` の `useSearchOpener`）
- `src/hooks/` には、ドメインに依存せず、2 か所以上から使う hook だけを置く。部品専用の hook は、その部品のディレクトリの直下に `use<名前>.ts` として置く。

### 構造を分けるか

分けるのは、次の 3 つがそろうときである。1 回の変更が境界を横切ると、直す場所と、そろえる約束が増えるためである。

1. 分けた片方だけが変わる。
2. 分けた境界の約束を、型・テスト・lint で検査できる。
3. 1 回の変更で読む範囲と確かめる範囲が減る。

条件がそろいやすいのは、次の場合である。

- 同じ決定を 2 つ以上の部品が知っている。決定を 1 か所に寄せる（hook なら `src/hooks/`）
- 同じ振る舞いに 2 つ目の見た目が要る。hook と見た目を分ける
- 部品を通すと確かめにくい計算がある。その関数を、同じディレクトリのファイルに切り出す
- 別のファイルとの約束を、コメントだけで守っている。共有の定数、属性、テストにする

## 参照

- 用語規則: [terminology.md](../design-system/terminology.md)
- スタイリング: [styling.md](../conventions/styling.md)
- テスト: [testing.md](../conventions/testing.md)
- client 境界と遅延読み込み: [app-router.md](../architecture/app-router.md#client-境界と遅延読み込み)
