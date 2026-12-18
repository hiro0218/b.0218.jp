import { convertDateToSimpleFormat } from '@/lib/utils/date';
import { getDateAndUpdatedToSimpleFormat, getLastModifiedDate, getModifiedDate } from './date';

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

describe('getModifiedDate', () => {
  it.each([
    ['後の日', '2024-01-01T10:00:00.000Z', '2024-01-02T09:00:00.000Z'],
    ['UTC では同じ日の後の時刻', '2024-01-01T12:00:00.000Z', '2024-01-01T23:00:00.000Z'],
    ['日本時間では同じ日の後の時刻', '2024-01-01T23:00:00.000Z', '2024-01-02T01:00:00.000Z'],
  ])('updated が date より%sの場合、updated を返す', (_, date, updated) => {
    expect(getModifiedDate(date, updated)).toBe(updated);
  });

  it.each([
    ['無い', undefined],
    ['date より前の日の', '2023-12-31T10:00:00.000Z'],
    ['date と同じ日の前の時刻の', '2024-01-01T09:00:00.000Z'],
    ['date と同じ時刻の', '2024-01-01T10:00:00.000Z'],
    ['日付として解釈できない', 'invalid-updated'],
  ])('updated が%s場合、undefined を返す', (_, updated) => {
    expect(getModifiedDate('2024-01-01T10:00:00.000Z', updated)).toBeUndefined();
  });
});

describe('getLastModifiedDate', () => {
  it('updated が date より後の場合、updated を返す', () => {
    expect(getLastModifiedDate('2024-01-01T10:00:00.000Z', '2024-01-02T09:00:00.000Z')).toBe(
      '2024-01-02T09:00:00.000Z',
    );
  });

  it.each([
    ['無い', undefined],
    ['date より前の', '2023-12-31T10:00:00.000Z'],
  ])('updated が%s場合、date を返す', (_, updated) => {
    expect(getLastModifiedDate('2024-01-01T10:00:00.000Z', updated)).toBe('2024-01-01T10:00:00.000Z');
  });
});
