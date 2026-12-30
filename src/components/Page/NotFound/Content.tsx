import Link from 'next/link';
import { pageSections } from '@/components/Page/_shared/pageSections';
import { PostSection } from '@/components/Page/_shared/PostSection';
import { Stack } from '@/components/UI/Layout/Stack';
import type { PostSummary } from '@/types/source';
import { css, cx } from '@/ui/styled';

type Props = {
  posts: PostSummary[];
};

export function NotFoundContent({ posts }: Props) {
  return (
    <div className={cx(pageSections, ContainerStyle)}>
      <Stack gap={400}>
        <Stack as="header" className={HeaderStyle}>
          <h1>404</h1>
          <p>お探しのページは見つかりませんでした</p>
        </Stack>
        <Stack gap={400}>
          <p>URLが変更・削除された可能性があります。</p>
          <div className={HomeLinkBoxStyle}>
            <Link className={PrimaryAnchorStyle} href="/">
              トップへ戻る
            </Link>
          </div>
        </Stack>
      </Stack>
      <div className={LatestPostContainerStyle}>
        {/* 見出しを省かない。省くと、何の一覧かが 404 の案内の下で分からないため */}
        <PostSection heading="最新記事" href="/archive" posts={posts} />
      </div>
    </div>
  );
}

const ContainerStyle = css`
  align-items: center;
  width: 100%;
  padding-inline: var(--spacing-500);
`;

const LatestPostContainerStyle = css`
  width: min(100%, var(--sizes-container-md));
`;

const HeaderStyle = css`
  text-align: center;

  h1 {
    font-size: var(--font-sizes-h1);
  }

  p {
    font-size: var(--font-sizes-sm);
    color: var(--colors-gray-700);
  }
`;

// clamp(16rem, 100%, 160px) にせず、16rem だけを指定する。clamp は下限の 16rem が上限の 160px に勝ち、値が常に 16rem になるため
const HomeLinkBoxStyle = css`
  box-sizing: content-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-inline-size: 16rem;
  margin-inline: auto;
`;

const PrimaryAnchorStyle = css`
  width: 100%;
  padding: var(--spacing-100) var(--spacing-300);
  font-size: var(--font-sizes-sm);
  color: var(--colors-white);
  white-space: nowrap;
  background-color: var(--colors-gray-800);
  border-radius: var(--radii-sm);

  &:hover {
    background-color: var(--colors-gray-700);
  }

  @media (prefers-reduced-motion: no-preference) {
    /* background-color と box-shadow を外さない。この宣言が a の既定の transition を置き換えるため */
    transition:
      background-color var(--transition-slow),
      box-shadow var(--transition-slow),
      transform var(--transition-fast);

    &:active {
      transform: scale(0.97);
    }
  }
`;
