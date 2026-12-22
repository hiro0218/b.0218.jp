import type { ReactNode } from 'react';

import { Stack } from '@/components/UI/Layout/Stack';
import { css, cx } from '@/ui/styled';
import { fontWeightClasses, headingFontSizeClasses } from '@/ui/styled/atomic/typography';

export type HeadingLevel = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

type Props = {
  id?: string;
  as?: HeadingLevel;
  children: ReactNode;
  textSide?: ReactNode;
  isBold?: boolean;
  className?: string;
  /** ハッシュリンクの着地先にする場合は -1 を指定する（Next.js のハッシュ遷移後の focus() を有効にするため） */
  tabIndex?: number;
};

/**
 * @summary セクション見出し（補助テキスト対応）
 */
export function Heading({ className, id, as: Tag = 'h1', children, textSide, isBold = false, tabIndex }: Props) {
  // normal に bold を重ねず、1 つだけ選ぶ。重ねると、同じ font-weight を持つ 2 つの class のうち、勝つ方が CSS の出力順で決まる
  const titleClassName = cx(
    headerTitleStyle,
    headingFontSizeClasses[Tag],
    fontWeightClasses[isBold ? 'bold' : 'normal'],
  );

  const title = (
    <Tag className={cx(className, titleClassName)} id={id} tabIndex={tabIndex}>
      {children}
    </Tag>
  );

  if (!textSide) {
    return title;
  }

  return (
    <Stack align="center" direction="horizontal" gap={100}>
      <div className={mainStyle}>{title}</div>
      <div className={sideStyle}>{textSide}</div>
    </Stack>
  );
}

const mainStyle = css`
  flex: 1 1 auto;
`;

// break-word にしない。最小の幅が文節（auto-phrase）のままで、縮まない textSide と並ぶ見出しが、大きな文字サイズで画面の右へはみ出すため
const headerTitleStyle = css`
  line-height: var(--grid-line-height-sm);
  /* stylelint-disable-next-line declaration-property-value-disallowed-list -- 未移行の gray-1000 の文字色（tokens.md の「色の運用」）。gray-900 にすると見た目が変わるので、移行するまで残す */
  color: var(--colors-gray-1000);
  letter-spacing: var(--letter-spacings-md);
  overflow-wrap: anywhere;
`;

// 高さを中身に合わせない。押せる範囲が 44px の要素を置くと行が見出しの文字より高くなり、見出しと内容の距離が役割の値より広がるため。
// 幅を縮ませない。長い見出しの横で中身が折り返すと、高さの無い箱から上下の内容へ重なるため
const sideStyle = css`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  block-size: 0;
  /* stylelint-disable-next-line declaration-property-value-disallowed-list -- gray-600 の文字。載る面で 4.5:1 に届くかは未確認 */
  color: var(--colors-gray-600);
`;
