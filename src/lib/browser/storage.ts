import { safeJsonParse, safeJsonStringify } from '@/lib/utils/json';

// storage を値で受け取らず、取り出す関数で受け取る。Safari のプライベートモードなどでは、
// localStorage / sessionStorage を参照しただけで例外になるため、参照も try の中で行う
type GetStorage = () => Storage;

/** @returns 失敗時・サーバーサイド・ストレージアクセス拒否時は null */
export function readStorage(getStorage: GetStorage, key: string): unknown {
  let stored: string | null;
  try {
    stored = getStorage().getItem(key);
  } catch (error) {
    console.error(`Failed to get item from storage (${key}):`, error);
    return null;
  }

  return safeJsonParse(stored);
}

export function writeStorage(getStorage: GetStorage, key: string, value: unknown): void {
  const serialized = safeJsonStringify(value);
  if (!serialized) return;

  try {
    getStorage().setItem(key, serialized);
  } catch (error) {
    console.error(`Failed to set item to storage (${key}):`, error);
  }
}

export function removeStorage(getStorage: GetStorage, key: string): void {
  try {
    getStorage().removeItem(key);
  } catch (error) {
    console.error(`Failed to remove item from storage (${key}):`, error);
  }
}
