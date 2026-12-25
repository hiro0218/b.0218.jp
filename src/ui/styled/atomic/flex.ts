import { css } from '@/ui/styled';

/**
 * Flexbox基本スタイル（display: flex）
 *
 * 全てのFlexboxコンテナに適用される基本スタイルです。
 * min-width: 0 により、Flexアイテムのデフォルトの min-width: auto をリセットし、
 * テキストや画像などのコンテンツが親要素の幅を超えてはみ出さないようにします。
 */
export const flexBaseStyle = css`
  display: flex;
  min-width: 0;
`;

export const alignClasses = {
  center: css`
    align-items: center;
  `,
  baseline: css`
    align-items: baseline;
  `,
} as const;

export const justifyClasses = {
  'space-between': css`
    justify-content: space-between;
  `,
} as const;

export const directionClasses = {
  horizontal: css`
    flex-direction: row;
  `,
  vertical: css`
    flex-direction: column;
  `,
} as const;
