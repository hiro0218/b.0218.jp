import { createEagerSource } from '@/lib/distLoader/eagerSource';
import { isObject } from '@/lib/utils/isObject';
import type { TagCategoryMap, TagCategoryName, TagSimilarityScores } from '@/types/source';
import tagCategoriesData from '~/dist/tag-categories.json';
import tagsSimilarityData from '~/dist/tags-similarity.json';

const TAG_CATEGORY_NAMES = ['development', 'technology', 'other'] as const satisfies readonly TagCategoryName[];

function isTagCategoryMap(value: unknown): value is TagCategoryMap {
  return (
    isObject(value) && Object.values(value).every((category) => TAG_CATEGORY_NAMES.some((name) => name === category))
  );
}

function isTagSimilarityScores(value: unknown): value is TagSimilarityScores {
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

/** タグ間の類似度スコアを取得する。 */
export const getSimilarTag = createEagerSource(tagsSimilarityData, isTagSimilarityScores, 'tags-similarity');

/** タグ名 → カテゴリ名のマッピングを取得する。 */
export const getTagCategoriesJson = createEagerSource(tagCategoriesData, isTagCategoryMap, 'tag-categories');
