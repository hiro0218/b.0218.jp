import Link from 'next/link';
import { pageSections } from '@/components/Page/_shared/pageSections';
import { ARCHIVE_LINK, PostSection } from '@/components/Page/_shared/PostSection';
import { SectionInner } from '@/components/UI/Layout/SectionInner';
import { Stack } from '@/components/UI/Layout/Stack';
import { Title } from '@/components/UI/Title';
import type { PostSummary } from '@/types/source';
import { css } from '@/ui/styled';

type Props = {
  posts: PostSummary[];
};

export function NotFoundContent({ posts }: Props) {
  // 見出しと案内を中央に寄せず、内側に padding も足さない。ほかのページの見出し・下の一覧と左端をそろえるため
  return (
    <SectionInner size="default">
      <div className={pageSections}>
        <Stack gap={700}>
          <Title paragraph="お探しのページは見つかりませんでした">404</Title>
          <Stack gap={400}>
            <p>URLが変更・削除された可能性があります。</p>
            <Link className={PrimaryAnchorStyle} href="/">
              トップへ戻る
            </Link>
          </Stack>
        </Stack>
        {/* 見出しを省かない。省くと、何の一覧かが 404 の案内の下で分からないため */}
        <PostSection heading="最新記事" link={ARCHIVE_LINK} posts={posts} />
      </div>
    </SectionInner>
  );
}

const PrimaryAnchorStyle = css`
  /* 幅を Stack いっぱいに伸ばさない。押せる範囲が、文字の無い右の余白まで広がるため */
  display: flex;
  align-items: center;
  align-self: flex-start;
  min-height: var(--tap-target);
  padding: var(--spacing-100) var(--spacing-300);
  font-size: var(--font-sizes-sm);
  color: var(--colors-white);
  white-space: nowrap;
  background-color: var(--colors-gray-800);
  border-radius: var(--radii-sm);

  &:hover {
    background-color: var(--colors-gray-700);
  }

  /* 動きを減らす設定でも、面の色は同じ時間で変える。a の既定の時間のままにしない */
  transition: background-color var(--transition-fast);

  @media (prefers-reduced-motion: no-preference) {
    /* background-color と box-shadow を外さない。この宣言が a の既定の transition を置き換えるため */
    transition:
      background-color var(--transition-fast),
      box-shadow var(--transition-slow),
      transform var(--transition-fast);

    &:active {
      transform: scale(0.97);
    }
  }
`;
