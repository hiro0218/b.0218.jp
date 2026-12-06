---
name: change-components
description: コンポーネントを追加・改名する。「コンポーネントを追加して」「部品を作って」「〜を UI に切り出して」「〜を改名して」「〜を Page 層へ移して」「story を足して」と言われたときに使う。対象は src/components/ 配下と、その story。
---

# コンポーネントを追加・改名する

## Read first

- [layers.md](../../../docs/architecture/layers.md): 層の責務と、層の間の import の向き。
- [file-placement.md](../../../docs/architecture/file-placement.md): 配置型 A・B・C と、内部実装の命名。
- [layout.md](../../../docs/components/layout.md): 「Zero Margin Principle」の節。
- [app-router.md](../../../docs/architecture/app-router.md): 「Server First / SSG」の節と「page.tsx にスタイルを定義しない」の節。
- [component-naming.md](../../../docs/components/component-naming.md): 命名の用語表と、正式名称に使わない語。
- [storybook.md](../../../docs/components/storybook.md): 1 ストーリー 1 概念、WHY の説明、`!manifest`。
- [props-and-jsdoc.md](../../../docs/components/props-and-jsdoc.md): Props 設計と `@summary`。
- 改名のときは [terminology.md](../../../docs/design-system/terminology.md) の「既存語の扱い」も読む。

## Steps

1. 置く層を layers.md の「レイヤー定義」の表で決める。ドメイン語やサイト設定を含む表示は `Page/` か `App/` に置く。`Functional/` に置く部品は、`null` か、`<script>`・`<link>`・`<meta>`・`<style>`・`<noscript>` だけを返す。
2. 配置型を file-placement.md の表で決める。配置型 B の内部実装は、親と同名のディレクトリに置き、export 名に親の名前を付けない。
3. 名前を component-naming.md の用語表で決める。Block・Wrapper・Text・Widget・Module を正式名称に使わない。例外は `CodeBlock` である。
4. 改名のときは、編集の前に旧名の参照元を数える: `grep -rn "<旧名>" src docs tests .claude .storybook`。
5. 実装する。既定は Server Component にする。`'use client'` は client-only hooks、イベントハンドラー、ブラウザ API を使うファイルだけに付ける。
6. ルート要素に外側の余白用の `margin` を書かない。兄弟との距離は、親の `gap` か `src/components/UI/Layout/` の layout primitive で作る。
7. UI の公開入口の export 関数に `@summary` 付きの JSDoc を書く。
8. 公開入口と同じディレクトリに story を作る。story の `title` を層とパスに合わせる。全ストーリーに「いつ・なぜ使うか」を書く。各ストーリーは 1 つの概念だけを示し、複数の軸や全 props を同時に示すストーリーには `tags: ['!manifest']` を付ける。`play` を持つ story にも `!manifest` を付ける。
9. 改名のときは、import 元、story の `title`、文書の中のパスを新名に直す。`UI/` の公開 API を移動・改名したときは、VRT の基準画像に影響する story の名前を、利用者への報告に列挙する。
10. `oxlint-check` skill を実行する。oxlint が検査するのは、層の依存（`no-restricted-imports`）、barrel（`**/index`）の import と `export *` 形式の barrel ファイル、default export、`page.tsx` の `css`・`styled` の import である。層の依存の一部は dependency-cruiser も検査する（layers.md の「レイヤー依存関係」の表）。
11. 次を順に実行する。
    - `./node_modules/.bin/tsrs --noEmit --skipLibCheck`
    - `npm test`(相対 import は `build/shared/relativeImports.test.ts`、文書のパスは `build/shared/docPaths.test.ts`、`export *` 以外の形式の barrel と、配置型 B の内部実装の外からの import は `build/shared/publicEntries.test.ts`、story の有無・`title`・`!manifest`・`@summary` は `build/shared/storyCoverage.test.ts` が検査する)
    - `npm run lint:deps`（dependency-cruiser の層の規則）
    - `npm run knip`（使われていない export・ファイル）
    - `npm run test:stories`（story を Chromium で描画して `play` を実行する。axe の違反でも落ちる）
    - `./node_modules/.bin/stylelint <変更した .css・.ts・.tsx>`
    - `./node_modules/.bin/markuplint <変更した .tsx>`（全体は回さず、変更したファイルだけを対象にする）
12. checklist.md の grep を、追加・変更したファイルに対して実行する。

## Checklist block

作業の報告に、`.claude/skills/change-components/checklist.md` の全 ID を 1 行ずつ `<ID>: ○` か `<ID>: ×` で書く。× には理由を続ける。作業に当たらない項目は ○ とし、行末に「対象外」と書く。「読んで確認」の項目は、見た行番号を添える。ID を 1 つも省かない。

## Done when

- `oxlint-check` skill の再 check で、`./node_modules/.bin/oxlint <変更したファイル>` と `./node_modules/.bin/oxfmt --check <変更したファイル>` の終了コードが 0 である。
- `./node_modules/.bin/tsrs --noEmit --skipLibCheck` の終了コードが 0 である。
- `npm test`・`npm run lint:deps`・`npm run knip`・`npm run test:stories` の終了コードが 0 である。
- 変更したファイルに対する `./node_modules/.bin/stylelint` と `./node_modules/.bin/markuplint` の終了コードが 0 である。
- 追加した UI の公開入口で、`grep -c "@summary" <公開入口>` が 1 以上である。
- 追加した公開入口と同じディレクトリで、`test -f <公開入口の拡張子を .stories.tsx に替えたパス>` の終了コードが 0 である。
- 改名のとき、`grep -rn "<旧名>" src docs tests .claude .storybook` が 0 件である。旧名が別の語の一部として残る行は、報告に行を列挙する。
- 報告に、checklist.md の全 ID の行があり、× が 0 件である。
