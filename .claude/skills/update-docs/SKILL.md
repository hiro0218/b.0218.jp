---
name: update-docs
description: 文書を更新する。docs/ と .claude/rules/ と CLAUDE.md を、現在のコード・設定と互いの記述に合わせて直す。「docs を更新して」「ドキュメントを直して」「CLAUDE.md を直して」「規則を追加して」「文書のリンク切れを直して」「docPaths のテストが落ちたので直して」で使う。
---

## Read first

- `docs/conventions/documentation.md`

## Steps

1. 規則を足したら、強制手段（型・lint・テスト）を同じ変更で足す。強制手段が無い規則は、文書の本文に「文書のみ」と明記する。
2. 用語や表記を変えたら、`rg --hidden --glob '!.git' --glob '!_article' '<旧表記>' .` で旧表記を探し、変える範囲の出現箇所を全部直す。
3. `git diff` で消えた行を読む。例外・前提・適用範囲・未確認事項が消えていたら戻す。

## 報告

手順 1〜3 ごとに `○` か `× <理由>` を 1 行で書く。当てはまらない手順は ○ とする。
