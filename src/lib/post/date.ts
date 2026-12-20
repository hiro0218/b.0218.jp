import { convertDateToSimpleFormat } from '@/lib/utils/date';

export const getDateAndUpdatedToSimpleFormat = (date: string, updated?: string): { date: string; updated?: string } => {
  return {
    date: convertDateToSimpleFormat(new Date(date)),
    ...(updated && { updated: convertDateToSimpleFormat(new Date(updated)) }),
  };
};
