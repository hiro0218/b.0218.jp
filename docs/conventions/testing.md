# テスト規則

## Unit / Component Test

- `export` された関数・クラス・メソッド、公開 API として使われる機能を対象にする
- 配置型 B の内部実装は、公開入口のテストで振る舞いを覆えるなら個別のテストは要らない。分岐・状態・アクセシビリティの責務が内部実装に閉じる場合は、内部実装を直接テストする
- 振る舞いを変えたら、同じ作業の中でテストも直す。テストの削除や期待値の緩和で通さない
- 実装の定数（URL・ラベル・文言）を期待値に書き写すだけのテストは足さない。テストは、分岐・計算・境界値のように、定数を読むだけでは正しさが分からない振る舞いに書く（文書のみ）
- カバレッジの目標は 80% 以上。下限は `vitest.config.mts` の `coverage.thresholds` に置き、下回ると `npm run coverage` が失敗する。`build/` の下限は目標より低いので、テストを足して上がった分は下限も上げる
- AAA パターンを守る
- テスト名は「〜の場合、〜を返す」（E2E は「〜の場合、〜する」）の形にする
- 外部 API、ファイルシステム、時刻依存はモックする
- DOM を使うテストは Chromium、それ以外は Node で動く。振り分けは `vitest.config.mts` の `DOM_TESTS` が決め、`src/` の `*.test.tsx` は既定で Chromium に入る。DOM を使う `*.test.ts` を足すときは `DOM_TESTS` に加える（加えないと Node で動き、`document is not defined` などで落ちる）

## 対話する部品のテスト

開閉・焦点・キー操作を持つ部品は、振る舞いを決めるものでテストの置き場を分ける。

- このリポジトリの JS が決める振る舞い（状態の遷移、タイマー、ARIA 属性の付与）は、部品の隣の `*.test.tsx`（Vitest の browser mode、Chromium）で確かめる
- ブラウザが決める振る舞い（top layer、Esc による cancel、モーダルの焦点の取り込みと復元、背景のクリック）は、Playwright の実入力で確かめる。サイトの画面で操作するものは `tests/e2e/specs/`、Storybook で描ける UI 部品は `tests/vrt/` の `*.interaction.spec.ts` に置く
- `showModal()`・`close()`・`matchMedia()` などのブラウザの API をスタブに置き換えて通ったテストは、Chromium で動いていても、ブラウザの挙動を保証しない
- キーボード操作と ARIA 属性の期待値は、WAI-ARIA Authoring Practices の該当パターンに合わせる。React Aria の挙動が異なる場合は React Aria を採り、テストに理由を書く
- React Aria の内部の実装は、重ねてテストしない
- ブラウザの API を使う部品は、サーバーでのレンダリングで例外が出ないことも確かめる

## デザインの規則のテスト

- DESIGN.md と `docs/design-system/` に足す・変える規則のうち、計算値（`getComputedStyle`）や要素の位置（`getBoundingClientRect`）で判定できるものは、`tests/e2e/specs/` の E2E で確かめる。規則の文書には、確かめるテストのファイルを書く（例: DESIGN.md の「押せる大きさは 2 段」と `tests/e2e/specs/iconTargetSize.spec.ts`）
- この規則は、足す・変える規則にだけ当てはめる。既にある規則に、テストを遡って足すことは求めない
- どの規則が計算値や位置で判定できるかは、型・lint・テストでは確かめられない（文書のみ）

## 既知の欠陥の残し方

直せていない欠陥を、失敗する通常のテストのまま残さず、skip もしない。Vitest は `test.fails`、Playwright は `test()` の中の `test.fail()` で、いまは失敗することを確かめる形にする。axe の違反だけは例外で、`tests/e2e/specs/a11y.spec.ts` の `disabledRules` に従う。

## Cross-Browser

- 確認の対象は Chrome・Firefox・Safari とする。CI の Playwright は Chromium だけなので、Firefox と Safari は手元か実機で、スクロール、モーション、フォールバックの動作を確かめる
- Playwright が同梱する Firefox と WebKit は `browserslist` の下限より新しく、`@supports` の外（機能の無い側）を再現できないため、CI に入れない
