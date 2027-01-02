/** Safari プライベートモードなどストレージアクセス拒否環境では、読み取りは null を返し、書き込みと削除は何もしない */

import { readStorage, removeStorage, writeStorage } from '@/lib/browser/storage';

export const getSessionStorage = (key: string): unknown => readStorage(() => sessionStorage, key);

export const setSessionStorage = <T>(key: string, value: T): void => writeStorage(() => sessionStorage, key, value);

export const removeSessionStorage = (key: string): void => removeStorage(() => sessionStorage, key);
