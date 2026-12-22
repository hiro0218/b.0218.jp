import {
  convertDateToSimpleFormat,
  convertToISO8601WithTimezone,
  getLastModifiedDate,
  getModifiedDate,
  isSameDay,
} from './date';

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
});
