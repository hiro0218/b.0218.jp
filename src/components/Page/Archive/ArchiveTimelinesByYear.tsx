import { CaretLineUpIcon } from '@phosphor-icons/react/dist/ssr/CaretLineUp';
import { PostTimeline } from '@/components/Page/_shared/PostTimeline';
import { YEAR_INDEX_ANCHOR_ID, type YearPostCount, yearAnchorId } from '@/components/Page/Archive/Chart';
import { Heading } from '@/components/UI/Heading';
import { IconLink } from '@/components/UI/IconLink';
import { Stack } from '@/components/UI/Layout/Stack';
import type { ArchivesByYear } from '@/types/source';
import { ICON_SIZE_XS } from '@/ui/iconSizes';
import { css } from '@/ui/styled';

// 固定ヘッダーの高さ分だけジャンプ先をずらし、年別一覧からの着地後に見出しがヘッダーへ隠れないようにする。
// h2 は display: block でブロック幅いっぱいに広がるため、fit-content で外接矩形をテキスト幅に絞り、
// hash 遷移後の focus リングが入力欄のように見えるのを防ぐ。
const yearHeadingStyle = css`
  width: fit-content;
  white-space: nowrap;
  scroll-margin-top: var(--sizes-header);
`;

// 文字に対して画面が狭いとき（320px で 32px の文字など）は件数とアイコンを縦に積む。横に並べると、折れない年と合わせた幅が画面を超えて横にスクロールするため
const yearSideStyle = css`
  display: flex;
  gap: var(--spacing-100);
  align-items: center;

  @media (width <= 11rem) {
    flex-direction: column;
    align-items: flex-end;
  }
`;

export function ArchiveTimelinesByYear({ archives, years }: { archives: ArchivesByYear; years: YearPostCount[] }) {
  return (
    <>
      {years.map(({ year, postCount }) => (
        <Stack as="section" gap={700} key={year}>
          <Heading
            as="h2"
            className={yearHeadingStyle}
            id={yearAnchorId(year)}
            isBold
            tabIndex={-1}
            textSide={
              <div className={yearSideStyle}>
                <span>{postCount} posts</span>
                {/* グリフは PageScroll（ページトップへ）と同じにする。件数の横に置くため、違うグリフだと増減記号と誤読される */}
                <IconLink
                  aria-label="年別アーカイブへ"
                  as="link"
                  href={`#${YEAR_INDEX_ANCHOR_ID}`}
                  // 先読みしない。行き先は表示中のページで、同じページのデータを取り直すため
                  prefetch={false}
                  tooltip="年別アーカイブへ"
                >
                  <CaretLineUpIcon height={ICON_SIZE_XS} width={ICON_SIZE_XS} />
                </IconLink>
              </div>
            }
          >
            {year}
          </Heading>
          <PostTimeline posts={archives[year]} />
        </Stack>
      ))}
    </>
  );
}
