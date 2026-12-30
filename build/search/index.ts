import { readDist, writeDist } from '~/build/shared/dist';
import * as Log from '~/build/shared/logger';
import { getTokenizer } from '../shared/morphology';
import { generateSearchIndex } from './invertedIndex';

void (async () => {
  Log.info('転置インデックス生成を開始します...');

  const posts = await readDist('posts-list');
  Log.info(`${posts.length}件の記事を読み込みました`);

  const tokenizer = await getTokenizer();
  Log.info('形態素解析器を初期化しました');

  Log.info('検索インデックスを生成中...');
  const { invertedIndex, searchData } = generateSearchIndex(posts, tokenizer);

  await writeDist('search', { searchIndex: invertedIndex, searchData });
  Log.info(`転置インデックスを生成しました（${Object.keys(invertedIndex).length}件のトークン）`);
  Log.info(`検索用軽量データを生成しました（${searchData.length}件）`);

  Log.info('転置インデックス生成が完了しました');
})().catch((error: unknown) => {
  Log.error('転置インデックス生成処理に失敗しました:', error);
  process.exit(1);
});
