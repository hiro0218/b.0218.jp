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

// 700 と 1000 を数値で渡せるようにしない。要素どうしの間では、役割 title・section だけが使う段のため。
// 数値で渡すと、何と何の距離かが読めず、section は狭い画面でも広い画面の値のままになる
export type SpaceGap = 75 | 100 | 300 | 400 | 500 | 800 | 'title' | 'section';

const spacingValues: TokenValues<'spacing'> = {};

for (const key of SPACING_SCALE) {
  const token = (spacingTokens as unknown as Record<string, { value: string } | undefined>)[`spacing-${key}`];

  // @adobe/spectrum-tokens の更新で token 名が消えた・値や書式が変わった場合に codegen 時点で検知する（無い token と px 以外の書式は NaN になる）
  if (Number(token?.value.replace('px', '')) !== EXPECTED_PX[key]) {
    throw new Error(
      `spacing-${key} expected ${EXPECTED_PX[key]}px in @adobe/spectrum-tokens variables.json but got ${token?.value}`,
    );
  }

  spacingValues[key] = { value: pxToRem(EXPECTED_PX[key]) };
}

export default spacingValues;
