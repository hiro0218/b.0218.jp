#!/bin/bash

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Prebuild Process Started${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

echo -e "${GREEN}[1/5] Updating git submodules...${NC}"
git submodule update --remote
echo ""

echo -e "${GREEN}[2/5] Building articles...${NC}"
npm run build:article
echo ""

# 4つのステップは dist/posts/*.json / posts-list.json / tags.json を読み込むのみで相互依存なし
echo -e "${GREEN}[3/5] Running similarity, search, popular, and category in parallel...${NC}"

AFTER_ARTICLE=(similarity search popular category)
PIDS=()
for step in "${AFTER_ARTICLE[@]}"; do
  npm run "build:${step}" &
  PIDS+=($!)
done

# `wait $PID; EXIT=$?` と書かない。set -e の下では、失敗した wait の行でスクリプトが終わり、残りの段を待たず、失敗の一覧も出せないため
FAILED=()
for i in "${!AFTER_ARTICLE[@]}"; do
  wait "${PIDS[$i]}" || FAILED+=("build:${AFTER_ARTICLE[$i]} (exit code: $?)")
done

if [ ${#FAILED[@]} -ne 0 ]; then
  echo "✗ One or more parallel steps failed:"
  for failure in "${FAILED[@]}"; do
    echo "  - ${failure}"
  done
  exit 1
fi

echo ""

# 並列の段に入れない。型検査は dist の JSON を import するので、書き込みの途中を読むと失敗するため
echo -e "${GREEN}[4/5] Type checking...${NC}"
npm run build:typecheck
echo ""

if [ "${SKIP_OGP}" = "true" ]; then
  echo -e "${GREEN}[5/5] Skipping OGP image generation (SKIP_OGP=true)${NC}"
else
  echo -e "${GREEN}[5/5] Generating OGP images...${NC}"
  npm run build:ogp
fi
echo ""

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Prebuild Process Completed! 🎉${NC}"
echo -e "${BLUE}========================================${NC}"
