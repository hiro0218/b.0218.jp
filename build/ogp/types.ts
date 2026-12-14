export type Post = { title: string; slug: string; tags: string[] };

/** outputPath は配信する場所、cachePath は次のビルドのために置く場所 */
export type RenderJob = Post & { cachePath: string; outputPath: string };

/** screenshot-worker が親へ送る。crashed は記事に結びつかない worker 全体の失敗 */
export type WorkerMessage =
  | { kind: 'completed' }
  | { kind: 'failed'; slug: string; error: string }
  | { kind: 'crashed'; error: string };
