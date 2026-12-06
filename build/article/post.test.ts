// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Post } from '@/types/source';

const convert = vi.hoisted(() => vi.fn(async (markdown: string) => `<p>${markdown}</p>`));

vi.mock('~/build/shared/logger');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime('2026-01-01T00:00:00Z');
});

afterEach(() => {
  vi.useRealTimers();
});
vi.mock('./markdownToHtmlString', () => ({
  // 何も足さない fake にしない。実行中にリンクプレビューが増える場合にだけ、保存した版が次回の版と食い違う
  createMarkdownToPostHtmlString: (options: { sharedCache: Record<string, unknown> }) => async (markdown: string) => {
    options.sharedCache['https://example.com/'] = {
      title: 'Example',
      description: null,
      image: null,
      card: null,
      fetchedAt: Date.now(),
    };
    return convert(markdown);
  },
  createMarkdownToNoteHtmlString: () => async (markdown: string) => markdown,
}));

test('実行中にリンクプレビューが増えた場合、次の実行は全記事をキャッシュから返す', async () => {
  const root = mkdtempSync(join(tmpdir(), 'post-conversion-cache-'));
  const cwd = vi.spyOn(process, 'cwd').mockReturnValue(root);

  try {
    mkdirSync(join(root, '_article', '_posts'), { recursive: true });
    for (const slug of ['a', 'b']) {
      writeFileSync(
        join(root, '_article', '_posts', `${slug}.md`),
        `---\ntitle: ${slug}\ndate: 2020-01-01\n---\n本文 ${slug}\n`,
      );
    }
    const { buildPost } = await import('./post');

    const first = await buildPost();
    expect(convert).toHaveBeenCalledTimes(2);

    convert.mockClear();
    const second = await buildPost();

    expect(convert).not.toHaveBeenCalled();
    expect(second).toEqual(first);
  } finally {
    cwd.mockRestore();
    rmSync(root, { recursive: true, force: true });
  }
});

test('公開日が未来の記事は、記事ページの元になる JSON を書くが、一覧と類似度の入力には載せない', async () => {
  const root = mkdtempSync(join(tmpdir(), 'post-unlisted-'));
  const cwd = vi.spyOn(process, 'cwd').mockReturnValue(root);

  try {
    mkdirSync(join(root, '_article', '_posts'), { recursive: true });
    writeFileSync(join(root, '_article', '_posts', 'past.md'), '---\ntitle: past\ndate: 2020-01-01\n---\n本文\n');
    writeFileSync(join(root, '_article', '_posts', 'future.md'), '---\ntitle: future\ndate: 2999-01-01\n---\n本文\n');
    // 前のテストの root を BUILD_PATHS に固定したモジュールを使い回さない
    vi.resetModules();
    // 実行環境の値に任せない。vitest.config.mts の Storybook プラグインが .env を process.env に読み込み、
    // IS_DEVELOPMENT=true だと未来の記事も一覧に載る
    vi.stubEnv('IS_DEVELOPMENT', 'false');
    const { buildPost } = await import('./post');
    const { readDistPosts } = await import('~/build/shared/dist');

    const listed = await buildPost();
    const readPost = (slug: string) =>
      JSON.parse(readFileSync(join(root, 'dist', 'posts', `${slug}.json`), 'utf-8')) as Post;

    expect(listed.map((post) => post.slug)).toEqual(['past']);
    expect(readPost('future').unlisted).toBe(true);
    expect(readPost('past').unlisted).toBeUndefined();
    expect(readDistPosts().map((post) => post.slug)).toEqual(['past']);
  } finally {
    vi.unstubAllEnvs();
    cwd.mockRestore();
    rmSync(root, { recursive: true, force: true });
  }
});
