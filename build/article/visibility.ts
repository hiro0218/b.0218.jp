import type { RawPost } from './raw';

/** この環境変数が `true` のビルドは、サンプル記事を生成しない */
export const SAMPLE_POSTS_EXCLUSION_ENV = 'EXCLUDE_SAMPLE_POSTS';

/** 本番で生成しないサンプル記事。`scripts/notify-bridgy-fed.sh` の除外と同じ値にする */
export const SAMPLE_POST_SLUG = 'example';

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
