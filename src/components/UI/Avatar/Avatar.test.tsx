import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar } from './Avatar';

const NAME = 'Alice';
const SRC = 'https://example.com/alice.png';

// 画像は alt="" の装飾で、ロールは presentation になる
const getImage = () => screen.getByRole<HTMLImageElement>('presentation');

describe('Avatar', () => {
  it('src がある場合、画像を表示する', () => {
    render(<Avatar name={NAME} src={SRC} />);

    expect(getImage().getAttribute('src')).toBe(SRC);
    expect(screen.queryByText('A')).toBeNull();
  });

  it('src が無い場合、イニシャルを表示する', () => {
    render(<Avatar name={NAME} src={null} />);

    expect(screen.queryByRole('presentation')).toBeNull();
    expect(screen.getByText('A')).not.toBeNull();
  });

  it('画像の読み込みに失敗した場合、イニシャルへ切り替える', () => {
    render(<Avatar name={NAME} src={SRC} />);
    const img = getImage();

    act(() => {
      img.dispatchEvent(new Event('error'));
    });

    expect(screen.queryByRole('presentation')).toBeNull();
    expect(screen.getByText('A')).not.toBeNull();
  });

  // 一辺の長さそのものを固定しない。見た目の設計値のため
  it('画像を表示する場合、width / height 属性と CSS 変数が同じ長さの正方形にする', () => {
    render(<Avatar name={NAME} src={SRC} />);
    const img = getImage();
    const side = img.getAttribute('width');

    expect(side).toBeTruthy();
    expect(img.getAttribute('height')).toBe(side);
    expect(img.style.getPropertyValue('--avatar-size')).toBe(`${side}px`);
  });
});
