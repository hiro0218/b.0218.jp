import { Stack } from '@/components/UI/Layout/Stack';
import { getModifiedDate, isSameDay, toDateTimeAttribute } from '@/lib/utils/date';
import { css, cx } from '@/ui/styled';

type Props = {
  date: string;
  updated?: string;
  /** 投稿日 time 要素へ追加する className（呼び出し元固有の用途向け。例: microformats2 の dt-published） */
  publishedClassName?: string;
  /** 更新日 time 要素へ追加する className（例: microformats2 の dt-updated） */
  updatedClassName?: string;
};

/**
 * @summary 記事の投稿日・更新日表示
 */
export function PostDate({ date, publishedClassName, updated, updatedClassName }: Props) {
  const modified = getModifiedDate(date, updated);
  // 画面には日付だけを出すので、公開日と同じ日の更新は併記しない
  const shownModified = modified && !isSameDay(new Date(date), new Date(modified)) ? modified : undefined;

  return (
    <Stack className={timeStyle} direction="horizontal" gap={100}>
      <time className={cx(publishedClassName, shownModified && modifiedStyle)} dateTime={toDateTimeAttribute(date)}>
        {date}
      </time>
      {!!shownModified && (
        <Stack direction="horizontal" gap={75}>
          {/* aria-hidden を付けない。取り消し線は読み上げで伝わらないので、付けると日付が 2 つ並んで読まれ、どちらが更新日か分からないため */}
          <span className="sr-only">更新:</span>
          <time className={cx(updatedClassName, updatedStyle)} dateTime={toDateTimeAttribute(shownModified)}>
            {shownModified}
          </time>
        </Stack>
      )}
    </Stack>
  );
}

const timeStyle = css`
  flex-wrap: wrap;
  font-variant-numeric: tabular-nums;
  color: var(--colors-gray-700);
`;

// 更新日の色を、親の timeStyle（副の文字色）のままにしない。取り消し線の投稿日とほぼ同じ濃さになり、更新日が目立たないため
const updatedStyle = css`
  color: var(--colors-gray-900);
`;

const modifiedStyle = css`
  /* stylelint-disable-next-line declaration-property-value-disallowed-list -- gray-600 の文字。載る面で 4.5:1 に届くかは未確認 */
  color: var(--colors-gray-600);
  text-decoration: line-through;
`;
