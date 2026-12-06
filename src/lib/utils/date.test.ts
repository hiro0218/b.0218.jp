import { convertDateToSimpleFormat, convertToISO8601WithTimezone, isSameDay } from './date';

describe('日付の関数', () => {
  describe('convertDateToSimpleFormat', () => {
    it('yyyy-mm-ddThh:mm:ss 形式の日時の場合、yyyy/mm/dd に変換する', () => {
      const date = new Date('2022-01-01T10:30:00');
      expect(convertDateToSimpleFormat(date)).toBe('2022/01/01');
    });
  });

  describe('isSameDay', () => {
    it('2 つの日時が同じ日の場合、true を返す', () => {
      const dateA = new Date('2022-01-01T10:30:00');
      const dateB = new Date('2022-01-01T22:30:00');
      expect(isSameDay(dateA, dateB)).toBe(true);
    });

    it('一方の日時が不正な場合、false を返す', () => {
      const dateA = new Date('2022-01-01T10:30:00');
      const dateB = new Date('invalid date');
      expect(isSameDay(dateA, dateB)).toBe(false);
    });

    it('2 つの日時が異なる日の場合、false を返す', () => {
      const dateA = new Date('2022-01-01T10:30:00');
      const dateB = new Date('2022-01-02T22:30:00');
      expect(isSameDay(dateA, dateB)).toBe(false);
    });
  });

  describe('convertToISO8601WithTimezone', () => {
    it('日付だけの文字列の場合、タイムゾーン付きの ISO 8601 に変換する', () => {
      expect(convertToISO8601WithTimezone('2025-12-13')).toBe('2025-12-13T00:00:00+09:00');
    });

    it('日時の文字列の場合、タイムゾーン付きの ISO 8601 に変換する', () => {
      expect(convertToISO8601WithTimezone('2025-12-13T10:30:00')).toBe('2025-12-13T10:30:00+09:00');
    });

    it('タイムゾーンを含む場合、そのまま返す', () => {
      expect(convertToISO8601WithTimezone('2025-12-13T10:30:00+09:00')).toBe('2025-12-13T10:30:00+09:00');
      expect(convertToISO8601WithTimezone('2025-12-13T10:30:00Z')).toBe('2025-12-13T10:30:00Z');
    });

    it('タイムゾーンを指定した場合、そのタイムゾーンを使う', () => {
      expect(convertToISO8601WithTimezone('2025-12-13', '-05:00')).toBe('2025-12-13T00:00:00-05:00');
    });

    it('日付として解釈できない文字列の場合、そのまま返す', () => {
      expect(convertToISO8601WithTimezone('invalid-date')).toBe('invalid-date');
    });
  });
});
