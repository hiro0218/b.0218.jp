# Design System 用語規則

## 目的

UI 命名から、責務・HTML/CSS の実体・再利用範囲・変更影響を読めるようにする。実装、Storybook、JSDoc、レビュー時の正式名称に適用する。

Post / Tag / Source などのドメイン語彙は対象外で、[domain-vocabulary.md](../architecture/domain-vocabulary.md) を優先する。

## 既存語の扱い

既存の公開 API、CSS custom property、Storybook title、JSDoc、テスト名は、規則変更に巻き込んで影響範囲未確認のまま改名しない（暗黙の利用箇所が壊れるため）。

| 分類                                 | 扱い                                                                                         |
| ------------------------------------ | -------------------------------------------------------------------------------------------- |
| 既存 API / token 名                  | 互換性を優先して維持する。変更する場合は利用箇所、Storybook、JSDoc、テストへの影響を確認する |
| 新規または変更中の正式名称           | この規則の推奨語に合わせる                                                                   |
| 人間向けの説明文・見出し             | 既存 API 名を説明する場合でも、責務名を併記して誤読を避ける                                  |
| 色 token / semantic token の role 名 | `Text Heading` のような色ロールの接頭辞の `Text` は許容する。UI 部品名の `Text` とは区別する |

## 公開範囲とスコープ修飾

名称は再利用範囲に合わせる。

| 再利用範囲                    | 命名方針                                                     | 例                                                                     |
| ----------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| 汎用 UI primitive             | ドメインや配置先に依存しない責務名                           | `Cluster`, `Grid`, `Stack`                                             |
| Page / App 固有コンポーネント | 配置先や責務を scope prefix で示す                           | `PostShare`, `PostContent`, `ArchiveIntro`                             |
| 配置型 B の内部子要素         | 親ディレクトリで scope が決まるので、scope prefix を付けない | `ArticleCard/Header.tsx` の `Header`、`ArticleCard/Tags.tsx` の `Tags` |

- 既存 primitive で責務を満たせる場合は、新しい名前を増やさない。
- 再利用範囲が不明なレビューでは決め打ちせず、「汎用なら scope なしの責務名、特定 scope 専用なら scope prefix 付き（例: `PostShare`）」と両案を条件付きで提案する。

## Web 標準語との衝突回避

HTML/CSS/ARIA で意味が定まっている語は、その意味でだけ使う。特に `block`、`button`、`menu`、`columns`、`row` を便利な総称にしない。

| 語         | 意味                                                                         | 使わない場面                                         |
| ---------- | ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| Link       | ページを移動する `<a>`（Next.js `Link`）。見た目がボタンでも Link            | `<button>`                                           |
| Button     | ページの中の操作を起こす `<button>`、`<input type="submit">`                 | `<a>`                                                |
| Navigation | 通常のサイトの導線                                                           | 操作の選択肢                                         |
| Menu       | 操作を実行したり選んだりする選択肢の一覧                                     | サイトの導線                                         |
| Columns    | CSS Multi-column Layout の段組み                                             | Flexbox や Grid の列                                 |
| Row        | 配置の結果の説明                                                             | 要素の名前                                           |
| Container  | `container-type`（または `container`）でサイズクエリの問い合わせ先にした要素 | 幅を制限して中央に寄せるだけの要素（`Inner` を使う） |

## 構造・余白・レイアウト用語

| 語      | 意味                                                                                        | 避ける語・使わない場面                 |
| ------- | ------------------------------------------------------------------------------------------- | -------------------------------------- |
| Section | ページの中の意味のある区画。`<section>` と 1 対 1 とは限らない                              | 汎用 `Group`。幅を制限するだけの要素   |
| Inner   | 区画の中で内容の幅を制限し、中央に寄せる、基礎の layout 境界（`SectionInner`、`PostInner`） | `Container`、`Wrapper`                 |
| Outer   | 親が子のコンポーネントの配置と外側の余白を決める要素。親の子要素として扱う                  | `Wrapper`。単独のコンポーネントにする  |
| Gutter  | コンテンツの外縁と画面の端のあいだの、インライン方向の余白。サイト全体で 1 つのトークン     | 列や子要素どうしの間隔                 |
| Gap     | Flexbox や Grid の子要素どうしの間隔                                                        | 画面の端との余白、通常フローのマージン |

- Inner、Outer、Container は単独で使わず、対象を表す語を付ける（section-inner、card-outer、list-container）。
- 新規の内容幅制御、中央寄せ、gutter 付与のコンポーネントは、別の layout 機構（CSS multi-column 専用、masonry など）でない限り `Inner` を基本にする。

## 用語分類軸

`Component`、`Template`、`Dynamic Element`、`Theme` を同じ分類軸で扱わない。React コンポーネントであることだけを理由に、すべてを `Component` と説明しない。

- `Component`: 単一の定義で管理され、差し替えられる入力点（props、slots、variants）を持つ再利用単位。見た目が共通なだけの断片には使わない
- `Template`: ページ単位で条件つきに適用する描画の定義
- `Dynamic Element`: 状態遷移やユーザー操作を中心に説明する UI（Component と兼ねてよい）
- `Theme`: Panda CSS token / semantic token / CSS variable など外観の契約

`primitive` は、`UI/Layout/` の layout primitive と、デザイントークンの primitive 階層だけを指す。状態や操作を束ねる hook・部品の分割には使わない。

「機能」を層の名前にしない。業務の知識を持つ部品は `Page/` と `App/` に置き、`Functional/` は視覚 DOM を持たない副作用コンポーネントの層である。

## テキスト用語

`Text` は正式名称として広すぎるので、公開 API、Storybook、JSDoc では具体化する。単一段落、ラベル、長文編集領域、記事本文 HTML を `Text` にまとめない。

| 用途                               | 推奨語                                                          |
| ---------------------------------- | --------------------------------------------------------------- |
| 単一段落                           | `Paragraph`                                                     |
| インライン文字列                   | `Label`（フォーム / ボタン）、`Caption`（補足）、`Name`（識別） |
| 見出し、段落、リストを含む長文領域 | `Rich Text`                                                     |
| 記事本文 HTML                      | `Post Content` / `Article Content`                              |

## 判定フロー

新しい UI 名称を追加する前に、次を順に判定する。違反があれば別案にする。

1. Web 標準語と衝突しないか（「Web 標準語との衝突回避」）
2. 視覚特性（`Round`、`Big` など）ではなく、責務・HTML/CSS の実体・スコープを表しているか
3. 既存名を巻き込んで改名していないか（「既存語の扱い」）
4. `Inner` や scope 付き責務名で代替できないか（「構造・余白・レイアウト用語」）
5. 再利用範囲に合った粒度か（「公開範囲とスコープ修飾」）
6. `UI/` / `Page/` / `App/` / `Functional/` の責務と一致するか（[layers.md](../architecture/layers.md#レイヤー定義)）

## 参照

- コンポーネントの層と配置: [layers.md](../architecture/layers.md)、[file-placement.md](../architecture/file-placement.md)
- 命名の用語表（このファイルに無い語）: [component-naming.md](../components/component-naming.md)
