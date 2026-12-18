import { ICON_SIZE_LG, ICON_SIZE_MD, ICON_SIZE_SM, ICON_SIZE_XS } from '../../../iconSizes';
import { pxToRem } from '../../../lib/fonts';
import { HEADER_HEIGHT_PX } from '../../constant';
import type { TokenValues } from '../tokens/types';

const sizes: TokenValues<'sizes'> = {
  'icon-xs': { value: `${ICON_SIZE_XS}px` },
  'icon-sm': { value: `${ICON_SIZE_SM}px` },
  'icon-md': { value: `${ICON_SIZE_MD}px` },
  'icon-lg': { value: `${ICON_SIZE_LG}px` },
  // 下限を rem で付けない。ブラウザの文字サイズを大きくすると、下限が画面の幅を超えて横にスクロールするため
  'container-md': { value: 'min(90vw, 48rem)' },
  'container-lg': { value: 'min(90vw, 80rem)' },
  'container-article': { value: '50rem' },
  'touch-target': { value: '44px' },
  control: { value: '36px' },
  // 4rem を直書きしない。スクロールの判定で使う HEADER_HEIGHT_PX と、値がずれるため
  header: { value: pxToRem(HEADER_HEIGHT_PX) },
};

export default sizes;
