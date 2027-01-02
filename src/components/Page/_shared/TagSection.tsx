import type { JSX } from 'react';
import type { PostTagItem } from '@/components/Page/_shared/Tag';
import { PostTag } from '@/components/Page/_shared/Tag';
import { Heading } from '@/components/UI/Heading';
import { Cluster } from '@/components/UI/Layout/Cluster';
import { Stack } from '@/components/UI/Layout/Stack';
import { LinkMore } from '@/components/UI/LinkMore';
import { css } from '@/ui/styled';

type Props = {
  heading?: string;
  /** columns はタグ一覧ページのように数が多い並び用で、タグを同じ幅の列にそろえる */
  layout?: 'cluster' | 'columns';
  tags: PostTagItem[];
  /** 使い方は PostSection の link と同じ */
  link?: { href: string; label: string };
  as?: keyof JSX.IntrinsicElements;
};

export const TagSection = ({ as = 'section', heading, tags, link, layout = 'cluster' }: Props) => {
  if (tags.length === 0) {
    return null;
  }

  // 「すべて見る」を見出しの右端に置かない。記事の一覧（PostSection）と同じ位置にし、セクションごとに探させないため
  return (
    <Stack as={as} gap={500}>
      {!!heading && (
        <Heading as="h2" isBold>
          {heading}
        </Heading>
      )}
      {layout === 'columns' ? (
        <div className={columnsStyle}>
          <PostTag size="pill" tags={tags} />
        </div>
      ) : (
        <Cluster>
          <PostTag size="pill" tags={tags} />
        </Cluster>
      )}
      {!!link && <LinkMore href={link.href} text={link.label} />}
    </Stack>
  );
};

// 数が多いタグを、折り返す横並び（Cluster）にしない。行ごとにタグの幅が違い、2 個目以降のタグの左端がそろわず、上から下へたどれないため。
// 列の最小の幅を、最も長いタグ名と件数が 1 行に収まる幅より狭くしない。狭くすると、タグ名が折り返して行の高さが不ぞろいになるため
const columnsStyle = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(10.5rem, 100%), 1fr));
  gap: var(--spacing-100);

  /* タグ名を列の中央に寄せない。列の左端にタグ名、右端に件数をそろえるため */
  & > a {
    justify-content: space-between;
  }
`;
