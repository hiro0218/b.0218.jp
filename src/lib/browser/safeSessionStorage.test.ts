import type { Mock, MockInstance } from 'vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getSessionStorage, removeSessionStorage, setSessionStorage } from './safeSessionStorage';

// isSSRモジュールをモック化
let mockIsSSR = false;
vi.mock('./isSSR', () => ({
  get isSSR() {
    return mockIsSSR;
  },
}));

describe('safeSessionStorage', () => {
  let mockStorage: Record<string, string> = {};
  let consoleSpy: MockInstance;
  let getItem: Mock<(key: string) => string | null>;
  let setItem: Mock<(key: string, value: string) => void>;
  let removeItem: Mock<(key: string) => void>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage = {};
    consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    getItem = vi.fn((key: string) => mockStorage[key] || null);
    setItem = vi.fn((key: string, value: string) => {
      mockStorage[key] = value;
    });
    removeItem = vi.fn((key: string) => {
      delete mockStorage[key];
    });

    Object.defineProperty(window, 'sessionStorage', {
      value: {
        getItem,
        setItem,
        removeItem,
        clear: vi.fn(() => {
          for (const key of Object.keys(mockStorage)) delete mockStorage[key];
        }),
      },
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getSessionStorage', () => {
    test('ストレージから値を取得してパースする', () => {
      mockStorage['test-key'] = '{"name":"test","value":123}';

      const result = getSessionStorage<{ name: string; value: number }>('test-key');
      expect(result).toEqual({ name: 'test', value: 123 });
      expect(getItem).toHaveBeenCalledWith('test-key');
    });

    test('キーが存在しない場合nullを返す', () => {
      const result = getSessionStorage('non-existent');
      expect(result).toBeNull();
    });

    test('無効なJSONの場合nullを返す', () => {
      mockStorage['test-key'] = 'invalid json';

      const result = getSessionStorage('test-key');
      expect(result).toBeNull();
    });

    test('sessionStorage.getItemがエラーを投げた場合nullを返す', () => {
      getItem.mockImplementation(() => {
        throw new Error('Storage error');
      });

      const result = getSessionStorage('test-key');
      expect(result).toBeNull();
      expect(consoleSpy).toHaveBeenCalledWith('Failed to get item from storage (test-key):', expect.any(Error));
    });
  });

  describe('setSessionStorage', () => {
    test('値をシリアライズしてストレージに保存する', () => {
      const data = { name: 'test', value: 123 };
      const result = setSessionStorage('test-key', data);

      expect(result).toBe(true);
      expect(setItem).toHaveBeenCalledWith('test-key', '{"name":"test","value":123}');
      expect(mockStorage['test-key']).toBe('{"name":"test","value":123}');
    });

    test('シリアライズに失敗した場合falseを返す', () => {
      interface CircularObj {
        name: string;
        self?: CircularObj;
      }
      const obj: CircularObj = { name: 'test' };
      obj.self = obj;

      const result = setSessionStorage('test-key', obj);
      expect(result).toBe(false);
      expect(setItem).not.toHaveBeenCalled();
    });

    test('sessionStorage.setItemがエラーを投げた場合falseを返す', () => {
      setItem.mockImplementation(() => {
        throw new Error('Storage quota exceeded');
      });

      const result = setSessionStorage('test-key', { name: 'test' });
      expect(result).toBe(false);
      expect(consoleSpy).toHaveBeenCalledWith('Failed to set item to storage (test-key):', expect.any(Error));
    });
  });

  describe('removeSessionStorage', () => {
    test('ストレージから値を削除する', () => {
      mockStorage['test-key'] = 'some value';
      const result = removeSessionStorage('test-key');

      expect(result).toBe(true);
      expect(removeItem).toHaveBeenCalledWith('test-key');
      expect(mockStorage['test-key']).toBeUndefined();
    });

    test('sessionStorage.removeItemがエラーを投げた場合falseを返す', () => {
      removeItem.mockImplementation(() => {
        throw new Error('Storage error');
      });

      const result = removeSessionStorage('test-key');
      expect(result).toBe(false);
      expect(consoleSpy).toHaveBeenCalledWith('Failed to remove item from storage (test-key):', expect.any(Error));
    });
  });

  describe('ストレージアクセス拒否時の動作（Safari プライベートモードなど）', () => {
    beforeEach(() => {
      Object.defineProperty(window, 'sessionStorage', {
        get: () => {
          throw new Error('Storage access denied');
        },
        configurable: true,
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test('getSessionStorage がアクセス拒否時にnullを返す', () => {
      const result = getSessionStorage('test-key');
      expect(result).toBeNull();
      expect(consoleSpy).toHaveBeenCalledWith('Failed to get item from storage (test-key):', expect.any(Error));
    });

    test('setSessionStorage がアクセス拒否時にfalseを返す', () => {
      const result = setSessionStorage('test-key', { name: 'test' });
      expect(result).toBe(false);
      expect(consoleSpy).toHaveBeenCalledWith('Failed to set item to storage (test-key):', expect.any(Error));
    });

    test('removeSessionStorage がアクセス拒否時にfalseを返す', () => {
      const result = removeSessionStorage('test-key');
      expect(result).toBe(false);
      expect(consoleSpy).toHaveBeenCalledWith('Failed to remove item from storage (test-key):', expect.any(Error));
    });
  });

  describe('サーバーサイドでの動作', () => {
    beforeEach(() => {
      mockIsSSR = true;
    });

    afterEach(() => {
      mockIsSSR = false;
    });

    test('getSessionStorage がサーバーサイドでnullを返す', () => {
      const result = getSessionStorage('test-key');
      expect(result).toBeNull();
      expect(consoleSpy).not.toHaveBeenCalled();
    });

    test('setSessionStorage がサーバーサイドでfalseを返す', () => {
      const result = setSessionStorage('test-key', { name: 'test' });
      expect(result).toBe(false);
      expect(consoleSpy).not.toHaveBeenCalled();
    });

    test('removeSessionStorage がサーバーサイドでfalseを返す', () => {
      const result = removeSessionStorage('test-key');
      expect(result).toBe(false);
      expect(consoleSpy).not.toHaveBeenCalled();
    });
  });
});
