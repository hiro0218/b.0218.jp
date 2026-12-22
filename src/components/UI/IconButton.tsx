'use client';

// Server Component にしない。Server Component が作った要素は lazy の node で届くことがあり、Tooltip が cloneElement すると type が undefined になる（Element type is invalid）ため

import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import { Tooltip } from '@/components/UI/Tooltip';
import { cx } from '@/ui/styled';
import { iconControl } from '@/ui/styled/components/iconControl';

type CommonProps = {
  'aria-label': string;
  children: ReactNode;
  tooltip?: string;
  /** メニュー展開中などに hover overlay を強制表示する */
  'data-active'?: boolean;
  /** state-based color など、配置先固有の追加スタイル */
  className?: string;
};

export type IconButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps | 'ref' | 'dangerouslySetInnerHTML'> & {
    ref?: Ref<HTMLButtonElement>;
  };

/**
 * アイコン 1 つを内包する円形の `<button>`。
 * hover / キーボードの焦点 / 押下 / `data-active='true'` で半透明グレーのオーバーレイがスケールアニメーションで現れる。
 * ページを移動する操作には使わず、IconLink にする。見た目がボタンでも、移動は `<a>` で表すため。
 * @summary 円形アイコンボタン
 */
export function IconButton({ tooltip, className, type = 'button', ...element }: IconButtonProps) {
  const inner = <button className={cx('link-style--hover-effect', iconControl, className)} {...element} type={type} />;

  return tooltip ? <Tooltip text={tooltip}>{inner}</Tooltip> : inner;
}
