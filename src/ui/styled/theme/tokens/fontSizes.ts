import { clampFontSize, pxToRem } from '../../../lib/fonts';
import { getFontSizeStep } from './fontSizes/utils';
import type { TokenValues } from './types';

export const fontSizesHeading: TokenValues<'fontSizes'> = {
  h1: { value: clampFontSize(getFontSizeStep(12), getFontSizeStep(10)) },
  h2: { value: clampFontSize(getFontSizeStep(10), getFontSizeStep(8)) },
  h3: { value: clampFontSize(getFontSizeStep(8), getFontSizeStep(6)) },
  h4: { value: clampFontSize(getFontSizeStep(6), getFontSizeStep(4)) },
  h5: { value: clampFontSize(getFontSizeStep(4), getFontSizeStep(3)) },
  h6: { value: clampFontSize(getFontSizeStep(3), getFontSizeStep(3)) },
};

const fontSizesValues: TokenValues<'fontSizes'> = {
  ...fontSizesHeading,
  // 狭い画面の下限を、h2 との比 1.3 を保つ 34px 以上にしない。記事の題名が何行にも折り返し、本文が最初の画面に入りにくいため
  display: { value: clampFontSize(getFontSizeStep(15), getFontSizeStep(10)) },
  xs: { value: pxToRem(getFontSizeStep(1)) },
  sm: { value: pxToRem(getFontSizeStep(2)) },
  md: { value: pxToRem(getFontSizeStep(3)) },
  lg: { value: pxToRem(getFontSizeStep(4)) },
  // 記事本文（-> semantic）
  'post-content': { value: clampFontSize(getFontSizeStep(4), getFontSizeStep(3)) },
};

export default fontSizesValues;
