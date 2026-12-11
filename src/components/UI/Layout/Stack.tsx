import type { ComponentPropsWithoutRef, ElementType } from 'react';
import { cx } from '@/ui/styled';
import type { FlexAlign, FlexJustify } from '@/ui/styled/atomic/flex';
import { alignClasses, directionClasses, flexBaseStyle, justifyClasses } from '@/ui/styled/atomic/flex';
import { gapClasses } from '@/ui/styled/atomic/spacing';
import type { SpaceGap } from '@/ui/styled/theme/tokens/spacing';

type Props<T extends ElementType = 'div'> = {
  as?: T;
  /** `gap={0}` は、詰めたレイアウトにする場面でだけ明示して使う */
  gap?: SpaceGap | 0;
  direction?: 'vertical' | 'horizontal';
  align?: FlexAlign;
  justify?: FlexJustify;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'gap' | 'direction' | 'align' | 'justify'>;

/**
 * 子要素を縦または横方向に並べるレイアウトコンポーネント。
 * gap でスペースを制御する（Zero Margin Principle）。
 * @summary 縦/横方向のスタックレイアウト
 */
export const Stack = <T extends ElementType = 'div'>({
  as,
  children,
  direction = 'vertical',
  gap = 300,
  align,
  justify,
  className,
  ...props
}: Props<T>) => {
  const Tag = (as ?? 'div') as ElementType;
  return (
    <Tag
      className={cx(
        className,
        flexBaseStyle,
        directionClasses[direction],
        align && alignClasses[align],
        justify && justifyClasses[justify],
        gapClasses[gap],
      )}
      {...props}
    >
      {children}
    </Tag>
  );
};
