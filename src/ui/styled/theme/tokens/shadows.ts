import type { TokenValues } from './types';

// 大きな影 1 つにまとめず、遠くへ広がる影ほど薄くして重ねる。1 つでは、面に接する濃い影と周りの柔らかい広がりを両立できないため。
// 面を囲む線（広がりだけの影）を足さない。線で囲むと枠つきのカードに見え、線を持たないほかの面から浮くため
function layeredShadow(offsetY: number) {
  return [
    '0 1px 2px var(--colors-gray-a-100)',
    `0 ${offsetY}px ${offsetY * 2}px var(--colors-gray-a-75)`,
    `0 ${offsetY * 3}px ${offsetY * 6}px var(--colors-gray-a-50)`,
  ].join(', ');
}

const shadows: TokenValues<'shadows'> = {
  xs: { value: layeredShadow(1) },
  sm: { value: layeredShadow(2) },
  md: { value: layeredShadow(4) },
  lg: { value: layeredShadow(8) },
  xl: { value: layeredShadow(16) },
  '2xl': { value: layeredShadow(24) },
};

export default shadows;
