import type { TagCategoryMap, TagCategoryName } from '@/types/source';

/**
 * タグ配列から最初にマッチするカテゴリを取得する
 * @param tags - タグの配列
 * @param categoryMap - タグ→カテゴリのマッピング
 * @returns 最初にマッチしたカテゴリ名。マッチなしの場合はundefined
 */
export function getPrimaryCategory(
  tags: string[] | undefined,
  categoryMap: TagCategoryMap,
): TagCategoryName | undefined {
  return tags?.map((tag) => categoryMap[tag]).find((category) => category !== undefined);
}
