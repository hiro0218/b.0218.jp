import { readDist, readDistPosts, writeDist } from '~/build/shared/dist';
import * as Log from '~/build/shared/logger';

import { getRelatedPosts } from './post';
import { getRelatedTags } from './tag';

const startTime = Date.now();

void (async () => {
  Log.info('類似度計算を開始...');

  const posts = readDistPosts();
  const tags = await readDist('tags');
  Log.info(`記事: ${posts.length}件, タグ: ${Object.keys(tags).length}件`);

  const relatedTags = getRelatedTags(posts, tags);
  await writeDist('tags-similarity', relatedTags);
  await writeDist('posts-similarity', await getRelatedPosts(posts, relatedTags));

  Log.info(`類似度計算完了 (${Math.round((Date.now() - startTime) / 1000)}秒)`);
})().catch((error: unknown) => {
  Log.error('類似度計算処理に失敗しました', error);
  process.exit(1);
});
