import type { TokenValues } from './types';

const shadows: TokenValues<'shadows'> = {
  xs: { value: '0 1px 2px var(--colors-gray-a-100), 0 0 1px var(--colors-gray-a-700)' },
  sm: { value: '0 2px 4px var(--colors-gray-a-100), 0 0 1px var(--colors-gray-a-700)' },
  md: { value: '0 4px 8px var(--colors-gray-a-100), 0 0 1px var(--colors-gray-a-700)' },
  lg: { value: '0 8px 16px var(--colors-gray-a-100), 0 0 1px var(--colors-gray-a-700)' },
  xl: { value: '0 16px 24px var(--colors-gray-a-100), 0 0 1px var(--colors-gray-a-700)' },
  '2xl': { value: '0 24px 40px var(--colors-gray-a-100), 0 0 1px var(--colors-gray-a-700)' },
};

export default shadows;
