import { getDateAndUpdatedToSimpleFormat } from './date';

describe('getDateAndUpdatedToSimpleFormat', () => {
  it('日付として解釈できない文字列の場合、Invalid Date を返す', () => {
    const date = 'invalid-date';
    const updated = 'invalid-updated';
    const result = getDateAndUpdatedToSimpleFormat(date, updated);
    expect(result.date).toBe('Invalid Date');
    expect(result.updated).toBe('Invalid Date');
  });
});
