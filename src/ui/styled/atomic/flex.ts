import { css } from '@/ui/styled';

/** min-width: 0 は、この要素が flex アイテムのときに min-width: auto を打ち消し、長い中身で親の幅を超えないようにするため */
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
