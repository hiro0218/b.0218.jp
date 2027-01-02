import { createRequire } from 'node:module';
import path from 'node:path';
import { isObject } from '@/lib/utils/isObject';
import colors from '@/ui/styled/theme/tokens/colors';
import spacing from '@/ui/styled/theme/tokens/spacing';
import zIndex from '@/ui/styled/theme/tokens/zIndex';
import { listFiles, readRepoFile, ROOT } from './repoFiles';

const require = createRequire(path.join(ROOT, 'package.json'));

describe('余白の段', () => {
  test('src が使う --spacing-<数字> と {spacing.<数字>} は、tokens/spacing.ts にある段だけ(無い段の変数は値が無効になり、余白が黙って消えるため)', () => {
    const steps = new Set(Object.keys(spacing));
    const unknown = listFiles(['src'])
      .filter((file) => /\.(?:tsx?|css)$/.test(file))
      .flatMap((file) =>
        Array.from(readRepoFile(file).matchAll(/--spacing-(\d+)\b|\{spacing\.(\d+)\}/g), (match) => ({
          file,
          step: match[1] ?? match[2],
        })),
      )
      .filter(({ step }) => !steps.has(step))
      .map(({ file, step }) => `${file}: ${step}`);

    expect(steps.size).toBeGreaterThan(0);
    expect(unknown).toEqual([]);
  });
});

describe('重なり順', () => {
  test('stylelint.config.js の z-index の許可は、tokens/zIndex.ts の段と同じ名前を持つ(段を足したら Stylelint の許可も足すため)', () => {
    const config: unknown = require(path.join(ROOT, 'stylelint.config.js'));
    const rule =
      isObject(config) && isObject(config.rules) ? config.rules['declaration-property-value-allowed-list'] : [];
    const [allowed] = Array.isArray(rule) ? rule : [];
    const values: unknown = isObject(allowed) ? allowed['z-index'] : undefined;
    const pattern = (Array.isArray(values) ? values : []).find(
      (value): value is string => typeof value === 'string' && value.includes('--z-index-('),
    );
    const allowedNames = /--z-index-\(([\w|]+)\)/.exec(pattern ?? '')?.[1].split('|') ?? [];

    expect([...allowedNames].sort()).toEqual(Object.keys(zIndex).sort());
  });
});

describe('文字色のコントラスト', () => {
  type Rgba = [number, number, number, number];

  /** 読めない値は NaN になり、コントラストの比較で失敗する */
  function parseColor(value: string): Rgba {
    const match = /^rgba?\(([^)]+)\)$/.exec(value);
    const [r = Number.NaN, g = Number.NaN, b = Number.NaN, a = 1] = (match?.[1] ?? '').split(',').map(Number);
    return [r, g, b, a];
  }

  const gray = (step: keyof typeof colors.gray) => parseColor(colors.gray[step].value);
  const grayA = (step: keyof typeof colors.grayA) => parseColor(colors.grayA[step].value);

  /** 半透明の層を順に重ねた色。ブラウザと同じく、重ねるたびに 0〜255 の整数に丸める */
  function composite(base: Rgba, ...layers: Rgba[]): Rgba {
    return layers.reduce<Rgba>(
      (below, [r, g, b, a]) => [
        Math.round(r * a + below[0] * (1 - a)),
        Math.round(g * a + below[1] * (1 - a)),
        Math.round(b * a + below[2] * (1 - a)),
        1,
      ],
      base,
    );
  }

  /** WCAG 2.2 の相対輝度 */
  function luminance([r, g, b]: Rgba): number {
    const linear = (channel: number) => {
      const c = channel / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  }

  function contrast(foreground: Rgba, background: Rgba): number {
    const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
  }

  // 文字が載る面。ページ上部の帯は黒 9% の三角形 2 枚で描かれ、重なる所は 2 枚分になる
  const SURFACES = new Map<string, Rgba>([
    ['白(gray-25)', gray(25)],
    ['地(gray-50)', gray(50)],
    ['フッター(gray-75)', gray(75)],
    ['hover の面(地に黒 5%)', composite(gray(50), grayA(75))],
    ['タグの面・帯 1 枚(地に黒 9%)', composite(gray(50), grayA(100))],
    ['タグの hover・current(地に黒 12%)', composite(gray(50), grayA(200))],
    ['帯 2 枚の重なり(地に黒 9% を 2 枚)', composite(gray(50), grayA(100), grayA(100))],
  ]);
  // 文字色と、4.5:1 を保つ面。副の文字 gray-700 はどの面でも、gray-600 は白と地の上だけで使う。current の面が帯 2 枚の上に載る所(3.89:1)には副の文字を置かない
  const TEXT_ON_SURFACES: [string, Rgba, string[]][] = [
    ['gray-700', gray(700), [...SURFACES.keys()]],
    ['gray-600', gray(600), ['白(gray-25)', '地(gray-50)']],
  ];

  test.each(TEXT_ON_SURFACES)('%s の文字は、載る面で 4.5:1 以上になる(WCAG 2.2 の AA)', (_, foreground, surfaces) => {
    const ratios = surfaces.map((surface) => {
      const background = SURFACES.get(surface);
      return { surface, ratio: background ? Number(contrast(foreground, background).toFixed(2)) : Number.NaN };
    });

    expect(ratios.filter(({ ratio }) => !(ratio >= 4.5))).toEqual([]);
  });
});
