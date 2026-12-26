import { CodeIcon } from '@phosphor-icons/react/dist/ssr/Code';
import { DesktopIcon } from '@phosphor-icons/react/dist/ssr/Desktop';
import { FilesIcon } from '@phosphor-icons/react/dist/ssr/Files';

import type { CSSProperties, ReactNode } from 'react';

import type { TagCategoryName } from '@/types/source';
import { ICON_SIZE_XS } from '@/ui/iconSizes';
import { styled } from '@/ui/styled';

const CATEGORIES = {
  development: {
    label: '開発',
    icon: <CodeIcon height={ICON_SIZE_XS} width={ICON_SIZE_XS} />,
    color: 'var(--colors-blue-900)',
    backgroundColor: 'var(--colors-blue-100)',
  },
  technology: {
    label: 'テクノロジー',
    icon: <DesktopIcon height={ICON_SIZE_XS} weight="duotone" width={ICON_SIZE_XS} />,
    color: 'var(--colors-green-900)',
    backgroundColor: 'var(--colors-green-100)',
  },
  other: {
    label: 'その他',
    icon: <FilesIcon height={ICON_SIZE_XS} weight="duotone" width={ICON_SIZE_XS} />,
    color: 'var(--colors-gray-800)',
    backgroundColor: 'var(--colors-gray-75)',
  },
} satisfies Record<TagCategoryName, { label: string; icon: ReactNode; color: string; backgroundColor: string }>;

type Props = {
  category?: TagCategoryName;
  children: ReactNode;
};

export function Header({ category, children }: Props) {
  const badge = category ? CATEGORIES[category] : undefined;

  return (
    <Root>
      {children}
      {!!badge && (
        <CategoryBadge
          aria-label={badge.label}
          role="img"
          style={
            {
              '--category-color': badge.color,
              '--category-background-color': badge.backgroundColor,
            } as CSSProperties
          }
        >
          {badge.icon}
        </CategoryBadge>
      )}
    </Root>
  );
}

const Root = styled.div`
  display: flex;
  gap: var(--spacing-300);
  align-items: center;
  justify-content: space-between;

  @container (max-width: 320px) {
    flex-direction: column;
    align-items: flex-start;
  }
`;

const CategoryBadge = styled.span`
  display: inline-flex;
  align-items: center;
  padding: var(--spacing-75);
  color: var(--category-color);
  background-color: var(--category-background-color);
  border-radius: var(--radii-sm);

  @container (max-width: 320px) {
    display: grid;
    place-items: center;
    order: -1;
    width: 100%;
    height: var(--spacing-800);

    & > svg {
      width: var(--sizes-icon-md);
      height: var(--sizes-icon-md);
    }
  }
`;
