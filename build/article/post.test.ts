import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Post } from '@/types/source';
import type { LinkPreviewCache } from './linkPreviewCache';
import { SAMPLE_POSTS_EXCLUSION_ENV } from './visibility';

const convert = vi.hoisted(() => vi.fn(async (markdown: string) => `<p>${markdown}</p>`));

vi.mock('~/build/shared/logger');

let root: string;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime('2026-01-01T00:00:00Z');
  root = mkdtempSync(join(tmpdir(), 'post-'));
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  mkdirSync(join(root, '_article', '_posts'), { recursive: true });
  // 前のテストの root を BUILD_PATHS に固定したモジュールを使い回さない
  vi.resetModules();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

function writePost(slug: string, body: string, date = '2020-01-01') {
  writeFileSync(join(root, '_article', '_posts', `${slug}.md`), `---\ntitle: ${slug}\ndate: ${date}\n---\n${body}\n`);
}

vi.mock('./markdownToHtmlString', async () => {
  // 冒頭で静的に import しない。cwd を差し替える前に BUILD_PATHS が決まり、テストが実際のリポジトリを読み書きする
  const { setCacheEntry } = await import('./linkPreviewCache');

  return {
    // 何も足さない fake にしない。実行中にリンクプレビューが増える場合にだけ、保存したキーが次回のキーと食い違う
    createMarkdownToPostHtmlString:
      (options: { sharedCache: LinkPreviewCache }) => async (markdown: string, usedLinks?: Set<string>) => {
        for (const [url] of markdown.matchAll(/https:\/\/\S+/g)) {
          usedLinks?.add(url);
          if (!options.sharedCache.has(url)) {
            setCacheEntry(options.sharedCache, url, url.includes('dead') ? null : { title: 'Example' });
          }
        }
        return convert(markdown);
      },
    createMarkdownToNoteHtmlString: () => async (markdown: string) => markdown,
  };
});

test('実行中にリンクプレビューが増えた場合、次の実行は全記事をキャッシュから返す', async () => {
  writePost('a', '本文 https://a.example/');
  writePost('b', '本文 https://b.example/');
  const { buildPost } = await import('./post');

  const first = await buildPost();
  expect(convert).toHaveBeenCalledTimes(2);

  convert.mockClear();
  const second = await buildPost();

  expect(convert).not.toHaveBeenCalled();
  expect(second).toEqual(first);
});

/** 記事 a と b を持つ一時リポジトリで 1 回ビルドし、between を挟んで 2 回目に変換した本文を返す */
async function reconvertedAfter(links: { a: string; b: string }, between: () => void): Promise<string[]> {
  for (const [slug, link] of Object.entries(links)) {
    writePost(slug, `本文 ${link}`);
  }
  const { buildPost } = await import('./post');
  await buildPost();

  between();
  convert.mockClear();
  await buildPost();

  return convert.mock.calls.map(([markdown]) => markdown.trim());
}

test('取得に失敗したリンクプレビューの期限が切れた場合、そのリンクを含む記事だけを変換し直す', async () => {
  const reconverted = await reconvertedAfter({ a: 'https://dead.example/', b: 'https://alive.example/' }, () => {
    vi.advanceTimersByTime(25 * 60 * 60 * 1000);
  });

  expect(reconverted).toEqual(['本文 https://dead.example/']);
});

test('リンクプレビューの内容が変わった場合、そのリンクを含む記事だけを変換し直す', async () => {
  const reconverted = await reconvertedAfter({ a: 'https://a.example/', b: 'https://b.example/' }, () => {
    const file = join(root, 'node_modules', '.cache', 'link-preview.json');
    const cache = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, { title: string }>;
    cache['https://b.example/'].title = 'Renamed';
    writeFileSync(file, JSON.stringify(cache));
  });

  expect(reconverted).toEqual(['本文 https://b.example/']);
});

test('公開日が未来の記事は、記事ページの元になる JSON を書くが、一覧と類似度の入力には載せない', async () => {
  writePost('past', '本文');
  writePost('future', '本文', '2999-01-01');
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
});

test('サンプル記事の除外を指定した場合、サンプル記事を返さず、前のビルドの JSON も消す', async () => {
  writePost('example', '本文');
  writePost('other', '本文');
  const { buildPost } = await import('./post');
  const sampleJson = join(root, 'dist', 'posts', 'example.json');

  vi.stubEnv(SAMPLE_POSTS_EXCLUSION_ENV, undefined);
  const included = await buildPost();

  expect(included.map((post) => post.slug).toSorted()).toEqual(['example', 'other']);
  expect(existsSync(sampleJson)).toBe(true);

  vi.stubEnv(SAMPLE_POSTS_EXCLUSION_ENV, 'true');
  const excluded = await buildPost();

  expect(excluded.map((post) => post.slug)).toEqual(['other']);
  expect(existsSync(sampleJson)).toBe(false);
});
