// import 属性（with { type: 'json' }）を付けない。Storybook の Vitest 実行で SWC が assert に書き換え、Chromium が読めない
import spacingTokens from '@adobe/spectrum-tokens/dist/json/variables.json';

import { pxToRem } from '../../../lib/fonts';
import type { TokenValues } from './types';

// 段は 4・8・12・16・24・32・48 と、ページの区切りに使う 64・96 だけにする。Spectrum にある 2・40・80 は足さない。
// 隣の段との差が小さい段を残すと、同じ関係の余白が 32 と 40 のように場所ごとに割れるため
const SPACING_SCALE = [75, 100, 200, 300, 400, 500, 700, 800, 1000] as const;

const EXPECTED_PX: Record<(typeof SPACING_SCALE)[number], number> = {
  75: 4,
  100: 8,
  200: 12,
  300: 16,
  400: 24,
  500: 32,
  700: 48,
  800: 64,
  1000: 96,
};

export type SpaceGap = 75 | 100 | 300 | 400 | 500 | 700 | 800 | 1000;

const spacingValues: TokenValues<'spacing'> = {};

for (const key of SPACING_SCALE) {
  const token = (spacingTokens as unknown as Record<string, { value: string } | undefined>)[`spacing-${key}`];

  // @adobe/spectrum-tokens の更新で token 名が消えた・変わった場合に codegen 時点で検知する
  if (!token) {
    throw new Error(`spacing-${key} not found in @adobe/spectrum-tokens variables.json`);
  }

  const px = Number(token.value.replace('px', ''));

  // スケール値の変更を codegen 時点で検知する（px 以外の書式に変わった場合も NaN 比較で必ず throw される）
  if (px !== EXPECTED_PX[key]) {
    throw new Error(`spacing-${key} expected ${EXPECTED_PX[key]}px but got ${token.value}`);
  }

  spacingValues[key] = { value: pxToRem(px) };
}

export default spacingValues;
