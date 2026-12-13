# レイヤーと依存方向

`src/components/{UI,Functional,Page,App}/` の層の責務を定める。import の向きは lint が検査する。

## レイヤー定義

| 層            | 定義                                                                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `UI/`         | 表示・操作の基礎コンポーネント。props で入力を受け、data loading、URL 状態、グローバル副作用、ページ単位の composition を持たない。新規 UI はドメイン非依存を原則とする |
| `Functional/` | 視覚 DOM を持たない副作用コンポーネントの層                                                                                                                             |
| `Page/`       | ページ種別ごとの composition 層。UI と Functional を組み合わせ、Post / Tag / Page などのドメイン表示を構成する                                                          |
| `App/`        | サイト全体の shell、global UI、URL / storage / search dialog などサイト横断状態、自己完結した Feature Module を置く最上位層                                             |

- 視覚 DOM を描画するコンポーネントは `UI/` / `Page/` / `App/` に置き、非表示の副作用と混ぜない
- ドメイン語やサイト設定を含む表示は、`UI/` に置かず、`Page/` か `App/` に置く
- `UI/` の公開 API を移動・改名するときは、影響範囲（import 元、Storybook の `title`、VRT の基準画像）を確かめてから行う

## Feature Module

Feature Module は、`App/` の中で独自の hooks / engine / types を持つ自己完結した module である。外部からは公開入口だけを import する。

- ページ種別に閉じた機能が独自の hooks / engine / utils / types を要するときは、`App/` や `src/hooks/` へ移さず、`Page/<Domain>/` の中に同じ構造で置く
- `App/` と `Page/` はスコープで分ける。サイト横断の機能（ヘッダー、検索、レイアウトなど）は `App/`、ページ種別に閉じる機能（記事ページの目次など）は `Page/<Domain>/` に置く
- 公開入口だけを import させる規約と層の依存の規則は、`Page/` の Feature Module の中にも当てはまる

### module 境界

「module 外」は、その module のディレクトリの外にある runtime code を指す。module 内の test / Storybook は内部詳細を直接検証してよい。

### 公開入口

公開入口は 1 ファイルに限らない。外部から直接使う必要がある top-level の component / provider / lifecycle API を公開入口にし、内部実装は module 外から import させない。外部が lifecycle API を要するときは、top-level の facade を作る。
