import { findAndReplace, type ReplaceFunction } from 'mdast-util-find-and-replace';

type Nodes = Parameters<typeof findAndReplace>[0];

// g フラグ付きだが、mdast-util-find-and-replace は使用直前に lastIndex を 0 にリセットするため
// module scope での共有は安全（node_modules/mdast-util-find-and-replace/lib/index.js の handler 実装で確認済み）。
const BREAK_PATTERN = /\r?\n|\r/g;

const replace: ReplaceFunction = () => ({ type: 'break' });

/**
 * 改行を break に置き換える remark のプラグイン。
 * @type {import('unified').Plugin<[Options?]|void[], Root>}
 */
export default function newlineToBreak() {
  return (tree: Nodes) => {
    findAndReplace(tree, [BREAK_PATTERN, replace]);
  };
}
