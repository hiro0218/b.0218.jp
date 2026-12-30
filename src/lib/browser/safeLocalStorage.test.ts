import type { Mock, MockInstance } from 'vitest';
import { beforeEach, expect, test, vi } from 'vitest';
import { getLocalStorage, setLocalStorage } from './safeLocalStorage';

let mockStorage: Record<string, string> = {};
let consoleSpy: MockInstance;
let getItem: Mock<(key: string) => string | null>;
let setItem: Mock<(key: string, value: string) => void>;

beforeEach(() => {
  mockStorage = {};
  consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

  getItem = vi.fn((key: string) => mockStorage[key] ?? null);
  setItem = vi.fn((key: string, value: string) => {
    mockStorage[key] = value;
  });

  vi.stubGlobal('localStorage', { getItem, setItem });
});

test('保存した値を取得する場合、パースした値を返す', () => {
  mockStorage['test-key'] = '["a","b"]';

  expect(getLocalStorage('test-key')).toEqual(['a', 'b']);
});

test('値が不正な JSON の場合、null を返す', () => {
  mockStorage['test-key'] = 'invalid json';

  expect(getLocalStorage('test-key')).toBeNull();
});

test('localStorage の読み取りが失敗した場合、ログを残して null を返す', () => {
  getItem.mockImplementation(() => {
    throw new Error('Storage access denied');
  });

  expect(getLocalStorage('test-key')).toBeNull();
  expect(consoleSpy).toHaveBeenCalledWith('Failed to get item from storage (test-key):', expect.any(Error));
});

test('値を保存する場合、JSON にして書き込む', () => {
  setLocalStorage('test-key', ['a', 'b']);

  expect(mockStorage['test-key']).toBe('["a","b"]');
});

test('localStorage の書き込みが失敗した場合、例外を投げずにログを残す', () => {
  setItem.mockImplementation(() => {
    throw new Error('Storage quota exceeded');
  });

  setLocalStorage('test-key', ['a']);

  expect(consoleSpy).toHaveBeenCalledWith('Failed to set item to storage (test-key):', expect.any(Error));
});
