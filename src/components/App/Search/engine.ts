/**
 * 検索語ごとの結果と、部分一致のトークンをキャッシュしない。
 * 実データ（索引語 999・記事 618）では、キャッシュなしの検索が中央値 0.02〜0.33ms で、入力の debounce（300ms）よりずっと短く、キャッシュの効果がない。
 */

import { normalizeSearchToken, type SearchDataItem, type SearchDataPayload } from '@/lib/search';

const MAX_SEARCH_RESULTS = 100;
const QUERY_WHITESPACE_REGEX = /\s+/;
// 先頭（charAt(-1) の ''）と、空白・角括弧の直後を語の境目とみなす
const WORD_BOUNDARY_CHARS = new Set(['', ' ', '[', ']']);

const SCORE = {
  exactMatch: 10,
  partialMatch: 3,
  titleMatch: 50,
  tagExact: 30,
  tagPartial: 15,
  tagContains: 10,
  allTokensExact: 20,
  compoundWord: 40,
  fallbackExactTitle: 30,
  fallbackWordBoundary: 20,
  fallbackEarlyPosition: 10,
} as const;

/**
 * matchedTag は、タイトルにクエリ全体が含まれず、タグ経由でだけ一致した記事の、一致した最初のタグ（記事のタグ順）。
 * タイトルにも一致した記事には付けない。タイトルの太字で一致の理由が見えるため。
 */
export type SearchResult = {
  slug: string;
  title: string;
  matchedTag?: string;
};

export type SearchEngine = {
  search: (query: string) => SearchResult[];
};

type Item = SearchDataItem & { titleLower: string; tagsLower: string[] };
type MatchType = 'exact' | 'partial';
type Candidate = Record<MatchType, number> & { indexTokens: Set<string>; queryTokens: Set<string> };
type Scored = { id: number; score: number; result: SearchResult };

export function tokenizeQuery(query: string): string[] {
  const normalized = normalizeSearchToken(query);
  if (!normalized) return [];

  return [...new Set(normalized.split(QUERY_WHITESPACE_REGEX))];
}

function tagMatchScore(tag: string, queryToken: string): number {
  if (tag === queryToken) return SCORE.tagExact;
  if (tag.includes(queryToken)) return SCORE.tagPartial;
  return queryToken.includes(tag) ? SCORE.tagContains : 0;
}

function scoreCandidate(
  id: number,
  item: Item,
  candidate: Candidate,
  queryTokens: string[],
  queryLower: string,
): Scored {
  const tagScores = item.tagsLower.map((tag) =>
    queryTokens.reduce((sum, queryToken) => sum + tagMatchScore(tag, queryToken), 0),
  );
  const hasTitleMatch = item.titleLower.includes(queryLower);
  const isAllTokensExact = queryTokens.length > 1 && candidate.exact === queryTokens.length;
  const isCompound =
    queryTokens.length > 1 &&
    [...candidate.indexTokens].some(
      (indexToken) => queryTokens.filter((queryToken) => indexToken.includes(queryToken)).length >= 2,
    );

  return {
    id,
    score:
      candidate.exact * SCORE.exactMatch +
      candidate.partial * SCORE.partialMatch +
      (hasTitleMatch ? SCORE.titleMatch : 0) +
      tagScores.reduce((sum, score) => sum + score, 0) +
      (isAllTokensExact ? SCORE.allTokensExact : 0) +
      (isCompound ? SCORE.compoundWord : 0),
    // 一致したタグが無いときの添字 -1 は、tags[-1] で undefined になる
    result: {
      slug: item.slug,
      title: item.title,
      matchedTag: hasTitleMatch ? undefined : item.tags[tagScores.findIndex((score) => score > 0)],
    },
  };
}

function searchByTitle(items: Item[], queryLower: string, excludeIds: Set<number>): Scored[] {
  const results: Scored[] = [];

  for (const [id, { slug, title, titleLower }] of items.entries()) {
    const matchIndex = titleLower.indexOf(queryLower);
    if (excludeIds.has(id) || matchIndex === -1) continue;

    const boundaryBonus = WORD_BOUNDARY_CHARS.has(titleLower.charAt(matchIndex - 1)) ? SCORE.fallbackWordBoundary : 0;
    const score =
      SCORE.titleMatch +
      (titleLower === queryLower ? SCORE.fallbackExactTitle : boundaryBonus) +
      Math.max(0, SCORE.fallbackEarlyPosition - Math.floor(matchIndex / 10));

    results.push({ id, score, result: { slug, title } });
  }

  return results.sort((a, b) => b.score - a.score || a.result.title.localeCompare(b.result.title, 'ja'));
}

export function createSearchEngine({ searchIndex, searchData }: SearchDataPayload): SearchEngine {
  const items: Item[] = searchData.map((item) => ({
    ...item,
    titleLower: normalizeSearchToken(item.title),
    tagsLower: item.tags.map(normalizeSearchToken),
  }));
  // Object のまま引かない。constructor など Object.prototype の名前に一致するため
  const index = new Map(Object.entries(searchIndex));
  const allTokens = [...index.keys()];
  const tokensByFirstChar = Map.groupBy(allTokens, (token) => token.charAt(0));

  // 部分一致で全 indexToken を走査しない。性能のため、先頭文字が同じ indexToken だけを走査する（先頭文字の bucket が無いときだけ、全て走査する）。
  // 例: `script` クエリでは `javascript`（先頭 `j`）にヒットしない
  function matchingTokens(queryToken: string): [string, MatchType][] {
    const partials = (tokensByFirstChar.get(queryToken.charAt(0)) ?? allTokens)
      .filter((token) => token !== queryToken && token.includes(queryToken))
      .map((token): [string, MatchType] => [token, 'partial']);

    return index.has(queryToken) ? [[queryToken, 'exact'], ...partials] : partials;
  }

  function collectCandidates(queryTokens: string[]): Map<number, Candidate> {
    const candidates = new Map<number, Candidate>();

    for (const queryToken of queryTokens) {
      for (const [indexToken, matchType] of matchingTokens(queryToken)) {
        for (const id of index.get(indexToken) ?? []) {
          const candidate = candidates.get(id) ?? {
            exact: 0,
            partial: 0,
            indexTokens: new Set(),
            queryTokens: new Set(),
          };
          candidate[matchType]++;
          candidate.indexTokens.add(indexToken);
          candidate.queryTokens.add(queryToken);
          candidates.set(id, candidate);
        }
      }
    }

    return candidates;
  }

  function search(searchValue: string): SearchResult[] {
    const queryTokens = tokenizeQuery(searchValue);
    if (queryTokens.length === 0) return [];

    const queryLower = normalizeSearchToken(searchValue);
    const scored: Scored[] = [];

    for (const [id, candidate] of collectCandidates(queryTokens)) {
      const item = items[id];
      // 複数の語では、すべての語に一致した記事だけを残す（AND 検索）
      if (!item || candidate.queryTokens.size < queryTokens.length) continue;

      scored.push(scoreCandidate(id, item, candidate, queryTokens, queryLower));
    }

    scored.sort((a, b) => b.score - a.score);
    // 索引だけで上限に達したら、タイトル検索を走らせない。全記事の走査と整列が結果に出ないため
    if (scored.length >= MAX_SEARCH_RESULTS) return scored.slice(0, MAX_SEARCH_RESULTS).map(({ result }) => result);

    const fallback = searchByTitle(items, queryLower, new Set(scored.map(({ id }) => id)));

    return [...scored, ...fallback].slice(0, MAX_SEARCH_RESULTS).map(({ result }) => result);
  }

  return { search };
}
