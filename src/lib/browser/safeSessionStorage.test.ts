import type { Mock, MockInstance } from 'vitest';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { getSessionStorage, removeSessionStorage, setSessionStorage } from './safeSessionStorage';

describe('safeSessionStorage', () => {
  let mockStorage: Record<string, string> = {};
  let consoleSpy: MockInstance;
  let getItem: Mock<(key: string) => string | null>;
  let setItem: Mock<(key: string, value: string) => void>;
  let removeItem: Mock<(key: string) => void>;

  beforeEach(() => {
    mockStorage = {};
    consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    getItem = vi.fn((key: string) => mockStorage[key] || null);
    setItem = vi.fn((key: string, value: string) => {
      mockStorage[key] = value;
    });
    removeItem = vi.fn((key: string) => {
      delete mockStorage[key];
    });

    vi.stubGlobal('sessionStorage', {
      getItem,
      setItem,
      removeItem,
    });
  });

  describe('getSessionStorage', () => {
    test('ストレージから値を取得してパースする', () => {
      mockStorage['test-key'] = '{"name":"test","value":123}';

      const result = getSessionStorage('test-key');
      expect(result).toEqual({ name: 'test', value: 123 });
    });
  });

  describe('setSessionStorage', () => {
    test('値をシリアライズしてストレージに保存する', () => {
      const data = { name: 'test', value: 123 };
      setSessionStorage('test-key', data);

      expect(mockStorage['test-key']).toBe('{"name":"test","value":123}');
    });

    test('シリアライズに失敗した場合、保存しない', () => {
      interface CircularObj {
        name: string;
        self?: CircularObj;
      }
      const obj: CircularObj = { name: 'test' };
      obj.self = obj;

      setSessionStorage('test-key', obj);

      expect(setItem).not.toHaveBeenCalled();
    });
  });

  describe('removeSessionStorage', () => {
    test('ストレージから値を削除する', () => {
      mockStorage['test-key'] = 'some value';
      removeSessionStorage('test-key');

      expect(removeItem).toHaveBeenCalledWith('test-key');
      expect(mockStorage['test-key']).toBeUndefined();
    });
  });

  describe('ストレージアクセス拒否時の動作（Safari プライベートモードなど）', () => {
    beforeEach(() => {
      Object.defineProperty(globalThis, 'sessionStorage', {
        get: () => {
          throw new Error('Storage access denied');
        },
        configurable: true,
      });
    });

    test('getSessionStorage がアクセス拒否時にnullを返す', () => {
      const result = getSessionStorage('test-key');
      expect(result).toBeNull();
      expect(consoleSpy).toHaveBeenCalledWith('Failed to get item from storage (test-key):', expect.any(Error));
    });

    test('setSessionStorage がアクセス拒否時に例外を投げずにログを残す', () => {
      setSessionStorage('test-key', { name: 'test' });

      expect(consoleSpy).toHaveBeenCalledWith('Failed to set item to storage (test-key):', expect.any(Error));
    });

    test('removeSessionStorage がアクセス拒否時に例外を投げずにログを残す', () => {
      removeSessionStorage('test-key');

      expect(consoleSpy).toHaveBeenCalledWith('Failed to remove item from storage (test-key):', expect.any(Error));
    });
  });
});
