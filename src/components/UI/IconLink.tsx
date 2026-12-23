'use client';

// Server Component にしない。Server Component が作った要素は lazy の node で届くことがあり、Tooltip が cloneElement すると type が undefined になる（Element type is invalid）ため

import Link from 'next/link';
import type { AnchorHTMLAttributes, HTMLAttributes, ReactElement, ReactNode, Ref } from 'react';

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

type AnchorProps = CommonProps &
  Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    keyof CommonProps | 'href' | 'target' | 'rel' | 'ref' | 'dangerouslySetInnerHTML'
  > & {
    href: string;
  };

type LinkProps = AnchorProps & {
  as: 'link';
  /** 先読みするときは省く。true は、静的書き出しでは記事の HTML を RSC として抱え、遷移が止まる */
  prefetch?: false;
};

type ExternalLinkProps = AnchorProps & {
  as: 'externalLink';
  ref?: Ref<HTMLAnchorElement>;
};

export type IconLinkProps = LinkProps | ExternalLinkProps;

/**
 * アイコン 1 つを内包する円形のリンク。`as` で内部リンク（Next.js の Link）と外部リンク（新しいタブで開く `<a>`）を切り替える。
 * hover / キーボードの焦点 / 押下 / `data-active='true'` で半透明グレーのオーバーレイがスケールアニメーションで現れる。
 * @summary 円形アイコンリンク（内部リンク / 外部リンク）
 */
export function IconLink({ tooltip, className, ...element }: IconLinkProps) {
  const linkClassName = cx('link-style--hover-effect', iconControl, className);

  let inner: ReactElement<HTMLAttributes<HTMLElement>>;
  if (element.as === 'link') {
    const { as, ...rest } = element;
    inner = <Link className={linkClassName} {...rest} />;
  } else {
    const { as, ...rest } = element;
    // oxlint-disable-next-line jsx-a11y/anchor-has-content -- 空のリンクではない。children と aria-label は rest で渡り、型（CommonProps）が両方を必須にしている
    inner = <a className={linkClassName} {...rest} rel="noreferrer" target="_blank" />;
  }

  return tooltip ? <Tooltip text={tooltip}>{inner}</Tooltip> : inner;
}
