import type { ReactNode } from 'react';
import { styled } from '@/ui/styled';

type IconSwapProps = {
  activeIcon: 'primary' | 'secondary';
  primaryIcon: ReactNode;
  secondaryIcon: ReactNode;
};

/**
 * @summary 同一スロット内で primary / secondary のアイコンを切り替える。
 */
export function IconSwap({ activeIcon, primaryIcon, secondaryIcon }: IconSwapProps) {
  return (
    <Root aria-hidden="true" data-active-icon={activeIcon}>
      <IconSlot data-icon="primary">{primaryIcon}</IconSlot>
      <IconSlot data-icon="secondary">{secondaryIcon}</IconSlot>
    </Root>
  );
}

const Root = styled.span`
  position: relative;
  display: inline-grid;

  &[data-active-icon='primary'] > [data-icon='secondary'],
  &[data-active-icon='secondary'] > [data-icon='primary'] {
    opacity: 0;

    @media (prefers-reduced-motion: no-preference) {
      transform: scale(0.25);
    }
  }
`;

const IconSlot = styled.span`
  display: grid;
  grid-area: 1 / 1;
  place-items: center;
  transition:
    opacity var(--transition-slow),
    transform var(--transition-slow);

  @media (prefers-reduced-motion: reduce) {
    transition: opacity var(--transition-slow);
  }
`;
