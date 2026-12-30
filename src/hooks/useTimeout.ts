import { useEffect, useRef } from 'react';

export function useTimeout() {
  const timeoutIdRef = useRef<number | undefined>(undefined);

  const cancel = () => window.clearTimeout(timeoutIdRef.current);

  const schedule = (callback: () => void, delay: number) => {
    cancel();
    timeoutIdRef.current = window.setTimeout(callback, delay);
  };

  // cleanup に cancel を渡して依存に入れない。cancel は描画ごとに作り直されうるため、描画のたびに待機中のタイマーを消す
  useEffect(() => () => window.clearTimeout(timeoutIdRef.current), []);

  return { schedule, cancel };
}
