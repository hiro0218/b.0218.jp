import { describe, expect, test } from 'vitest';
import { createEagerSource } from './eagerSource';

type SampleConfig = { name: string; count: number };

const isSampleConfig = (value: unknown): value is SampleConfig => {
  if (typeof value !== 'object' || value === null) return false;
  const obj = value as Record<string, unknown>;
  return typeof obj.name === 'string' && typeof obj.count === 'number';
};

describe('createEagerSource', () => {
  test('検証失敗の場合、label を含むエラーで throw する', () => {
    const source = createEagerSource({
      data: { wrong: 'shape' },
      validate: isSampleConfig,
      label: 'sample',
    });

    expect(() => source.get()).toThrow('[dist/sample] Invalid data');
  });

  test('一度成功した検証は再実行されない', () => {
    let validateCallCount = 0;
    const validate = (value: unknown): value is SampleConfig => {
      validateCallCount++;
      return isSampleConfig(value);
    };

    const source = createEagerSource({
      data: { name: 'test', count: 1 },
      validate,
      label: 'sample',
    });

    source.get();
    source.get();
    source.get();

    expect(validateCallCount).toBe(1);
  });
});
