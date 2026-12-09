/**
 * bundle import された JSON を、初回の呼び出しで 1 度だけ検証してキャッシュする getter を返す。
 * 検証失敗時は throw し、SSG ビルドを止めて build artifact の不整合を表面化させる。
 */
export function createEagerSource<T>(data: unknown, validate: (value: unknown) => value is T, label: string): () => T {
  let cached: T | undefined;

  return () => {
    if (cached !== undefined) return cached;
    if (!validate(data)) throw new Error(`[dist/${label}] Invalid data`);
    cached = data;
    return cached;
  };
}
