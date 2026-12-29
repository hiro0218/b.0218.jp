import { css, styled } from '@/ui/styled';

const textEllipsis = css`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

type Props = {
  link: string;
  card: string;
  thumbnail?: string;
  title: string;
  description: string;
  domain: string;
};

/**
 * @summary 外部リンクのカード型プレビュー
 */
export const LinkPreview = ({ link, card, thumbnail, title, domain, description }: Props) => {
  const decodedTitle = title.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  return (
    // a 要素と data-card を、本文 CSS（post-content/index.css）と別に変えない。CSS が a[data-card] で選ぶため
    <Anchor data-card={card} href={link} target="_blank">
      <Body>
        <BodyTitle className={textEllipsis}>{decodedTitle}</BodyTitle>
        {description ? <BodyDescription className={textEllipsis}>{description}</BodyDescription> : null}
        {/* ドメインの行を消さない。この行で外部リンクだと分かるので、externalLinkMark の ↗ を付けていないため */}
        <BodyUrl className={textEllipsis}>{domain}</BodyUrl>
      </Body>
      {thumbnail ? (
        <Thumbnail className="p-link-preview-thumbnail">
          <img alt="" decoding="async" height="120" loading="lazy" src={thumbnail} width="120" />
        </Thumbnail>
      ) : null}
    </Anchor>
  );
};

const Anchor = styled.a`
  --thumbnail-size: 120px;

  display: flex;
  align-items: center;
  height: var(--thumbnail-size);
  container-type: inline-size;
  overflow: clip;
  color: var(--colors-gray-900);
  text-decoration: none;
  text-decoration-line: unset;
  background-color: var(--colors-white);
  /* stylelint-disable-next-line declaration-property-value-allowed-list -- 未移行の影・枠線（principles.md の「線と面」）。外すと見た目が変わるので、移行するまで残す */
  border: var(--border-widths-thin) solid var(--colors-gray-a-300);
  border-radius: var(--radii-md);

  &:hover,
  &:focus-visible {
    background-color: var(--colors-gray-50);
    /* stylelint-disable-next-line declaration-property-value-allowed-list -- 未移行の影・枠線（principles.md の「線と面」）。外すと見た目が変わるので、移行するまで残す */
    border-color: var(--colors-gray-a-400);
  }

  &:active {
    background-color: var(--colors-gray-100);
  }

  &[data-card='summary_large_image'] {
    @container (min-width: 500px) {
      .p-link-preview-thumbnail {
        --thumbnail-height: 230px;

        width: min(40%, var(--thumbnail-height));
        max-width: var(--thumbnail-height);
      }
    }
  }
`;

const Body = styled.span`
  display: block;
  flex: 1 1;
  /* 省かない。1 行に収まらない題名や説明の幅まで広がり、サムネイルを枠の外へ押し出すため */
  min-width: 0;
  padding: 0 var(--spacing-300);
`;

const BodyTitle = styled.span`
  display: block;
  font-size: var(--font-sizes-md);
  font-weight: var(--font-weights-bold);
  /* 本文の行の高さ（36px）を継承しない。3 行の合計が高さ 120px の枠に収まらず、上下の余白が左右より狭くなるため */
  line-height: var(--grid-line-height-sm);
`;

const BodyDescription = styled.span`
  display: none;
  margin-top: var(--spacing-75);
  font-size: var(--font-sizes-sm);
  line-height: var(--grid-line-height-sm);
  color: var(--colors-gray-700);

  @container (min-width: 500px) {
    display: block;
  }
`;

const BodyUrl = styled.span`
  display: block;
  margin-top: var(--spacing-100);
  font-size: var(--font-sizes-xs);
  line-height: var(--grid-line-height-sm);
  color: var(--colors-gray-700);
`;

const Thumbnail = styled.span`
  display: flex;
  flex-shrink: 0;
  flex-basis: auto;
  flex-direction: column;
  width: var(--thumbnail-size);
  height: stretch;
  height: var(--thumbnail-size);
  overflow: clip;
  user-select: none;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;
