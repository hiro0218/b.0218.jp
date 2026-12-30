import { CaretRightIcon } from '@phosphor-icons/react/dist/ssr/CaretRight';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { ICON_SIZE_XS } from '@/ui/iconSizes';
import { css, cx } from '@/ui/styled';

// 高さを中身に合わせず、文字の 1 行分にする。押せる範囲（上下の余白と、タッチの画面の 44px）の分だけ、前の内容との距離が役割の値より広がるため。
// 左の内側の余白を打ち消す負の margin は、ルートではなく内側のアンカーに持たせる（Zero Margin Principle）。
const rootStyle = css`
  display: flex;
  align-items: center;
  block-size: var(--grid-line-height-sm);
  font-size: var(--font-sizes-sm);
  line-height: var(--grid-line-height-sm);
`;

const linkMoreStyle = css`
  /* 見本の 6px にしない。shadcn の標準値だが、4px の縦グリッドに乗らないため */
  gap: var(--spacing-75);
  /* 右へ寄せない。一覧を読み終えた視線は左端にあり、文字の左端を一覧の左端にそろえるため */
  margin-left: calc(var(--link-padding-inline) * -1);
`;

/**
 * @summary 「もっと見る」リンク
 */
export function LinkMore({ href, text }: { href: string; text: string | ReactNode }) {
  return (
    <span className={rootStyle}>
      <Link className={cx('link-style link-style--hover-effect', linkMoreStyle)} href={href}>
        {text}
        <CaretRightIcon aria-hidden="true" height={ICON_SIZE_XS} width={ICON_SIZE_XS} />
      </Link>
    </span>
  );
}
