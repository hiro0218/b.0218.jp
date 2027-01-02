import type { KeyboardEvent, RefObject } from 'react';
import { SEARCH_LABELS } from '@/components/App/Search/constants';
import { tokenizeQuery } from '@/components/App/Search/engine';
import type { SearchMode, SearchOption } from '@/components/App/Search/types';
import { styled } from '@/ui/styled';
import { PostOption } from './PostOption';
import { RecentOption } from './RecentOption';

const REGEXP_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;
const escapeRegExp = (text: string) => text.replace(REGEXP_SPECIAL_CHARS, '\\$&');

type ListboxProps = {
  listId: string;
  listRef: RefObject<HTMLDivElement | null>;
  mode: SearchMode;
  /** 実行済みの検索語 */
  query: string;
  rows: SearchOption[];
  focusedIndex: number;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  setRowRef: (index: number, element: HTMLElement | null) => void;
  onRecentSelect: (query: string) => void;
  onPostSelect: () => void;
};

/**
 * @summary 一覧（listbox）。未入力のときは最近の検索と定番記事を、入力があるときは検索結果を並べる。
 */
export function Listbox({
  listId,
  listRef,
  mode,
  query,
  rows,
  focusedIndex,
  onKeyDown,
  setRowRef,
  onRecentSelect,
  onPostSelect,
}: ListboxProps) {
  const isSuggestions = mode === 'suggestions';
  // 候補（未入力）では query が空なので、強調する語も無い
  const tokens = tokenizeQuery(query);
  const highlight = tokens.length > 0 ? new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'i') : null;
  const popularHeadingId = `${listId}-popular`;

  const renderRow = (option: SearchOption, index: number) => {
    const isSelected = focusedIndex === index;
    switch (option.kind) {
      case 'recent':
        return (
          <RecentOption
            id={option.id}
            index={index}
            isSelected={isSelected}
            key={option.id}
            onSelect={onRecentSelect}
            query={option.query}
            setRef={setRowRef}
          />
        );
      case 'post':
        return (
          <PostOption
            highlight={highlight}
            id={option.id}
            index={index}
            isSelected={isSelected}
            key={option.id}
            matchedTag={option.matchedTag}
            onClick={onPostSelect}
            setRef={setRowRef}
            slug={option.slug}
            title={option.title}
          />
        );
      default:
        return option satisfies never;
    }
  };
  const recentRows = rows.flatMap((option, index) => (option.kind === 'recent' ? [renderRow(option, index)] : []));
  const postRows = rows.flatMap((option, index) => (option.kind === 'post' ? [renderRow(option, index)] : []));

  return (
    <Root
      aria-label={isSuggestions ? SEARCH_LABELS.searchSuggestions : SEARCH_LABELS.searchResults}
      id={listId}
      onKeyDown={onKeyDown}
      ref={listRef}
      role="listbox"
    >
      {/* 最近の検索には見出しを出さず、名前だけ付ける。語の面の時計のアイコンで、最近の検索と分かるため */}
      {recentRows.length > 0 ? (
        <RecentGroup aria-label={SEARCH_LABELS.recentSearches} role="group">
          {recentRows}
        </RecentGroup>
      ) : null}
      {/* 「定番記事」を見出しなしで並べない。未入力で記事が並ぶと、画面から並ぶ理由が分からず、検索結果と取り違えるため */}
      {postRows.length > 0 ? (
        // role と aria-labelledby をオブジェクトに入れて展開しない。Panda が role を CSS の指定と取り違え、`role: group` の規則を出力するため
        <PostGroup
          aria-labelledby={isSuggestions ? popularHeadingId : undefined}
          role={isSuggestions ? 'group' : undefined}
        >
          {isSuggestions ? (
            <GroupHeading aria-hidden="true" id={popularHeadingId}>
              {SEARCH_LABELS.popularPosts}
            </GroupHeading>
          ) : null}
          {postRows}
        </PostGroup>
      ) : null}
    </Root>
  );
}

const Root = styled.div`
  max-height: var(--search-content-max-height);
  padding: var(--spacing-100);
  overflow-x: clip;
  overflow-y: auto;
  scroll-padding-block: var(--spacing-100);
  scrollbar-width: thin;
`;

// 語を折り返さない。件数と語の長さで行が増え、下の記事の位置が下がるため
const RecentGroup = styled.div`
  display: flex;
  gap: var(--spacing-100);
  padding-inline: var(--spacing-75);
  padding-bottom: var(--spacing-300);
  overflow-x: auto;
  white-space: nowrap;
  scroll-padding-inline: var(--spacing-75);
  scrollbar-width: none;
`;

const PostGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-75);
`;

const GroupHeading = styled.div`
  padding: var(--spacing-100) var(--spacing-300) var(--spacing-75);
  font-size: var(--font-sizes-sm);
  line-height: var(--grid-line-height-sm);
  color: var(--colors-gray-700);
`;
