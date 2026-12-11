/** パースに失敗したとき、および value が空のときは null を返す */
export const safeJsonParse = (value: string | null): unknown => {
  if (!value) return null;

  try {
    return JSON.parse(value);
  } catch (error) {
    console.error('Failed to parse JSON:', error);
    return null;
  }
};

export const safeJsonStringify = <T>(value: T): string | null => {
  try {
    // undefined, function, symbol は JSON.stringify が undefined を返す
    return JSON.stringify(value) ?? null;
  } catch (error) {
    console.error('Failed to stringify JSON:', error);
    return null;
  }
};
