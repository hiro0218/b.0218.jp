import spectrumTokens from '@adobe/spectrum-tokens/dist/json/variables.json' with { type: 'json' };
import { isObject } from '@/lib/utils/isObject';

export type OgpTheme = {
  background: string;
  text: string;
  footerText: string;
  decorationEnd: string;
  decorationEndOpacity: string;
  decorationStart: string;
  decorationStartOpacity: string;
};

const CONAN_TAG = '名探偵コナン';
const spectrumColorTokens: Record<string, unknown> = spectrumTokens;

const getLightColor = (tokenName: string): string => {
  const token = spectrumColorTokens[tokenName];
  const value =
    isObject(token) && isObject(token.sets) && isObject(token.sets.light) ? token.sets.light.value : undefined;

  if (typeof value !== 'string' || !value) {
    throw new Error(`Spectrum light color token not found: ${tokenName}`);
  }

  return value;
};

const getColorValue = (tokenName: string): string => {
  const token = spectrumColorTokens[tokenName];
  const value = isObject(token) ? token.value : undefined;

  if (typeof value !== 'string') {
    throw new Error(`Spectrum color token not found: ${tokenName}`);
  }

  return value;
};

const COMMON_OGP_THEME = {
  background: getLightColor('gray-100'),
  text: getLightColor('gray-800'),
  footerText: getLightColor('gray-600'),
} satisfies Pick<OgpTheme, 'background' | 'text' | 'footerText'>;

const DEFAULT_OGP_THEME: OgpTheme = {
  ...COMMON_OGP_THEME,
  decorationEnd: getColorValue('transparent-black-75'),
  decorationEndOpacity: '1',
  decorationStart: getColorValue('transparent-black-75'),
  decorationStartOpacity: '1',
};

const CONAN_OGP_THEME: OgpTheme = {
  ...COMMON_OGP_THEME,
  decorationEnd: getLightColor('red-500'),
  decorationEndOpacity: '0.5',
  decorationStart: getLightColor('blue-500'),
  decorationStartOpacity: '0.5',
};

export const getOgpTheme = (tags: readonly string[]): OgpTheme =>
  tags.includes(CONAN_TAG) ? CONAN_OGP_THEME : DEFAULT_OGP_THEME;

/** template の初期描画と screenshot-worker の差し替えで、同じ CSS 変数へ同じ順に流し込む */
export const getThemeVariables = (theme: OgpTheme): [string, string][] => [
  ['--ogp-background-color', theme.background],
  ['--ogp-text-color', theme.text],
  ['--ogp-footer-text-color', theme.footerText],
  ['--ogp-decoration-end-color', theme.decorationEnd],
  ['--ogp-decoration-end-opacity', theme.decorationEndOpacity],
  ['--ogp-decoration-start-color', theme.decorationStart],
  ['--ogp-decoration-start-opacity', theme.decorationStartOpacity],
];
