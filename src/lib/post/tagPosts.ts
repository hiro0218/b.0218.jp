import { getDateAndUpdatedToSimpleFormat } from '@/lib/post/date';
import { getPostsListJson } from '@/lib/source/post';
import { getTagsJson } from '@/lib/source/tag';
import type { ArticleSummary } from '@/types/source';

// noindex 投稿 (サンプル記事等) はタグアーカイブの一覧からも除く。
const allPosts = getPostsListJson().filter((post) => !post.noindex);
const allTags = getTagsJson();
const postsMap = new Map(allPosts.map((post) => [post.slug, post]));

// タグアーカイブはページ番号ごとに本関数を呼ぶため、タグの表示名単位でキャッシュして
// 同一タグの記事サマリ再構築 (日付フォーマット処理込み) を避ける。
// 返す配列はページ間で共有参照になるため、呼び出し側は非破壊操作に限ること
// (現状の消費はtagArchiveModel.createTagArchivePageModel の length 参照・slice のみ)。
const tagPostsCache = new Map<string, ArticleSummary[] | null>();

function createTagPosts(name: string): ArticleSummary[] | null {
  return (
    allTags[name]?.flatMap((slug) => {
      const post = postsMap.get(slug);
      return post ? [{ title: post.title, slug, ...getDateAndUpdatedToSimpleFormat(post.date, post.updated) }] : [];
    }) ?? null
  );
}

export const getTagPosts = (name: string): ArticleSummary[] | null => {
  if (!tagPostsCache.has(name)) tagPostsCache.set(name, createTagPosts(name));
  return tagPostsCache.get(name) ?? null;
};
