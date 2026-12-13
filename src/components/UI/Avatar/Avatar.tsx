'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useState } from 'react';
import { css, cx } from '@/ui/styled';

type Props = {
  /** 画像が無いか読み込みに失敗した場合に、先頭の 1 文字を表示する。読み上げの対象にはならない */
  name: string;
  src: string | null;
};

export const AVATAR_SIZE_PX = 32;
const style = { '--avatar-size': `${AVATAR_SIZE_PX}px` } as CSSProperties;

/**
 * ユーザーの画像を表示し、画像が無い・読み込みに失敗した場合はイニシャル 1 文字にフォールバックする。
 * Base UI の Avatar（Root/Image/Fallback による読み込み状態管理）を参考に、
 * 本プロジェクトでは単一コンポーネント + 素の img の onError で同等の挙動を実装する。
 * @summary アバター画像（イニシャルフォールバック対応）
 */
export function Avatar({ name, src }: Props) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const initial = Array.from(name)[0] ?? '';
    return (
      <span aria-hidden="true" className={cx(baseStyle, fallbackStyle)} style={style}>
        {initial}
      </span>
    );
  }

  return (
    <img
      alt=""
      className={cx(baseStyle, imageStyle)}
      decoding="async"
      height={AVATAR_SIZE_PX}
      loading="lazy"
      onError={() => setFailed(true)}
      referrerPolicy="no-referrer"
      src={src}
      style={style}
      width={AVATAR_SIZE_PX}
    />
  );
}

const baseStyle = css`
  flex-shrink: 0;
  width: var(--avatar-size);
  height: var(--avatar-size);
  background-color: var(--colors-gray-100);
  border-radius: var(--radii-full);
`;

const imageStyle = css`
  object-fit: cover;
`;

const fallbackStyle = css`
  display: grid;
  place-items: center;
  font-size: var(--font-sizes-xs);
  font-weight: var(--font-weights-bold);
  color: var(--colors-gray-800);
`;

type GroupProps = {
  children: ReactNode;
};

/**
 * Avatar を横に少しずつ重ねて表示する。各要素に背景色のリングを付けて重なりの境界を分離する。
 * @summary アバターの重なり表示
 */
export function AvatarGroup({ children }: GroupProps) {
  return <div className={groupStyle}>{children}</div>;
}

const groupStyle = css`
  display: flex;

  & > * {
    margin-inline-start: calc(var(--spacing-100) * -1);
    border-radius: var(--radii-full);
    /* stylelint-disable-next-line declaration-property-value-allowed-list -- 重なるアバターを地の色で切り抜く輪で、線としては見えない。影と枠線の規則の例外かは未判定 */
    box-shadow: 0 0 0 var(--border-widths-medium) var(--colors-body-background);
  }

  & > *:first-child {
    margin-inline-start: 0;
  }
`;
