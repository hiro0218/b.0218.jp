// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { listFiles, readRepoFile, ROOT } from './repoFiles';

// submodule は、clone 直後には空なので検査しない。.gitignore の対象(dist・styled-system・VRT の基準画像など)も、clone 直後には無いので検査しない
const GENERATED = /^_article/;
const isIgnored = (file: string) => spawnSync('git', ['check-ignore', '-q', file], { cwd: ROOT }).status === 0;
const REPO_PATH = /`((?:src|build|docs|scripts|tests|\.github|\.claude)\/[^`\s]*)`/g;
const MD_LINK = /\]\(([^)\s]+)\)/g;

/** 実在しないリポジトリ内のパスを `文書: パス` の形で返す */
function findMissingPaths(): string[] {
  const missing: string[] = [];
  // 未追跡の .claude/skills は検査しない。手元に追加した外部のスキルで、書かれたパスがこのリポジトリを指すとは限らないため
  const docs = [
    ...listFiles(['*.md', ':!.claude/skills']),
    ...listFiles(['.claude/skills/*.md'], { untracked: false }),
  ];

  for (const doc of docs.filter((file) => !GENERATED.test(file))) {
    const text = readRepoFile(doc);
    const candidates: string[] = [];

    // CLAUDE.md と AGENTS.md は実体へのシンボリックリンクなので、実体の中のリンクはリポジトリの根から読まれる
    const baseDir = doc === '.github/copilot-instructions.md' ? '' : path.dirname(doc);

    for (const [, link] of text.matchAll(MD_LINK)) {
      if (/^(https?:|mailto:|#)/.test(link)) continue;
      candidates.push(path.relative(ROOT, path.resolve(ROOT, baseDir, link.split('#')[0])));
    }
    for (const match of text.matchAll(REPO_PATH)) {
      // 消えたファイルの履歴を引く `git log -- <パス>` の例は、実在しなくてよい
      if (text.slice(0, match.index).endsWith('git log -- ')) continue;
      candidates.push(match[1].replace(/:\d+(-\d+)?$/, ''));
    }

    for (const candidate of candidates) {
      if (!candidate || GENERATED.test(candidate) || /[<>]|\.\.\./.test(candidate)) continue;
      // ワイルドカードを含むときは、ワイルドカードを含まない先頭のディレクトリが実在すれば足りる
      const literal = candidate
        .split('/')
        .filter((_, i, segments) => !segments.slice(0, i + 1).some((segment) => /[*{]/.test(segment)))
        .join('/');
      if (!existsSync(path.join(ROOT, literal)) && !isIgnored(literal)) missing.push(`${doc}: ${candidate}`);
    }
  }

  return [...new Set(missing)];
}

test('文書が指すリポジトリ内のパスは、すべて実在する(移動・削除したら文書も直す)', () => {
  expect(findMissingPaths()).toEqual([]);
});
