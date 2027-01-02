import type { ComponentProps, JSX } from 'react';
import { styled } from '@/ui/styled';
import { Controller } from './ZoomImage/Controller';

/**
 * ズーム可能な画像コンポーネント。
 * クリックで画像をモーダル表示し、View Transitions API で
 * トリガー画像の位置から画面中央へスムーズに遷移する。
 * @summary クリックでモーダルズームする画像
 */
export function ZoomImage({ alt, src, style, ...props }: ComponentProps<typeof Controller>): JSX.Element {
  if (style?.objectFit) {
    return <img alt={alt} src={src} style={style} {...props} />;
  }

  return (
    <Root>
      <Controller alt={alt} src={src} style={style} {...props} />
    </Root>
  );
}

const Root = styled.span`
  position: relative;
  display: inline-block;
  max-width: 100%;
  vertical-align: middle;
`;
