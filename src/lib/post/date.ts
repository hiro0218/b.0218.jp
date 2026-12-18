import { convertDateToSimpleFormat } from '@/lib/utils/date';

/** updated が date より後の時刻なら updated を返す。日ではなく時刻を比べ、実行環境のタイムゾーンで結果が変わらないようにする */
export const getModifiedDate = (date: string, updated?: string): string | undefined =>
  updated && new Date(updated) > new Date(date) ? updated : undefined;

/** updated が date より後の時刻なら updated を、そうでなければ date を返す */
export const getLastModifiedDate = (date: string, updated?: string): string => getModifiedDate(date, updated) ?? date;

export const getDateAndUpdatedToSimpleFormat = (date: string, updated?: string): { date: string; updated?: string } => {
  return {
    date: convertDateToSimpleFormat(new Date(date)),
    ...(updated && { updated: convertDateToSimpleFormat(new Date(updated)) }),
  };
};
