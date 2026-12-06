---
name: update-docs
description: 文書を更新する。docs/ と .claude/rules/ と CLAUDE.md を、現在のコード・設定と互いの記述に合わせて直す。「docs を更新して」「ドキュメントを直して」「CLAUDE.md を直して」「規則を追加して」「文書のリンク切れを直して」「docPaths のテストが落ちたので直して」で使う。
---

## Read first

- `docs/conventions/documentation.md`
- `docs/README.md`
- `docs/architecture/domain-vocabulary.md`
- `.claude/rules/always.md`
- `build/shared/docPaths.test.ts`
- `build/shared/docConfigSync.test.ts`
- `.claude/skills/update-docs/checklist.md`

## Steps

1. 直す範囲を、依頼された箇所と、その変更で内容が合わなくなる要約・一覧・リンクに限る。範囲の外で気づいた食い違いは直さず、依頼者に伝える。
2. `CLAUDE.md` と `AGENTS.md` は編集しない。実体の `.github/copilot-instructions.md` を編集する。`next dev` が書き込む `<!-- BEGIN:nextjs-agent-rules -->` から `<!-- END:nextjs-agent-rules -->` まで、`<!-- BEGIN:nextjs-agent-upgrade -->` から `<!-- END:nextjs-agent-upgrade -->` までは変えない。
3. 書くパス・識別子・コマンドを確かめる。パスは `ls`、識別子は `rg --hidden --glob '!.git' --glob '!_article' '<語>' .`、コマンドは `package.json` の `scripts` で確かめる。確かめられない点は「未確認」と書く。
4. 規則の本文は `docs/` の、内容に合うディレクトリの文書に書く。`.claude/rules/` には本文を書かず、`paths` と文書へのリンクだけを置く。`paths` を持つ規則に `@` の取り込みを書かない（取り込み先は `paths` で絞れず、起動時に読み込まれる）。作業によらず必要な文書だけを、`paths` を持たない `.claude/rules/always.md` に `@` で取り込む。
5. `docs/` に文書を足したら、その文書を読む作業の `.claude/rules/` のファイルにリンクを足す。
6. 規則を足したら、強制手段（型・lint・テスト）を同じ変更で足す。強制手段が無い規則は、文書の本文に「文書のみ」と明記する。
7. 文書・見出しを改名・移動・削除したら、手順 3 の `rg` で旧パスと旧 `#見出し名` を探し、リンクを直す。
8. 用語や表記を変えたら、手順 3 の `rg` で旧表記を探し、変える範囲の出現箇所を全部直す。
9. `git diff` で消えた行を読む。例外・前提・適用範囲・未確認事項が消えていたら戻す。
10. `.github/copilot-instructions.md`、`.claude/rules/always.md`、その取り込み先のどれかを変えたら、`wc -l` でその全ファイルの合計行数を数える。
11. `./node_modules/.bin/vitest --run --project unit build/shared/docPaths.test.ts build/shared/docConfigSync.test.ts` を実行する。`docPaths.test.ts` は、文書が指すパスの実在を検査する。`docConfigSync.test.ts` は、文書の `npm run <名前>` が `package.json` の `scripts` にあること、Markdown のリンクの `#見出し` がリンク先の見出しにあること、`always.md` 以外の規則だけが `paths` を持つこと、`paths` を持つ規則が `@` で取り込まないこと、規則の本文が見出し・`このファイルには規則を書かない。` で終わる案内の 1 段落・`docs/` へのリンクの箇条書きだけであること、`docs/` の文書が `paths` を持たないこと、コミットされた `docs/` の文書（`docs/README.md` を除く）がどれかの規則からリンクされること、毎回読み込む分が合わせて 200 行以内であることを検査する。落ちたら、出力の `文書: パス` の形の行ごとに直す。
12. `npm test` を実行する。

## Checklist block

`.claude/skills/update-docs/checklist.md` の全 ID を、完了報告に次の形で並べる。1 行に 1 ID を書き、省略しない。× の行には理由を 1 文で添える。

```
DOC-01: ○
DOC-02: × <理由>
```

## Done when

- `./node_modules/.bin/vitest --run --project unit build/shared/docPaths.test.ts build/shared/docConfigSync.test.ts` の終了コードが 0 である。
- `npm test` の終了コードが 0 である。
- `git diff -- .github/copilot-instructions.md` に、`<!-- BEGIN:nextjs-agent-rules -->` から `<!-- END:nextjs-agent-rules -->` までの行の追加・削除が 0 件である。
- `git status --porcelain -- CLAUDE.md AGENTS.md` の出力が 0 行である。
- 手順 10 に当たる場合、`wc -l` の合計が 200 以下である。
- 手順 7・8 に当たる場合、旧パス・旧見出し・旧表記の `rg` が 0 件である。
- checklist の全 ID に ○ か × が付いている。
