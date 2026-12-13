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

type RegularColorScale =
  | 100
  | 200
  | 300
  | 400
  | 500
  | 600
  | 700
  | 800
  | 900
  | 1000
  | 1100
  | 1200
  | 1300
  | 1400
  | 1500
  | 1600;

/** 文字色に gray-600 を無条件では使わない。地と白の上では 4.5:1 に届くが、フッター・hover の面・タグの面・帯の上では届かないため。 */
type GrayScale = 25 | 50 | 75 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 1000;

type TransparentScale = 25 | 50 | 75 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 1000;

type ColorToken = { value: string };

type ColorScale<T extends number> = {
  [K in T]: ColorToken;
};

type ColorTokens = {
  blue: ColorScale<RegularColorScale>;
  gray: ColorScale<GrayScale>;
  green: ColorScale<RegularColorScale>;
  orange: ColorScale<RegularColorScale>;
  pink: ColorScale<RegularColorScale>;
  purple: ColorScale<RegularColorScale>;
  red: ColorScale<RegularColorScale>;
  yellow: ColorScale<RegularColorScale>;
  white: ColorToken;
  black: ColorToken;

  grass: ColorScale<RegularColorScale>;
  sky: ColorScale<RegularColorScale>;
  accent: ColorScale<RegularColorScale>;

  grayA: ColorScale<TransparentScale>;
  whiteA: ColorScale<TransparentScale>;

  grayDark: ColorScale<GrayScale>;
  grayDarkA: ColorScale<TransparentScale>;
};

const REGULAR_COLOR_SCALES = [
  100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600,
] as const;
const GRAY_SCALES = [25, 50, 75, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000] as const;
const TRANSPARENT_SCALES = [25, 50, 75, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000] as const;

function createSolidColorScale<T extends readonly number[]>(colorName: string, scales: T): ColorScale<T[number]> {
  const scale: Record<string, { value: string }> = {};

  for (const scaleNum of scales) {
    const key = `${colorName}-${scaleNum}`;
    const color = (colorPalette as unknown as Record<string, ColorValue>)[key];

    if (color?.sets?.light?.value) {
      scale[scaleNum] = { value: color.sets.light.value };
    }
  }

  return scale as ColorScale<T[number]>;
}

function createTransparentColorScale(spectrumPrefix: string): ColorScale<TransparentScale> {
  const scale: Record<string, { value: string }> = {};

  for (const scaleNum of TRANSPARENT_SCALES) {
    const key = `${spectrumPrefix}-${scaleNum}`;
    const color = (colorPalette as unknown as Record<string, ColorValue>)[key];

    if (color?.value && typeof color.value === 'string') {
      scale[scaleNum] = { value: color.value };
    }
  }

  return scale as ColorScale<TransparentScale>;
}

function createDarkColorScale(colorName: string): ColorScale<GrayScale> {
  const scale: Record<string, { value: string }> = {};

  for (const scaleNum of GRAY_SCALES) {
    const key = `${colorName}-${scaleNum}`;
    const color = (colorPalette as unknown as Record<string, ColorValue>)[key];

    if (color?.sets?.dark?.value) {
      scale[scaleNum] = { value: color.sets.dark.value };
    }
  }

  return scale as ColorScale<GrayScale>;
}

const colorTokens: ColorTokens = {
  blue: createSolidColorScale('blue', REGULAR_COLOR_SCALES),
  gray: createSolidColorScale('gray', GRAY_SCALES),
  green: createSolidColorScale('green', REGULAR_COLOR_SCALES),
  orange: createSolidColorScale('orange', REGULAR_COLOR_SCALES),
  pink: createSolidColorScale('pink', REGULAR_COLOR_SCALES),
  purple: createSolidColorScale('purple', REGULAR_COLOR_SCALES),
  red: createSolidColorScale('red', REGULAR_COLOR_SCALES),
  yellow: createSolidColorScale('yellow', REGULAR_COLOR_SCALES),
  white: { value: colorPalette.white.value },
  black: { value: colorPalette.black.value },
  grass: createSolidColorScale('green', REGULAR_COLOR_SCALES),
  sky: createSolidColorScale('cyan', REGULAR_COLOR_SCALES),
  accent: createSolidColorScale('blue', REGULAR_COLOR_SCALES),

  grayA: createTransparentColorScale('transparent-black'),
  whiteA: createTransparentColorScale('transparent-white'),

  grayDark: createDarkColorScale('gray'),
  grayDarkA: createTransparentColorScale('transparent-white'),
};

export default colorTokens;
