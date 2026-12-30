import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/build/shared/logger');

/** 全記事を撮り終えたビルドの後、public を消して次のビルドの撮影対象を求める */
async function pendingSlugsOnRebuild(nextTitles: { a: string; b: string }, { keepOutput = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ogp-cache-'));
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  const writePostsList = ({ a, b }: { a: string; b: string }) =>
    writeFileSync(
      join(root, 'dist', 'posts-list.json'),
      JSON.stringify([
        { slug: 'a', title: a, tags: [] },
        { slug: 'b', title: b, tags: [] },
      ]),
    );

  try {
    mkdirSync(join(root, 'dist'), { recursive: true });
    writePostsList({ a: 'A', b: 'B' });
    vi.resetModules();
    const { prepareScreenshots } = await import('./screenshot-generator');
    for (const job of await prepareScreenshots()) {
      writeFileSync(job.cachePath, job.title);
    }

    if (!keepOutput) {
      rmSync(join(root, 'public'), { recursive: true, force: true });
    }
    writePostsList(nextTitles);
    const pending = await prepareScreenshots();

    return {
      cached: readdirSync(join(root, 'node_modules', '.cache', 'ogp')).length,
      pending: pending.map((job) => job.slug),
      restored: ['a', 'b'].filter((slug) => existsSync(join(root, 'public', 'images', 'ogp', `${slug}.jpg`))),
    };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('prepareScreenshots', () => {
  it('キャッシュに画像がある場合、出力へ戻して撮る対象に含めない', async () => {
    const result = await pendingSlugsOnRebuild({ a: 'A', b: 'B' });

    expect(result).toEqual({ cached: 2, pending: [], restored: ['a', 'b'] });
  });

  it('タイトルが変わった場合、その記事は撮る対象にする', async () => {
    const result = await pendingSlugsOnRebuild({ a: 'A2', b: 'B' });

    expect(result).toEqual({ cached: 1, pending: ['a'], restored: ['b'] });
  });

  it('出力に古い画像が残っていても、タイトルが変わった記事は撮る対象にする', async () => {
    const result = await pendingSlugsOnRebuild({ a: 'A2', b: 'B' }, { keepOutput: true });

    expect(result.pending).toEqual(['a']);
  });
});

describe('generateScreenshots', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('ブラウザを起動できない場合、reject する', async () => {
    // fork を差し替えない。worker の終了コードまで含めて確かめるため
    vi.stubEnv('NODE_OPTIONS', '--require esbuild-register');
    vi.stubEnv('PLAYWRIGHT_BROWSERS_PATH', join(tmpdir(), 'no-browsers'));
    const { generateScreenshots } = await import('./screenshot-generator');

    const generation = generateScreenshots([{ slug: 'a', title: 'A', tags: [], cachePath: '', outputPath: '' }]);

    await expect(generation).rejects.toThrow('Worker failures');
  });
});
