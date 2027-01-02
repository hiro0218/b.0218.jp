'use client';

import { useTooltip, useTooltipTrigger } from '@react-aria/tooltip';
import { mergeProps } from '@react-aria/utils';
import { cloneElement, type HTMLAttributes, type ReactElement, useRef } from 'react';
import { useTooltipTriggerState } from 'react-stately';
import { styled } from '@/ui/styled';

type TooltipProps = {
  text: string;
  position?: 'top' | 'bottom';
  /** 焦点を取れる 1 つの要素。ホバーとフォーカスの props を、この要素へ渡す。Client Component の中で作った要素にする（Server Component が作った要素は lazy の node で届くことがあり、props を足せない） */
  children: ReactElement<HTMLAttributes<HTMLElement>>;
};

const SHOW_DELAY_MS = 500;

/**
 * ホバーとキーボードのフォーカスでテキストを表示するツールチップ。React Aria でアクセシビリティ対応済み。
 * @summary ホバーツールチップ
 */
export const Tooltip = ({ text, position = 'bottom', children }: TooltipProps) => {
  const state = useTooltipTriggerState({ delay: SHOW_DELAY_MS });
  const rootRef = useRef<HTMLSpanElement>(null);

  const { triggerProps, tooltipProps } = useTooltipTrigger({ isDisabled: false }, state, rootRef);

  const { tooltipProps: ariaTooltipProps } = useTooltip(tooltipProps, state);

  // トリガーの props を span に付けない。react-aria の useFocus は、自分自身へのフォーカスしか受けず、子のボタンにフォーカスが当たっても開かないため。
  // ref を子へ渡さない。useTooltipTrigger が ref を使うのは、Esc を受けるかの判定の ref.current の有無だけで、span で足りるため
  return (
    <Root ref={rootRef}>
      {cloneElement(children, mergeProps(children.props, triggerProps))}
      {state.isOpen ? (
        <TooltipContent data-position={position} {...ariaTooltipProps}>
          {text}
        </TooltipContent>
      ) : null}
    </Root>
  );
};

// @supports の条件を、Root と TooltipContent の片方だけ変えない。両方が同時に有効になる前提のため、
// 片方だけ有効なブラウザでは、アンカー名と配置が食い違う
const Root = styled.span`
  position: relative;
  display: inline-block;

  @supports (anchor-scope: --tooltip-trigger) and (position-anchor: --tooltip-trigger) and (position-area: bottom) and
    (position-try-fallbacks: flip-block) {
    anchor-name: --tooltip-trigger;
    anchor-scope: --tooltip-trigger;
  }
`;

// 閉じる動きは付けない。閉じると同時に取り外すため
// pointer-events: none を付けない。ポインタを載せても開いたままにする（WCAG 1.4.13）には、ツールチップ自身がポインタを受ける必要があるため
const TooltipContent = styled.span`
  position: absolute;
  left: 50%;
  z-index: var(--z-index-base);
  padding: var(--spacing-75) var(--spacing-100);
  font-size: var(--font-sizes-sm);
  line-height: var(--line-heights-md);
  color: var(--colors-dark-foregrounds);
  white-space: nowrap;
  user-select: none;
  outline: var(--floating-surface-outline);
  background-color: var(--colors-dark-backgrounds);
  border-radius: var(--radii-sm);
  transform: translate(-50%, 0%);
  transition: opacity var(--transition-normal);

  /* 焦点で出すときはフェードさせない。キーボードの操作の結果を遅らせるため */
  :not(:has(:focus-visible)) > & {
    @starting-style {
      opacity: 0;
    }
  }

  &[data-position='top'] {
    bottom: calc(100% + var(--spacing-75));
  }

  &[data-position='bottom'] {
    top: calc(100% + var(--spacing-75));
  }

  /*
   * 対応ブラウザでは、画面の端でも全体が収まる位置にする。中央寄せのまま内側へ寄せないブラウザ（Chrome 141 で確認）があるため、
   * position-try-fallbacks の端そろえ（span-right / span-left）を消さない。
   * 未対応ブラウザは上の absolute 配置のまま。
   * position: fixed にするのは、はみ出し判定の基準（包含ブロック）を Root ではなく viewport にするため。
   * transform・filter・will-change: transform を持つ祖先の中に置かない。包含ブロックがその祖先になり、トリガーに重なる。
   */
  @supports (anchor-scope: --tooltip-trigger) and (position-anchor: --tooltip-trigger) and (position-area: bottom) and
    (position-try-fallbacks: flip-block) {
    position: fixed;
    margin-block: var(--spacing-75);
    position-anchor: --tooltip-trigger;
    transform: none;

    /* data-position の指定より弱い詳細度で inset: auto を書かない。上の top / bottom が勝つ */
    &[data-position='top'] {
      inset: auto;
      position-area: top;
      position-try-fallbacks: top span-right, top span-left, flip-block, bottom span-right, bottom span-left;
    }

    &[data-position='bottom'] {
      inset: auto;
      position-area: bottom;
      position-try-fallbacks: bottom span-right, bottom span-left, flip-block, top span-right, top span-left;
    }
  }
`;
