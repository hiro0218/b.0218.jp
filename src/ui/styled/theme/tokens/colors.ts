// import 属性（with { type: 'json' }）を付けない。Storybook の Vitest 実行で SWC が assert に書き換え、Chromium が読めない
import colorPalette from '@adobe/spectrum-tokens/dist/json/variables.json';

/**
 * Adobe Spectrum color-paletteトークンの型定義
 *
 * @property sets.light.value - ライトテーマ用のカラー値（ソリッドカラー用）
 * @property sets.dark.value - ダークテーマ用のカラー値（ダークモード用）
 * @property value - テーマ非依存のカラー値（透明カラー用）
 */
interface ColorValue {
  sets?: {
    light?: { value: string };
    dark?: { value: string };
  };
  value?: string | number;
}

type ColorToken = { value: string };

type ColorScale<T extends number> = {
  [K in T]: ColorToken;
};

const REGULAR_COLOR_SCALES = [
  100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600,
] as const;
/** 文字色に gray-600 を無条件では使わない。地と白の上では 4.5:1 に届くが、フッター・hover の面・タグの面・帯の上では届かないため。 */
const GRAY_SCALES = [25, 50, 75, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000] as const;
const TRANSPARENT_SCALES = [25, 50, 75, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000] as const;

const pickLight = (color?: ColorValue) => color?.sets?.light?.value;
const pickDark = (color?: ColorValue) => color?.sets?.dark?.value;
const pickValue = (color?: ColorValue) => (typeof color?.value === 'string' ? color.value : undefined);

function createColorScale<T extends number>(
  colorName: string,
  scales: readonly T[],
  pick: (color?: ColorValue) => string | undefined,
): ColorScale<T> {
  const scale: Record<string, ColorToken> = {};

  for (const scaleNum of scales) {
    const value = pick((colorPalette as unknown as Record<string, ColorValue>)[`${colorName}-${scaleNum}`]);

    if (value) {
      scale[scaleNum] = { value };
    }
  }

  return scale as ColorScale<T>;
}

const colorTokens = {
  blue: createColorScale('blue', REGULAR_COLOR_SCALES, pickLight),
  gray: createColorScale('gray', GRAY_SCALES, pickLight),
  green: createColorScale('green', REGULAR_COLOR_SCALES, pickLight),
  purple: createColorScale('purple', REGULAR_COLOR_SCALES, pickLight),
  red: createColorScale('red', REGULAR_COLOR_SCALES, pickLight),
  yellow: createColorScale('yellow', REGULAR_COLOR_SCALES, pickLight),
  white: { value: colorPalette.white.value },
  grass: createColorScale('green', REGULAR_COLOR_SCALES, pickLight),
  accent: createColorScale('blue', REGULAR_COLOR_SCALES, pickLight),

  grayA: createColorScale('transparent-black', TRANSPARENT_SCALES, pickValue),

  grayDark: createColorScale('gray', GRAY_SCALES, pickDark),
  grayDarkA: createColorScale('transparent-white', TRANSPARENT_SCALES, pickValue),
};

export default colorTokens;
