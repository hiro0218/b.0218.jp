import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// 共有の定数にせず、ファイルの文字列から読む。css のテンプレートに ${} を埋め込むと、その規則がクラスから落ちるため
const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');

const LOGO_PADDING = /padding-inline: var\((--[\w-]+)\);/;
const LOGO_OUTER = /const LogoOuter = styled\.div`([^`]*)`/;

test.each(['./Header.tsx', './Footer.tsx'])(
  '%s の LogoOuter は、ロゴの左右の余白と同じ CSS 変数の負の margin で、ロゴの左端を本文にそろえる',
  (file) => {
    const padding = read('./Logo.tsx').match(LOGO_PADDING)?.[1];
    const logoOuter = read(file).match(LOGO_OUTER)?.[1];

    expect(padding).toBeDefined();
    expect(logoOuter).toContain(`margin-left: calc(var(${padding}) * -1);`);
  },
);
