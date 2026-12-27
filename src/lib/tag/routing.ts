import { TAG_VIEW_LIMIT } from '@/constants';
import { getTagsWithCount } from '@/lib/source/tag';
import { tagFromUrlPath } from '@/lib/tag/url';
import type { TagCounts } from '@/types/source';

/**
 * その件数のタグが、タグ別ページを持つか（閲覧可能なタグか）を返す。
 * タグへリンクする側は、この判定を写さずに呼ぶ。条件が食い違うと、ページの無いタグへリンクして 404 になるため
 */
export const isRoutableTagCount = (count: number): boolean => count >= TAG_VIEW_LIMIT;

// getRoutableTagByRouteSlug がフィードルートから多数回呼ばれ、
// その都度全タグを再フィルタしていたためメモ化する。返却配列は呼び出し元間で共有参照になるため
// 読み取り専用で扱うこと (現状の消費は .map / .find / .flatMap のみ)。
let routableTagsCache: TagCounts[] | undefined;
export function getRoutableTags(): TagCounts[] {
  routableTagsCache ??= getTagsWithCount().filter((tag) => isRoutableTagCount(tag.count));
  return routableTagsCache;
}

export function getRoutableTagStaticParams(): { slug: string }[] {
  return getRoutableTags().map((tag) => ({
    slug: tag.name,
  }));
}

export function getRoutableTagByRouteSlug(routeSlug: string): TagCounts | null {
  const name = tagFromUrlPath(routeSlug);

  return getRoutableTags().find((tag) => tag.name === name) ?? null;
}
