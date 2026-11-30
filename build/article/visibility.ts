import type { RawPost } from './raw';

export type VisibilityContext = {
  now: Date;
  isContentPreview: boolean;
};

/**
 * このビルドで記事を一覧(記事一覧・タグ・検索・RSS・sitemap など)に載せる場合に true を返す。
 * preview モードでない限り、未来日付の記事は載せない。記事ページ自体は、載せない記事でも生成する。
 */
export function isListed(raw: RawPost, ctx: VisibilityContext): boolean {
  if (ctx.isContentPreview) return true;
  return new Date(raw.date) <= ctx.now;
}
