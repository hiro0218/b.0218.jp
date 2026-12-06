# テスト規則

## Unit / Component Test

- フレームワークは Vitest、DOM 操作は jsdom。
- モックは `vi.mock()` / `vi.fn()` を使う。
- グローバル（`window`・`globalThis`・`global`・`self` のプロパティ）は、代入で置き換えず `vi.stubGlobal` で置き換える。`vi.stubGlobal` と `vi.spyOn` は、`beforeEach` かテストの中で呼ぶ。`vitest.config.mts` の `unit` プロジェクトの `restoreMocks`・`unstubGlobals` が、各テストの前に置き換えを戻すためである。トップレベル、`beforeAll`、`describe` の本体、`vi.hoisted`・`vi.mock` の工場で置き換えると、最初のテストの前に消える。代入と、これらの場所での呼び出しは、`build/shared/testGlobals.test.ts` が検出する。
- `export` された関数・クラス・メソッド、公開 API として利用される機能を対象にする。
- 配置型 B の内部実装は、親から相対 import するために export していても、公開入口テストで振る舞いを十分に覆えるなら個別テスト必須ではない。分岐・状態・アクセシビリティ責務が内部実装に閉じる場合は内部実装を直接テストする。

## 変更とテスト

- 振る舞いを変えたら、同じ作業の中でテストも直す。テストの削除・skip・期待値の緩和で通さない。`*.test.{ts,tsx}` の `skip`・`only`・検証の無いテスト・条件の中の `expect` は、oxlint が error にする（[linting.md](../tooling/linting.md)）。削除と期待値の緩和は機械では検出しない
- Claude Code は、`npm test` と同じ unit テストが落ちると作業を終えられない（Stop hook の `.claude/hooks/stop-test.sh`。設定は `.claude/settings.json`）。作業ツリーの状態が前回の成功から変わっていなければ、実行を省く。同じ状態で止めるのは 1 回だけで、2 回目は失敗が残っていることを表示して終える
- CI は `.github/workflows/pr-validation.yml` の「Vitest」で同じテストを実行する
- story は、同じ workflow の `stories` ジョブの「Vitest stories」が `npm run test:stories` で実行する。Vitest の `storybook` プロジェクト（`vitest.config.mts`）が、`.storybook/main.ts` の stories を Chromium で描画し、`play` の操作を実行する。axe の違反でも失敗する（[storybook.md](../components/storybook.md#検査)）

## 配置ルール

ユニットテストのファイルは対象ファイルと同じディレクトリに配置する。`__tests__` / `__test__` ディレクトリは使用しない。

```txt
src/components/Page/_shared/ArticleCard.tsx
src/components/Page/_shared/ArticleCard.test.tsx
```

統合テスト、E2E、VRT は `tests/` に配置可能である。

ファイル名は、対象のファイル名に `.test` を足したものにする。複数のモジュールを通す結合テストは `.integration.test` にする（`src/components/Page/_shared/HTMLParser.integration.test.tsx`）。対象と同じディレクトリに同名のファイル（または同名のディレクトリの `index`）が無い `*.test.*` と、`__tests__`・`__test__` の下のテストは、`build/shared/testPlacement.test.ts` が検出する。リポジトリ全体を検査するテストのように対象のファイルを持たないものは、同じファイルの `WITHOUT_SUBJECT` に足す。検査の対象は、Git の追跡ファイルと、無視されていない未追跡ファイル（どちらも `.claude/` を除く）の `*.test.*` で、Playwright の `*.spec.ts` は対象外である。

## Unit Test Style

- カバレッジ目標は 80%以上。
- ファイル名は `src/lib/tag/routing.ts` -> `src/lib/tag/routing.test.ts`。
- AAA パターンを守る。
- テスト名は日本語で「〜の場合、〜を返す」形式にする。`build/shared/japaneseText.test.ts` が、和文を含まない `test`・`it`・`describe` の題を検出する（和文を含むかだけを見て、形式は見ない。`describe` は関数名だけを題にしてよい）。
- 外部 API、ファイルシステム、時刻依存はモックする。
- 時刻依存は `vi.useFakeTimers` + `vi.setSystemTime` を使う。`new Date()` か `Date.now()` を書いたテストファイルに `vi.setSystemTime(` が無いと、`build/shared/testPlacement.test.ts` が落ちる（ファイル単位の文字列の検査で、呼び出しがどのテストにあるかは見ない）。

## 対話する部品のテスト

開閉・焦点・キー操作を持つ部品は、振る舞いを決めるものでテストの置き場を分ける。

- このリポジトリの JS が決める振る舞いは、部品の隣の `*.test.tsx`（Vitest、jsdom）で確かめる。例は状態の遷移、タイマー、ARIA 属性の付与である（`src/components/UI/Tooltip.test.tsx`）
- ブラウザが決める振る舞いは、Playwright の実入力で確かめる。例は top layer、Esc による cancel、モーダルの焦点の取り込みと復元、背景のクリックである
  - サイトの画面で操作するものは `tests/e2e/specs/` に置く（`searchDialog.spec.ts`）
  - Storybook のストーリーで描ける UI 部品は、`tests/vrt/` に `*.interaction.spec.ts` として置く（`zoomImage.interaction.spec.ts`）
- jsdom の `HTMLDialogElement` には `showModal()` と `close()` が無い。スタブで通ったテストは、ブラウザの挙動を保証しない（`ZoomImage.test.tsx` はスタブしている）

- 要素はロールとアクセシブルな名前で探し、利用者と同じ操作で確かめる。`*.test.{ts,tsx}` と `tests/` の `querySelector`・`querySelectorAll`・`getByTestId` などの `*ByTestId` の呼び出しは、oxlint の `local/prefer-role-query`（`build/lint/plugin.mts`。`oxlint.config.mts` が `jsPlugins` で読む）が error にする
  - ロールと名前で同じ強さに確かめられない呼び出しだけを、`oxlint.config.mts` の `DOM_QUERY_ALLOWANCES` に、ファイル・第 1 引数（文字列ならその値、ほかは式のソース）・理由で足す。例は、ロールを持たない要素（`script`、`pre`）、CSS・microformats・外部の script が選ぶ class・属性の約束、`aria-hidden` の装飾、ある属性を持つ要素が文書のどこにも無いことの確認である
  - 許可に当たる呼び出しが無くなると、同じ規則が error にする。許可はファイルと引数の組で決まり、行は見ない
  - `closest`・`getElementById`・Playwright の `locator` は検出しない
- キーボード操作と ARIA 属性の期待値は、WAI-ARIA Authoring Practices の該当するパターンに合わせる。React Aria の挙動がこれと異なる場合は React Aria の挙動を採り、テストに理由を書く
- React Aria の内部の実装は、重ねてテストしない
- ブラウザの API を使う部品は、サーバーでのレンダリングで例外が出ないことも確かめる

## 既知の欠陥の残し方

直せていない欠陥を、通常のテストにして失敗させたままにしない。skip もしない。axe の違反だけは例外で、「Accessibility」の `disabledRules` に従う。

- Vitest は `test.fails`、Playwright は `test()` の中の `test.fail()` で、いまは失敗することを確かめる形にする
- 直すと、期待していた失敗が起きなくなってテストが落ちる。そのときに印を外す
- 印の直前に、欠陥の原因を 1 文で書く

## Visual Regression

- Playwright で Storybook のストーリーを撮影し、ベースラインと比べる。対象のストーリーと、ベースラインの取得・更新の手順は [tests/vrt/README.md](../../tests/vrt/README.md) に従う。
- 撮影は Chrome のデスクトップの 1 種類で行う（ビューポートは `playwright.vrt.config.ts`）。
- ライトモードのみ（ダークモード未対応）。

## Accessibility

- 自動検査は axe-core で行う。`tests/e2e/specs/a11y.spec.ts` が、主要な画面と検索ダイアログを開いた状態を検査する
- 検査の下限は WCAG 2.2 AA（タグ `wcag2a`・`wcag2aa`・`wcag21a`・`wcag21aa`・`wcag22aa`）である。best-practice のルールは含めない
- 直せていない違反は、そのルール ID だけを `disabledRules` で無効にし、理由を書く。ページ全体を除外しない
- キーボード操作は、Playwright の実入力で確かめる（`tests/e2e/specs/searchDialog.spec.ts`）
- `prefers-reduced-motion` は、`playwright.e2e.config.ts` が `reduce` を既定にする。`no-preference` の経路は `page.emulateMedia({ reducedMotion: 'no-preference' })` で別に確かめる。CSS が動きを作る宣言に、`reduce` で止める対があるかは `build/shared/reducedMotion.test.ts` が検査する（基準と例外は [styling.md](./styling.md#動きを減らす設定)）

## E2E

- Playwright（chromium のみ）を使用する。
- テスト名は日本語で、「〜の場合、〜する」の形にする（Unit Test Style と同じ。`build/shared/japaneseText.test.ts` が `tests/` の題も検出する）。
- 手動 dev server は HTTPS 必須: `https://localhost:8080`。
- Playwright E2E は `playwright.e2e.config.ts` の `webServer` と `baseURL` に従う。
- タイムアウトベースのアサーションを避け、deterministic な待機を使用する。
- `waitForTimeout`, `waitUntil: 'networkidle'`, `waitForNavigation`, `{ force: true }`, `page.pause()` は禁止（oxlint error）。
- `waitForSelector`, ElementHandle, `$eval` も禁止し、locator / web-first assertion を使う（oxlint error）。
- Next の `window.__NEXT_HYDRATED` は、Next のテストモードだけで立つ。アプリには、`src/components/App/Header/Layout.tsx` がハイドレーションのあとに `useSyncExternalStore` で立てる `data-is-mounted` がある。
- 検索の `/` キーは、listener を effect で登録する。`load` の直後に押すと開かない。操作の前に `header[data-is-mounted="true"]` を待つ（`tests/e2e/helpers/searchDialog.ts`）。
- 操作を `expect(...).toPass()` でやり直さない。hydration の直後の 1 回目が効かない退行を、2 回目で通して隠すため。

待機は時間や通信の静止ではなく、ユーザーから見える完了状態、URL、イベントを待つ。失敗時にアプリの未完了状態を検出でき、flake を隠さないためである。

| 避ける API                       | 置換先                                                                      |
| -------------------------------- | --------------------------------------------------------------------------- |
| `page.waitForTimeout(...)`       | `await expect(locator).toBeVisible()` / `toHaveText()` / `toHaveURL()` など |
| `waitUntil: 'networkidle'`       | 画面上の完了状態を表す locator assertion                                    |
| `page.waitForNavigation()`       | 操作と `expect(page).toHaveURL(...)` の組み合わせ                           |
| `locator.click({ force: true })` | クリック可能状態を妨げる原因を修正し、通常の `click()` を使う               |
| `page.waitForSelector(...)`      | `page.getByRole(...)` などの locator + web-first assertion                  |

検索時は `waitForTimeout|networkidle|waitUntil.*networkidle|waitForNavigation|force: true|waitForSelector|page\.pause` を見る。

## Cross-Browser

- 確認の対象は Chrome・Firefox・Safari とする。CI の Playwright は、Chromium のデスクトップだけで動かす（`playwright.e2e.config.ts`・`playwright.vrt.config.ts`）。Firefox と Safari は、手元か実機で確認する。
- Playwright が同梱する Firefox と WebKit は、`browserslist` の下限より新しい。下限に届かない機能の「無い側」（`@supports` の外）を再現できないため、CI には入れない。
- スクロール、モーション、フォールバックの動作を検証する。

## 参照

- コンポーネント配置: [file-placement.md](../architecture/file-placement.md#ファイル配置パターン)
- Linting: [linting.md](../tooling/linting.md)
