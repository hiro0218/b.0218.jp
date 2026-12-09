import { createEagerSource } from '@/lib/distLoader/eagerSource';
import { isObject } from '@/lib/utils/isObject';
import type { PostPopularityScores, PostSimilarityIndex } from '@/types/source';
import postsPopularData from '~/dist/posts-popular.json';
import postsSimilarityData from '~/dist/posts-similarity.json';

function isPostPopularityScores(value: unknown): value is PostPopularityScores {
  return (
    isObject(value) &&
    Object.values(value).every(
      (detail) =>
        isObject(detail) &&
        typeof detail.total === 'number' &&
        typeof detail.ga === 'number' &&
        typeof detail.hatena === 'number',
    )
  );
}

function isPostSimilarityIndex(value: unknown): value is PostSimilarityIndex {
  return (
    isObject(value) &&
    Object.values(value).every(
      (scores) => isObject(scores) && Object.values(scores).every((score) => typeof score === 'number'),
    )
  );
}

// 派生データは Source 対象外 (追加ドメイン規則を持たない) だが、壊れた dist を
// 検出する fail-fast の仕組み (読み込み + キャッシュ + shape 検証 + throw) は
// Source と同じ内部機構 (createEagerSource) を共有する。

/** 記事スラッグごとの人気度スコアを取得する。 */
export const getPostsPopular = createEagerSource(postsPopularData, isPostPopularityScores, 'posts-popular');

/** 記事スラッグごとの類似記事インデックスを取得する。 */
export const getSimilarPosts = createEagerSource(postsSimilarityData, isPostSimilarityIndex, 'posts-similarity');
