/** Safari プライベートモードなどストレージアクセス拒否環境ではすべての関数が false/null を返す */

import { readStorage, removeStorage, writeStorage } from '@/lib/browser/storage';

export const getSessionStorage = (key: string): unknown => readStorage(() => sessionStorage, key);

export const setSessionStorage = <T>(key: string, value: T): boolean => writeStorage(() => sessionStorage, key, value);

export const removeSessionStorage = (key: string): boolean => removeStorage(() => sessionStorage, key);
