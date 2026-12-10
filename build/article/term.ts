import { tagKey } from '@/lib/tag/key';
import type { Post } from '@/types/source';
import { writeDist } from '~/build/shared/dist';

export async function buildTerm(posts: Post[]): Promise<void> {
  // タグの正規化キーごとに、代表表記とslugを管理する。
  // posts は buildPost() で正規化済み（同一 tagKey のタグは全記事で同一表記に統一済み。
  // post.ts の buildTagNormalizationMap + normalizeTags 参照）である前提であり、
  // この前提により表記ゆれの多数決は不要で、初出表記＝正規化済み表記になる。
  // 未正規化の posts を渡す新しい呼び出し元を作る場合は正規化を先に通すこと
  // （現在の呼び出し元は build/article/index.ts の 1 箇所のみ）。
  const tagGroups = new Map<string, { tag: string; slugs: Set<string> }>();

  for (const { slug, tags } of posts) {
    if (!slug) continue;

    for (const tag of tags) {
      const key = tagKey(tag);
      const group = tagGroups.get(key) ?? { tag, slugs: new Set<string>() };
      group.slugs.add(slug);
      tagGroups.set(key, group);
    }
  }

  const tagsMap = Object.fromEntries([...tagGroups.values()].map(({ tag, slugs }) => [tag, [...slugs]]));
  await writeDist('tags', tagsMap);

  // 件数の多い順
  const tagsWithCount = Object.entries(tagsMap)
    .map(([name, slugs]) => ({ name, count: slugs.length }))
    .sort((a, b) => b.count - a.count);
  await writeDist('tags-with-count', tagsWithCount);
}
