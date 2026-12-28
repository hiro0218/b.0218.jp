import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { PostDate } from '@/components/Page/_shared/Date';

afterEach(() => {
  cleanup();
});

describe('PostDate', () => {
  it('更新日が公開日より後の場合、更新日を併記する', () => {
    render(<PostDate date="2015/12/24" updated="2015/12/25" />);

    expect(screen.getByText('2015/12/25')).toBeDefined();
  });

  it('表示用の日付を受けた場合、time 要素の dateTime を YYYY-MM-DD にする', () => {
    render(<PostDate date="2015/12/24" updated="2015/12/25" />);

    expect(screen.getByText('2015/12/24').getAttribute('datetime')).toBe('2015-12-24');
    expect(screen.getByText('2015/12/25').getAttribute('datetime')).toBe('2015-12-25');
  });

  it('更新日を併記する場合、「更新:」のラベルを支援技術から隠さない', () => {
    render(<PostDate date="2015/12/24" updated="2015/12/25" />);

    expect(screen.getByText('更新:').closest('[aria-hidden="true"]')).toBeNull();
  });

  it.each([
    ['公開日より前', '2015/12/24', '2015/12/21'],
    ['公開日と同じ', '2015/12/24', '2015/12/24'],
    ['公開日と同じ日の後の時刻', '2015-12-24T10:00:00', '2015-12-24T23:00:00'],
  ])('更新日が%sの場合、公開日だけを出す', (_, date, updated) => {
    const { container } = render(<PostDate date={date} updated={updated} />);

    expect(container.textContent).toBe(date);
  });
});
