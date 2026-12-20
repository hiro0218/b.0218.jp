import { convertDateToSimpleFormat } from '@/lib/utils/date';
import { getDateAndUpdatedToSimpleFormat } from './date';

describe('getDateAndUpdatedToSimpleFormat', () => {
  it('date だけを渡した場合、date を簡易形式に変換し、updated を undefined にする', () => {
    const date = '2023-10-01T00:00:00Z';
    const expectedDate = convertDateToSimpleFormat(new Date(date));
    const result = getDateAndUpdatedToSimpleFormat(date);
    expect(result.date).toBe(expectedDate);
    expect(result.updated).toBeUndefined();
  });

  it('date と updated を渡した場合、両方を簡易形式に変換する', () => {
    const date = '2023-10-01T00:00:00Z';
    const updated = '2023-10-02T00:00:00Z';
    const expectedDate = convertDateToSimpleFormat(new Date(date));
    const expectedUpdated = convertDateToSimpleFormat(new Date(updated));
    const result = getDateAndUpdatedToSimpleFormat(date, updated);
    expect(result.date).toBe(expectedDate);
    expect(result.updated).toBe(expectedUpdated);
  });

  it('日付として解釈できない文字列の場合、Invalid Date を返す', () => {
    const date = 'invalid-date';
    const updated = 'invalid-updated';
    const result = getDateAndUpdatedToSimpleFormat(date, updated);
    expect(result.date).toBe('Invalid Date');
    expect(result.updated).toBe('Invalid Date');
  });
});
