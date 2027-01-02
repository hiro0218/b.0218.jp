import { describe, expect, it } from 'vitest';
import { listFiles, readRepoFile } from '../shared/repoFiles';
import type { RawPost } from './raw';
import { isListed, SAMPLE_POSTS_EXCLUSION_ENV } from './visibility';

const baseRaw: RawPost = {
  slug: 'x',
  markdown: '',
  title: 'x',
  date: '2025-01-01T00:00:00.000Z',
  tags: [],
};

describe('isListed', () => {
  it('現在より未来の投稿は一覧に載せない', () => {
    const future = { ...baseRaw, date: '2026-01-01T00:00:00.000Z' };
    const ctx = { now: new Date('2025-06-01'), isContentPreview: false };
    expect(isListed(future, ctx)).toBe(false);
  });

  it('preview モードでは未来の投稿も一覧に載せる', () => {
    const future = { ...baseRaw, date: '2026-01-01T00:00:00.000Z' };
    const ctx = { now: new Date('2025-06-01'), isContentPreview: true };
    expect(isListed(future, ctx)).toBe(true);
  });

  it('現在と同時刻の投稿は一覧に載せる', () => {
    const ctx = { now: new Date('2025-01-01T00:00:00.000Z'), isContentPreview: false };
    expect(isListed(baseRaw, ctx)).toBe(true);
  });
});

// 指定が欠けても、ビルドは成功してサンプル記事が本番に出る
it('サンプル記事の除外は、本番のデプロイの workflow だけが指定する', () => {
  const assignment = new RegExp(`^\\s*${SAMPLE_POSTS_EXCLUSION_ENV}: 'true'$`, 'm');
  const found = listFiles(['.github/workflows']).filter((file) => assignment.test(readRepoFile(file)));

  expect(found).toEqual(['.github/workflows/deploy.yml']);
});
