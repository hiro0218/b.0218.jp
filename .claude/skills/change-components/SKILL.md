---
name: change-components
description: コンポーネントを追加・改名する。「コンポーネントを追加して」「部品を作って」「〜を UI に切り出して」「〜を改名して」「〜を Page 層へ移して」「story を足して」と言われたときに使う。対象は src/components/ 配下と、その story。
---

# コンポーネントを追加・改名する

## Read first

- [layers.md](../../../docs/architecture/layers.md): 層の責務。
- [file-placement.md](../../../docs/architecture/file-placement.md): 配置型 A・B・C。
- [layout.md](../../../docs/components/layout.md): 「Zero Margin Principle」の節。
- [app-router.md](../../../docs/architecture/app-router.md): 「Server First / SSG」の節。
- [component-naming.md](../../../docs/components/component-naming.md) と [terminology.md](../../../docs/design-system/terminology.md): 名前に使う語。改名のときは terminology.md の「既存語の扱い」も読む。
- [storybook.md](../../../docs/components/storybook.md): 1 ストーリー 1 概念、WHY の説明、`!manifest`。
- [props-and-jsdoc.md](../../../docs/components/props-and-jsdoc.md): Props 設計。

## Steps

1. 置く層を layers.md の「レイヤー定義」の表で、配置型を file-placement.md で決める。ドメイン語やサイト設定を含む表示は `Page/` か `App/` に置く。
2. 改名のときは、編集の前に旧名の参照元を数える: `grep -rn "<旧名>" src docs tests .claude .storybook`。改名の後に同じ grep を実行し、旧名が別の語の一部として残る行は報告に列挙する。
3. ルート要素の `margin` の行を読み、外側の余白に使っていないことを確かめる（layout.md の「Zero Margin Principle」）。
4. 各ストーリーが 1 つの概念だけを示し、説明に「いつ・なぜ使うか」を書いていることを読んで確かめる。
5. 部品名と styled 部品名の語が、component-naming.md と terminology.md の意味と一致することを確かめる。表にない語を使ったときは、component-naming.md の表に足す。
6. `UI/` の公開 API を移動・改名したときは、VRT の基準画像に影響する story の名前を、利用者への報告に列挙する。

## 報告

手順 2〜6 ごとに ○ か × を書き、× には理由を続ける。作業に当たらない手順は ○ とし、「対象外」と書く。読んで確かめた手順には、見た行番号を添える。
