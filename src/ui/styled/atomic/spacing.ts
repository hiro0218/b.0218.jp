import { css } from '@/ui/styled';
import type { SpaceGap } from '@/ui/styled/theme/tokens/spacing';

/** 余白は data 属性にせず、この gapClasses で扱う。 */
export const gapClasses = {
  75: css`
    gap: var(--spacing-75);
  `,
  100: css`
    gap: var(--spacing-100);
  `,
  300: css`
    gap: var(--spacing-300);
  `,
  400: css`
    gap: var(--spacing-400);
  `,
  500: css`
    gap: var(--spacing-500);
  `,
  800: css`
    gap: var(--spacing-800);
  `,
  title: css`
    gap: var(--spacing-title);
  `,
  section: css`
    gap: var(--spacing-section);
  `,
} as const satisfies Record<SpaceGap, string>;
