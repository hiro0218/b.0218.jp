#!/bin/bash
# コミットを作業ツリーの外へ取り出し、PR Validation の lint と test のジョブと同じコマンドを実行する。
# 作業ツリーでの検査は、未追跡のファイルと .gitignore のファイル(dist・styled-system)があるので、それに頼ったコミットでも通る。CI の checkout には、どちらも無い。
# 実行するコマンドは、取り出したコミットの pr-validation.yml から読む。一覧をここに写すと、CI に足した検査がここから抜ける。
# 使い方: bash scripts/verify-commit.sh [コミット(既定は HEAD)]

set -u

WORKFLOW=.github/workflows/pr-validation.yml

commit=$(git rev-parse --verify --quiet "${1:-HEAD}^{commit}") || {
  echo "verify-commit: コミットが見つからない: ${1:-HEAD}" >&2
  exit 1
}
top=$(git rev-parse --show-toplevel)
if [ ! -d "$top/node_modules" ]; then
  echo "verify-commit: $top に node_modules が無い。npm ci を実行する" >&2
  exit 1
fi
if ! git -C "$top" diff --quiet "$commit" -- package-lock.json; then
  echo "verify-commit: 注意: 作業ツリーの package-lock.json が ${commit:0:8} と違う。手元の node_modules で検査する" >&2
fi

# 検査用の worktree は使い回す。node_modules の複製に約 45 秒かかるので、複製は初回と依存を入れ替えた後だけにする。
# node_modules をシンボリックリンクにしない。実体のパスがリポジトリの外になり、lint:deps の -X "^node_modules" に一致しなくなる
tmp=${TMPDIR:-/tmp}
tree=${tmp%/}/verify-commit-$(basename "$top")
git -C "$top" worktree prune
if [ -e "$tree/.git" ]; then
  # 前回の生成物(dist・styled-system)を残さない。残すと、生成の手順が壊れたコミットでも通る。
  # checkout の後に消さない。前回の検査が作ったファイルを今回のコミットが追跡していると、checkout が止まる
  git -C "$tree" clean -fdxq -e node_modules
  git -C "$tree" checkout --quiet --force --detach "$commit" || exit 1
else
  git -C "$top" worktree add --quiet --detach "$tree" "$commit" || exit 1
fi

installed=$(shasum <"$top/node_modules/.package-lock.json")
if [ "$(cat "$tree/node_modules/.verify-commit" 2>/dev/null)" != "$installed" ]; then
  echo "verify-commit: node_modules を複製する(初回と依存を入れ替えた後だけ)" >&2
  git -C "$tree" clean -fdxq
  cp -cR "$top/node_modules" "$tree/node_modules" || exit 1
  printf '%s' "$installed" >"$tree/node_modules/.verify-commit"
fi

# lint と test のジョブの run を、出てきた順に 1 回ずつ。npm ci は、node_modules を手元から複製するので実行しない。
# playwright install も実行しない。ブラウザは手元の npm install（prepare）が入れたものを使う
commands=$(awk '
  /^  [A-Za-z_-]+:$/ { job = $1 }
  (job == "lint:" || job == "test:") && /^ +(- )?run: / {
    sub(/^ +(- )?run: /, "")
    if (!seen[$0]++) print
  }
' "$tree/$WORKFLOW" | grep -v -e '^npm ci' -e '^npx playwright install')

if [ -z "$commands" ]; then
  echo "verify-commit: $WORKFLOW の lint と test のジョブから run を読めない。何も検査していない" >&2
  exit 1
fi

failed=()
while IFS= read -r command; do
  case $command in
    '|'* | '>'*)
      echo "verify-commit: $WORKFLOW の複数行の run は読めない。1 行の run に分ける" >&2
      exit 1
      ;;
  esac
  # npx は「could not determine executable to run」で失敗することがあるので、直接実行する
  command=${command/#npx /./node_modules/.bin/}
  printf 'verify-commit: %s\n' "$command" >&2
  if ! output=$(cd "$tree" && CI=true NO_COLOR=1 bash -c "$command" 2>&1); then
    printf '%s\n\n' "$output" >&2
    failed+=("$command")
  fi
done <<<"$commands"

if [ ${#failed[@]} -gt 0 ]; then
  echo "verify-commit: ${commit:0:8} は CI の checkout で次の検査に落ちる:" >&2
  printf '  %s\n' "${failed[@]}" >&2
  echo "作業ツリーでは通るなら、未追跡か .gitignore のファイルに頼っている。足りないファイルをコミットする" >&2
  exit 1
fi
echo "verify-commit: ${commit:0:8} は PR Validation の lint と test に通る" >&2
