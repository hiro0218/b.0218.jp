import { expect, test } from 'vitest';

import { clampFontSize } from './fonts';

const LENGTH = String.raw`(-?[\d.]+(?:px|rem))`;
const FLUID_PATTERN = new RegExp(
  String.raw`^clamp\(${LENGTH}, calc\(([\d.]+) \* \(100vw - ${LENGTH}\) \+ ${LENGTH}\), ${LENGTH}\)$`,
);

function toPx(length: string, rootPx: number) {
  const value = Number.parseFloat(length);
  return length.endsWith('rem') ? value * rootPx : value;
}

// ブラウザが clampFontSize の出力を解決した文字の大きさ（px）を返す
function resolveFontSize(cssValue: string, { viewportPx, rootPx }: { viewportPx: number; rootPx: number }) {
  const fluid = FLUID_PATTERN.exec(cssValue);
  if (!fluid) {
    return toPx(cssValue, rootPx);
  }
  const [, min, slope, offset, intercept, max] = fluid;
  const preferred = Number(slope) * (viewportPx - toPx(offset, rootPx)) + toPx(intercept, rootPx);
  return Math.min(Math.max(preferred, toPx(min, rootPx)), toPx(max, rootPx));
}

test.each([
  { viewportPx: 320, expected: 26 },
  { viewportPx: 430, expected: 26 },
  { viewportPx: 711, expected: 28 },
  { viewportPx: 992, expected: 30 },
  { viewportPx: 1280, expected: 30 },
])('既定の文字サイズ 16px で画面の幅が $viewportPx px の場合、$expected px を返す', ({ viewportPx, expected }) => {
  const value = clampFontSize(30, 26);

  expect(resolveFontSize(value, { viewportPx, rootPx: 16 })).toBeCloseTo(expected);
});

test.each([
  { viewportPx: 320, expected: 39 },
  { viewportPx: 1280, expected: 45 },
])(
  '既定の文字サイズ 24px で画面の幅が $viewportPx px の場合、16px のときの 1.5 倍の $expected px を返す',
  ({ viewportPx, expected }) => {
    const value = clampFontSize(30, 26);

    expect(resolveFontSize(value, { viewportPx, rootPx: 24 })).toBeCloseTo(expected);
  },
);

test.each([
  { rootPx: 16, expected: 16 },
  { rootPx: 24, expected: 24 },
])('最大と最小が同じ値で既定の文字サイズが $rootPx px の場合、$expected px を返す', ({ rootPx, expected }) => {
  const value = clampFontSize(16, 16);

  expect(resolveFontSize(value, { viewportPx: 1280, rootPx })).toBeCloseTo(expected);
});
