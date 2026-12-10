/** タブを閉じても残す値（この端末に保存する設定・履歴）に使う */

import { readStorage, writeStorage } from '@/lib/browser/storage';

export const getLocalStorage = (key: string): unknown => readStorage(() => localStorage, key);

export const setLocalStorage = <T>(key: string, value: T): boolean => writeStorage(() => localStorage, key, value);
