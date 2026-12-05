#!/bin/bash
# Stop hook: unit テストが落ちる状態のまま、Claude に作業を終えさせない。
# 直せない失敗で終了できなくならないように、同じ作業ツリーの状態で止めるのは 1 回だけにする。
# stop_hook_active で通さない。ほかの Stop hook が止めた後も真になり、テストを直さないまま終えられる。

input=$(cat)
cwd=$(jq -r '.cwd // empty' <<<"$input")
session=$(jq -r '.session_id // "unknown"' <<<"$input")

root=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null)
[ -f "$root/vitest.config.mts" ] || root=$CLAUDE_PROJECT_DIR
cd "$root" || exit 1

notify() {
  jq -n --arg message "$1" '{systemMessage: $message}'
  exit 0
}

[ -x node_modules/.bin/vitest ] || notify "unit テストは未実行: $root に node_modules が無い"

state=$({
  git rev-parse HEAD
  git diff HEAD
  git ls-files --others --exclude-standard -z | xargs -0 shasum 2>/dev/null
} | shasum | cut -d' ' -f1)

cache=node_modules/.cache/claude-stop-test
mkdir -p "$cache"
[ "$(cat "$cache/passed" 2>/dev/null)" = "$state" ] && exit 0
[ "$(cat "$cache/blocked-$session" 2>/dev/null)" = "$state" ] && notify "unit テストは失敗したままである（npm test）"

if output=$(NO_COLOR=1 npm test 2>&1); then
  printf '%s' "$state" >"$cache/passed"
  exit 0
fi

printf '%s' "$state" >"$cache/blocked-$session"
jq -n --arg output "$(tail -n 60 <<<"$output")" '{
  decision: "block",
  reason: ("npm test が失敗している。変更に合わせて実装かテストを直してから終える。テストの削除・skip・期待値の緩和で通さない。直せないときは、理由を利用者に報告する。\n\n" + $output)
}'
