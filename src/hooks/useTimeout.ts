'use client';

import { useEffect, useRef } from 'react';

interface UseTimeoutReturn {
  schedule: (callback: () => void, delay: number) => void;
  cancel: () => void;
}

/**
 * setTimeout を管理します。
 */
export function useTimeout(): UseTimeoutReturn {
  const timeoutIdRef = useRef<number | null>(null);

  const cancel = () => {
    if (timeoutIdRef.current !== null) {
      window.clearTimeout(timeoutIdRef.current);
      timeoutIdRef.current = null;
    }
  };

  const schedule = (callback: () => void, delay: number) => {
    if (timeoutIdRef.current !== null) {
      window.clearTimeout(timeoutIdRef.current);
    }
    timeoutIdRef.current = window.setTimeout(() => {
      timeoutIdRef.current = null;
      callback();
    }, delay);
  };

  // cleanup に cancel を渡して依存に入れない。cancel は描画ごとに作り直されうるため、描画のたびに待機中のタイマーを消す
  useEffect(
    () => () => {
      if (timeoutIdRef.current !== null) window.clearTimeout(timeoutIdRef.current);
    },
    [],
  );

  return { schedule, cancel };
}
