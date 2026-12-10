import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// new URL の第 1 引数に文字列リテラルを直接書かない。Vite がアセットの URL に書き換え、file: でなくなるため
const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');

// 共有の定数にせず、ファイルの文字列から読む。css のテンプレートに ${} を埋め込むと、その規則がクラスから落ちるため
const source = read('./styles.ts');

test('Root・triggerAnchorStyle・Content の @supports の条件は 1 種類だけである', () => {
  const conditions = [...source.matchAll(/@supports (\([^{]+)\{/g)].map(([, condition]) =>
    condition.replace(/\s+/g, ' '),
  );

  expect(conditions).toHaveLength(3);
  expect(new Set(conditions).size).toBe(1);
});
