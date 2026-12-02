# change-components の checklist

`<ファイル>` は、この作業で追加・変更したコンポーネントのファイルを指す。「人が確認」と書いた項目は、grep で候補の行を出し、判定は人が読んで行う。この項目は SKILL.md の Done when に入れない。

## プログラムで判定する項目

- CMP-01: `oxlint-check` skill を実行し、oxlint の error が 0 件、oxfmt の違反が 0 件だった(層の依存、barrel import、default export、`page.tsx` の `css`・`styled` の import はここで検査される)。
- CMP-02: `./node_modules/.bin/tsrs --noEmit --skipLibCheck` の終了コードが 0 だった。
- CMP-03: `npm test` の終了コードが 0 だった(相対 import の範囲と、文書が指すパスの実在はここで検査される)。
- CMP-04: 変更したファイルに対する `./node_modules/.bin/stylelint`(.css・.ts・.tsx)と `./node_modules/.bin/markuplint`(.tsx)の終了コードが 0 だった。
- CMP-05: 追加した UI の公開入口で、`grep -c "@summary" <ファイル>` が 1 以上だった。
- CMP-06: 追加した公開入口と同じディレクトリに、同名の `.stories.tsx` がある(`test -f` の終了コードが 0)。
- CMP-07: 追加・改名したファイル名に対する `ls <置いたディレクトリ> | grep -E "Block|Wrapper|Text|Widget|Module" | grep -vE "CodeBlock|RichText"` が、今回のファイルを 0 件しか出さなかった。
- CMP-08: 配置型 B の内部実装で、`ls <親と同名のディレクトリ> | grep -c "^<親の名前>"` が 0 だった。
- CMP-09: 改名のとき、`grep -rn "<旧名>" src docs tests .claude .storybook` が 0 件だった。
- CMP-10: 改名・移動のとき、`grep -n "title:" <story のファイル>` の値が、新しい層とパスに一致した。
- CMP-11: `grep -lE "^['\"]use client['\"]" <ファイル>` に出た各ファイルで、`grep -cE "use[A-Z][A-Za-z]*\(|on[A-Z][A-Za-z]*=|window\.|document\.|navigator\." <そのファイル>` が 1 以上だった。0 のファイルは CMP-14 で理由を書く。
- CMP-12: `play` を持つ story のファイルで、`grep -c "play" <story のファイル>` が 1 以上なら `grep -c "'!manifest'" <story のファイル>` も 1 以上だった(storybook.md「manifest curation」のファイル単位の近似。ストーリーごとの判定は CMP-16)。

## 人が確認する項目(grep は候補を出すだけで、判定は人が読んで行う)

- CMP-13: 人が確認。`grep -nE "margin" <ファイル>` の各行を読み、ルート要素に当たる行が `margin: 0` のリセットか、`SectionInner` の中央寄せだけだった。ルート要素は、export する関数の `return` 直下の要素である。
- CMP-14: 人が確認。CMP-11 で 0 だった `'use client'` のファイルごとに、付けた理由がファイル冒頭のコメントにある(既存の例外は `UI/IconButton.tsx` と `UI/IconLink.tsx`)。
- CMP-15: 人が確認。`grep -nE "^export const [A-Za-z]+: Story" <story のファイル>` の各ストーリーに、JSDoc か `parameters.docs.description.story` の説明があり、「いつ・なぜ使うか」を書いている。
- CMP-16: 人が確認。各ストーリーが 1 つの概念だけを示す。複数の軸や全 props を同時に示すストーリーには `tags: ['!manifest']` がある。
- CMP-17: 人が確認。`UI/` に置いた部品が、data loading、URL 状態、ドメイン語、サイト設定を持たない。`grep -nE "@/lib/|@/constants|useSearchParams|usePathname" <ファイル>` の各行を読んで判定する。
- CMP-18: 人が確認。`Functional/` に置いた部品が、`null` か、`<script>`・`<link>`・`<meta>`・`<style>`・`<noscript>` だけを返す。
- CMP-19: 人が確認。部品名と styled 部品名の語が、component-naming.md の用語表の意味と一致する。表にない語を使ったときは、表に足した。
- CMP-20: 人が確認。`UI/` の公開 API を移動・改名したとき、VRT の基準画像に影響する story の名前を、利用者への報告に列挙した。
