type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/**
 * 類似度スコアの型（0-1の範囲）
 */
type SimilarityScore = number;

export type Article = {
  title: string;
  slug: string;
  /** 公開日（ISO 8601形式: YYYY-MM-DDTHH:mm:ss.sssZ） */
  date: string;
  /** 更新日（ISO 8601形式） */
  updated?: string | undefined;
  /** 記事本文（HTML文字列） */
  content: string;
};

/**
 * ページ型（pages.json）
 * 固定ページやaboutページなどで使用
 */
export type Page = Article;

export type ArticleSummary = Optional<Omit<Article, 'content'>, 'updated'> & Partial<WithTags>;

export type WithTags = {
  tags: string[];
};

export type PostMetadata = WithTags & {
  note?: string;
  noindex?: boolean;
  /** 公開日が未来で、一覧に載せない記事のフラグ。記事ページだけを生成する(dist/posts のみ。posts-list には載せない) */
  unlisted?: boolean;
};

/**
 * ブログ投稿の完全型（dist/posts/*.json）
 * すべての投稿記事情報を含む型
 */
export type Post = Article & PostMetadata;

/**
 * ブログ投稿の要約型（posts-list.json）
 */
export type PostSummary = ArticleSummary & WithTags & Pick<PostMetadata, 'noindex'>;

/**
 * タグインデックス型（tags.json）
 * キー：タグ名、値：そのタグを持つ記事のスラッグ配列
 * 実際のデータ形式：{ "タグ名": ["slug1", "slug2", ...], ... }
 */
export type TagIndex = Record<string, string[]>;

/**
 * タグ類似度スコア型（tags-similarity.json）
 * キー：タグ名、値：他のタグとの類似度スコア
 * 実際のデータ形式：{ "タグ1": { "タグ2": 0.5, ... }, ... }
 */
export type TagSimilarityScores = Record<string, Record<string, SimilarityScore>>;

/**
 * 記事類似度インデックス型（posts-similarity.json）
 * キー：記事slug、値：他の記事との類似度マップ
 * 実際のデータ形式：{ "slug1": { "slug2": 0.3, ... }, ... }
 */
export type PostSimilarityIndex = Record<string, Record<string, SimilarityScore>>;

export type PopularityDetail = {
  /** 合算スコア（ソート用） */
  total: number;
  /** Google Analytics ページビュー数 */
  ga: number;
  /** はてなブックマーク数 */
  hatena: number;
};

/**
 * 記事人気度スコア型（posts-popular.json）
 * キー：記事スラッグ、値：人気度詳細
 * 実際のデータ形式：{ "slug1": { total: 1234, ga: 1000, hatena: 234 }, ... }
 */
export type PostPopularityScores = Record<string, PopularityDetail>;

/**
 * タグカウント型（tags-with-count.json）
 */
export type TagCounts = {
  name: string;
  count: number;
};

export type TagCategoryName = 'development' | 'technology' | 'other';

/**
 * タグカテゴリマッピング型（tag-categories.json）
 * キー：タグ名、値：カテゴリ名
 * 実際のデータ形式：{ "JavaScript": "development", "Windows": "technology", ... }
 */
export type TagCategoryMap = Record<string, TagCategoryName>;

/**
 * 年別アーカイブ型
 * キー：年（文字列）、値：その年の記事要約の配列
 * 実際のデータ形式：{ "2025": [PostSummary, ...], "2024": [...], ... }
 */
export type ArchivesByYear = Record<string, PostSummary[]>;

export type ActivityCompany = {
  id: string;
  name: string;
  url: string;
};

export type ActivityWorkType = 'slide' | 'blog' | 'event';

export type ActivityWork = {
  type: ActivityWorkType;
  title: string;
  url: string;
  /** 関連する組織の id（ActivityCompany['id']）。組織に属さない場合は null */
  companyId: string | null;
  /** 開催日時（ISO 8601形式）。event のみ設定される */
  date?: string;
};

/**
 * 活動実績型（activities.json）
 * about ページの構造化データ（登壇・執筆実績）の元データ
 */
export type Activities = {
  companies: ActivityCompany[];
  works: ActivityWork[];
};
