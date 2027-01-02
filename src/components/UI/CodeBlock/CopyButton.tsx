'use client';

import { CopyIcon } from '@phosphor-icons/react/dist/csr/Copy';
import type { MouseEvent } from 'react';

import { CopyFeedbackIcon } from '@/components/UI/CopyFeedbackIcon';
import { isCopyResultState, useClipboardCopy } from '@/hooks/useClipboardCopy';
import { ICON_SIZE_SM } from '@/ui/iconSizes';
import { styled } from '@/ui/styled';
import { stateLayer } from '@/ui/styled/components/stateLayerControl';

export function CopyButton() {
  const { state, label, copy } = useClipboardCopy('コードをコピー');

  const handleCopy = (event: MouseEvent<HTMLButtonElement>) => {
    const text = event.currentTarget.closest('[data-code-block]')?.querySelector('pre')?.textContent;
    if (text) void copy(text);
  };

  const announcement = isCopyResultState(state) ? label : '';

  return (
    <>
      <Button
        className={stateLayer}
        aria-disabled={state === 'copying' || state === 'unsupported' || undefined}
        aria-label={label}
        data-feedback={state === 'copied' || state === 'failed'}
        // data-slot を外さない。CodeBlock.tsx の hover の規則が、この属性でボタンを選んで表示にするため（外すと、マウスでボタンが出なくなる）
        data-slot="copy-button"
        onClick={handleCopy}
        type="button"
      >
        <CopyFeedbackIcon idleIcon={<CopyIcon height={ICON_SIZE_SM} width={ICON_SIZE_SM} />} state={state} />
      </Button>
      <span aria-live="polite" className="sr-only" role="status">
        {announcement}
      </span>
    </>
  );
}

const Button = styled.button`
  position: absolute;
  top: var(--spacing-100);
  right: var(--spacing-100);
  display: grid;
  place-items: center;
  width: var(--sizes-touch-target);
  height: var(--sizes-touch-target);
  color: var(--colors-gray-700);
  background-color: var(--colors-white);
  border-radius: var(--radii-sm);
  opacity: 0;
  transition:
    opacity var(--transition-fast),
    var(--state-layer-transition);

  &:focus-visible {
    outline: var(--border-widths-medium) solid transparent;
    outline-offset: var(--border-widths-medium);
    box-shadow: var(--focus-ring-shadow);
    opacity: 1;
    /* 焦点で出すときはフェードさせない。キーボードの操作の結果を遅らせるため */
    transition: var(--state-layer-transition);
  }

  /* hover だけで出さない。押した直後にポインターがブロックを離れると、コピーの結果が読めないため */
  &[data-feedback='true'] {
    opacity: 1;
  }

  &[aria-disabled='true'] {
    opacity: 0.6;
  }

  @media (hover: none) {
    opacity: 1;
    /* hover の面を出さない。タッチの画面では、指を離した後も hover が残るため */
    --state-layer-hover-color: transparent;
  }
`;
