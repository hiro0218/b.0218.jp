import type { CSSProperties, ReactNode } from 'react';

import { css } from '@/ui/styled';
import type { SpaceGap } from '@/ui/styled/theme/tokens/spacing';

type Props = {
  gap?: SpaceGap;
  children: ReactNode;
};

const clusterStyle = css`
  display: flex;
  flex-wrap: wrap;
  gap: var(--cluster-gap);
  justify-content: flex-start;
`;

/**
 * 横並びで自動折り返しするレイアウト。タグやバッジ等の可変個数の要素に使用する。
 * @summary 横並び自動折り返しレイアウト
 */
export function Cluster({ children, gap = 100 }: Props) {
  const style = { '--cluster-gap': `var(--spacing-${gap})` } as CSSProperties;

  return (
    <div className={clusterStyle} style={style}>
      {children}
    </div>
  );
}
