import { DOMAIN } from '@/constants';
import { css, cx } from '@/ui/styled';
import { externalLinkMark } from '@/ui/styled/components/externalLinkMark';
import { stateLayer } from '@/ui/styled/components/stateLayerControl';
import { truncateQuery } from './truncateQuery';

// SITE_URL を解析し直してホスト名を取り出さない。SITE_URL は DOMAIN から作られた値で、DOMAIN をそのまま使える
const SITE_SEARCH_SCOPE = `site:${DOMAIN}`;

type GoogleLinkProps = {
  searchQuery: string;
};

/**
 * @summary 検索語で、このサイトを対象にした Google 検索を開くリンク。検索語が空なら、サイト全体を対象にする。
 */
export function GoogleLink({ searchQuery }: GoogleLinkProps) {
  const query = searchQuery ? `${SITE_SEARCH_SCOPE} ${searchQuery}` : SITE_SEARCH_SCOPE;
  const label = searchQuery ? `Google で「${truncateQuery(searchQuery)}」を検索` : 'Google 検索';

  return (
    <a
      className={cx(stateLayer, externalLinkMark, linkStyle)}
      href={`https://www.google.com/search?q=${encodeURIComponent(query)}`}
      rel="noreferrer"
      target="_blank"
    >
      {label}
      <span className="sr-only">（外部サイト）</span>
    </a>
  );
}

// 外部リンクの矢印（externalLinkMark の ↗）に行の高さを持たせない。
// inline-block のままだと、1 行ごとに 1.73px 高くなり、4px の格子から外れる
const linkStyle = css`
  --external-link-mark-gap: var(--spacing-75);

  display: inline-block;
  align-content: center;
  min-height: var(--tap-target);
  padding-inline: var(--spacing-75);
  color: var(--colors-gray-900);
  text-decoration: underline;
  text-decoration-thickness: var(--border-widths-thin);
  text-decoration-color: currentcolor;
  text-underline-offset: var(--spacing-75);
  border-radius: var(--radii-sm);

  &::after {
    line-height: 0;
  }
`;
