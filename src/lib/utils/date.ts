const isInvalidDate = (date: Date): boolean => Number.isNaN(date.getTime());

/** タイムゾーン付き日時のパターン（+HH:MMまたはZを含む） */
const TIMEZONE_PATTERN = /[+Z]/;

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

/** ローカル時刻の年・月・日を、ゼロ埋めした文字列で返す */
const getDateParts = (date: Date): [string, string, string] => [
  String(date.getFullYear()),
  String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0'),
];

export const convertDateToSimpleFormat = (date: Date): string => {
  if (isInvalidDate(date)) {
    return 'Invalid Date';
  }

  /** toLocaleDateString は使わない。パフォーマンスコストが高い場合があるため */
  return getDateParts(date).join('/');
};

/** 表示用の日付（YYYY/MM/DD）を、time 要素の datetime 属性に使える YYYY-MM-DD にする。ISO 8601 の値はそのまま返す */
export const toDateTimeAttribute = (date: string): string => date.replaceAll('/', '-');

export const isSameDay = (dateA: Date, dateB: Date): boolean => {
  if (isInvalidDate(dateA) || isInvalidDate(dateB)) {
    return false;
  }

  /** toLocaleDateString は使わない。パフォーマンスコストが高い場合があるため */
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
};

/**
 * 日付文字列をISO 8601形式（タイムゾーン付き）に変換
 * @param dateString - 日付文字列（例: "2025-12-13" または "2025-12-13T10:30:00"）
 * @param timezone - タイムゾーンオフセット（デフォルト: "+09:00" JST）
 * @returns ISO 8601形式の日時文字列（例: "2025-12-13T00:00:00+09:00"）
 */
export const convertToISO8601WithTimezone = (dateString: string, timezone = '+09:00'): string => {
  if (TIMEZONE_PATTERN.test(dateString)) {
    return dateString;
  }

  if (DATE_ONLY_PATTERN.test(dateString)) {
    return `${dateString}T00:00:00${timezone}`;
  }

  if (DATETIME_PATTERN.test(dateString)) {
    return `${dateString}${timezone}`;
  }

  const date = new Date(dateString);
  if (isInvalidDate(date)) {
    return dateString;
  }

  return `${getDateParts(date).join('-')}T00:00:00${timezone}`;
};

/** updated が date より後の時刻なら updated を返す。日ではなく時刻を比べ、実行環境のタイムゾーンで結果が変わらないようにする */
export const getModifiedDate = (date: string, updated?: string): string | undefined =>
  updated && new Date(updated) > new Date(date) ? updated : undefined;

/** updated が date より後の時刻なら updated を、そうでなければ date を返す */
export const getLastModifiedDate = (date: string, updated?: string): string => getModifiedDate(date, updated) ?? date;
