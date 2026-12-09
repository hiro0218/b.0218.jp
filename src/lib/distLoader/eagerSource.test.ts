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
    const get = createEagerSource({ wrong: 'shape' }, isSampleConfig, 'sample');

    expect(() => get()).toThrow('[dist/sample] Invalid data');
  });

  test('一度成功した検証は再実行されない', () => {
    let validateCallCount = 0;
    const validate = (value: unknown): value is SampleConfig => {
      validateCallCount++;
      return isSampleConfig(value);
    };

    const get = createEagerSource({ name: 'test', count: 1 }, validate, 'sample');

    get();
    get();
    get();

    expect(validateCallCount).toBe(1);
  });
});
