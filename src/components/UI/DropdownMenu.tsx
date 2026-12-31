'use client';

import type { MouseEvent, ReactNode } from 'react';
import { useId } from 'react';

import { IconButton } from '@/components/UI/IconButton';
import { useDisclosure } from '@/hooks/useDisclosure';
import { cx } from '@/ui/styled';
import { disclosurePanel } from '@/ui/styled/components/disclosurePanel';
import { followingSurface } from '@/ui/styled/components/followingSurface';

import { Content, Root, triggerAnchorStyle } from './DropdownMenu/styles';

export type DropdownMenuProps = {
  /** メニュートリガーに表示するコンテンツ（アイコン等） */
  title: ReactNode;
  /** トリガーの aria-label。アイコン主体のトリガーで操作意図を読み上げできるよう必須にする */
  triggerLabel: string;
  /**
   * パネルをトリガーのどちらの端にそろえるか。画面からはみ出すときは反転する。
   * 画面の左寄りに置くトリガーでは start にする。反転に頼ると、Firefox で開く濃淡が出ない
   */
  align?: 'start' | 'end';
  /** メニュー内のリンク要素。hover の面は、未対応のブラウザで項目自身が描くので、各リンクに stateLayer を付ける */
  children: ReactNode;
};

/**
 * ARIA menu パターン（role="menu"/menuitem）にしない。中身はコマンド選択ではなくリンクの一覧のため、disclosure パターンにする。
 * React Aria の useMenuItem を div に当てて <a> を包む構造にしない。この構造では、menuitem 上の Enter でリンクが開かない。
 * @summary クリック開閉ドロップダウンメニュー（disclosure パターン）
 */
export function DropdownMenu({ title, triggerLabel, align = 'end', children }: DropdownMenuProps) {
  const { isExpanded, rootProps, triggerRef, collapseToTrigger, toggle } = useDisclosure();
  const panelId = useId();

  // リンククリックで閉じてトリガーへ focus を戻す（Esc と同じ理由。閉じた後の focus 迷子を防ぐ）
  const handlePanelClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    if (!event.target.closest('a')) return;

    collapseToTrigger();
  };

  return (
    <Root {...rootProps}>
      <IconButton
        aria-controls={panelId}
        aria-expanded={isExpanded}
        aria-label={triggerLabel}
        className={triggerAnchorStyle}
        data-active={isExpanded}
        onClick={toggle}
        ref={triggerRef}
      >
        {title}
      </IconButton>
      <Content
        className={cx(followingSurface, disclosurePanel)}
        data-align={align}
        data-expanded={isExpanded}
        id={panelId}
        inert={!isExpanded}
        onClick={handlePanelClick}
      >
        {children}
      </Content>
    </Root>
  );
}
