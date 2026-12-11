import type { TagCategoryMap, TagCategoryName } from '@/types/source';

/** tags の並び順で、最初に categoryMap に載っているタグのカテゴリを返す。無ければ undefined */
export function getPrimaryCategory(
  tags: string[] | undefined,
  categoryMap: TagCategoryMap,
): TagCategoryName | undefined {
  return tags?.map((tag) => categoryMap[tag]).find((category) => category !== undefined);
}
