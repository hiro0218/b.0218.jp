import { readDist, writeDist } from '~/build/shared/dist';
import * as Log from '~/build/shared/logger';

import { classifyTags } from './classifyTags';
import { buildJaccardAdjacency } from './jaccard';
import { labelPropagation } from './labelPropagation';

const startTime = Date.now();

void (async () => {
  Log.info('タグカテゴリ分類を開始...');

  const tagIndex = await readDist('tags');
  const tagNames = Object.keys(tagIndex);
  Log.info(`タグ: ${tagNames.length}件`);

  const adjMap = buildJaccardAdjacency(tagIndex);
  const clusters = labelPropagation(tagNames, adjMap);
  Log.info(`クラスタ: ${clusters.length}件`);

  const tagCategories = classifyTags(clusters, adjMap);
  const summary = Object.entries(Object.groupBy(Object.values(tagCategories), (category) => category))
    .map(([category, tags]) => `${category}=${tags.length}`)
    .join(', ');
  Log.info(`分類結果: ${summary}`);

  await writeDist('tag-categories', tagCategories);
  Log.info(`タグカテゴリ分類完了 (${Math.round((Date.now() - startTime) / 1000)}秒)`);
})().catch((error: unknown) => {
  Log.error('タグカテゴリ分類に失敗しました', error);
  process.exit(1);
});
