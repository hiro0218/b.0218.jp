import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { IconLink } from './IconLink';

test('as="externalLink" の場合、新しいタブで開くための rel と target を付ける', () => {
  render(
    <IconLink aria-label="X で共有" as="externalLink" href="https://x.com/intent/tweet">
      icon
    </IconLink>,
  );

  const link = screen.getByRole('link', { name: 'X で共有' });
  expect(link.getAttribute('href')).toBe('https://x.com/intent/tweet');
  expect(link.getAttribute('rel')).toBe('noreferrer');
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.hasAttribute('as')).toBe(false);
});

test.each([
  [
    'link',
    <IconLink aria-label="共有" as="link" href="/a" key="link" tooltip="X で共有する">
      icon
    </IconLink>,
  ],
  [
    'externalLink',
    <IconLink aria-label="共有" as="externalLink" href="https://example.com" key="externalLink" tooltip="X で共有する">
      icon
    </IconLink>,
  ],
])('%s で tooltip を指定した場合、キーボードで焦点を当てると、待たずに tooltip の文言を出す', (_name, element) => {
  render(element);

  // フォーカスの前にキー操作を送る。ポインタ操作のあとのフォーカスは、React Aria が tooltip の合図にしない
  fireEvent.keyDown(document.body, { key: 'Tab' });
  act(() => screen.getByLabelText('共有').focus());

  expect(screen.getByRole('tooltip').textContent).toBe('X で共有する');
});
