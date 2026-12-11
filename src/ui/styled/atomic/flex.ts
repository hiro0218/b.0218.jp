import type { CSSProperties } from 'react';
import { css } from '@/ui/styled';

export type FlexAlign = Extract<
  CSSProperties['alignItems'],
  'flex-start' | 'center' | 'flex-end' | 'stretch' | 'baseline'
>;

export type FlexJustify = Extract<
  CSSProperties['justifyContent'],
  'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around' | 'space-evenly'
>;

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
  'flex-start': css`
    align-items: flex-start;
  `,
  center: css`
    align-items: center;
  `,
  'flex-end': css`
    align-items: flex-end;
  `,
  stretch: css`
    align-items: stretch;
  `,
  baseline: css`
    align-items: baseline;
  `,
} as const;

export const justifyClasses = {
  'flex-start': css`
    justify-content: flex-start;
  `,
  center: css`
    justify-content: center;
  `,
  'flex-end': css`
    justify-content: flex-end;
  `,
  'space-between': css`
    justify-content: space-between;
  `,
  'space-around': css`
    justify-content: space-around;
  `,
  'space-evenly': css`
    justify-content: space-evenly;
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
