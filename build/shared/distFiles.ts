import type { SearchDataPayload } from '@/lib/search';
import type {
  Activities,
  Page,
  PostPopularityScores,
  PostSimilarityIndex,
  PostSummary,
  TagCategoryMap,
  TagCounts,
  TagIndex,
  TagSimilarityScores,
} from '@/types/source';

// 値の import を書かない。vitest.config.mts がこのファイルをブラウザのテストにも読ませるため、node: のモジュールに届くと落ちる

/** キー(dist/<キー>.json のファイル名)だけを変えない。src が `~/dist/<キー>.json` をリテラルで import するため。キーを足したら EMPTY_DIST にも足す(型検査が落ちる) */
export type DistFiles = {
  'posts-list': PostSummary[];
  pages: Page[];
  tags: TagIndex;
  'tags-with-count': TagCounts[];
  activities: Activities;
  search: SearchDataPayload;
  'tags-similarity': TagSimilarityScores;
  /** 内側のキーを並べ替えない。getPostPageData が Object.keys の順をそのまま関連記事の表示順にするため */
  'posts-similarity': PostSimilarityIndex;
  'posts-popular': PostPopularityScores;
  'tag-categories': TagCategoryMap;
};

/** dist を作らない環境(CI の検証ジョブ)で、src の静的 import を通すための空の dist。`npm run dist:empty` が dist/ へ書き、vitest.config.mts がテストの `~/dist/*.json` に使う。fixture の一覧を workflow に手書きさせないため、ここを唯一の一覧にする */
export const EMPTY_DIST: DistFiles = {
  'posts-list': [],
  pages: [],
  tags: {},
  'tags-with-count': [],
  activities: { companies: [], works: [] },
  search: { searchIndex: {}, searchData: [] },
  'tags-similarity': {},
  'posts-similarity': {},
  'posts-popular': {},
  'tag-categories': { CSS: 'development', AI: 'technology', 雑記: 'other' },
};
