import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { PageScroll } from './PageScroll';

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
});

function scrollTo(y: number) {
  vi.stubGlobal('scrollY', y);
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
}

function isShown() {
  // hidden を除いて探さない。隠している間は visibility: hidden で読み上げの対象から外れ、見つからなくなるため
  const button = screen.getByRole('button', { hidden: true, name: 'ページトップへ' });
  const root = button.closest('[data-is-shown]');
  // 属性が無いときに false を返さない。属性名を変えたとき、「出さない」の検査が空振りで通るため
  if (!root) throw new Error('data-is-shown を持つ要素が見つからない');

  return root.getAttribute('data-is-shown') === 'true';
}

test('先頭の場合は出さない', () => {
  render(<PageScroll />);

  expect(isShown()).toBe(false);
});

test('読み進めている（下へスクロールしている）間は出さず、上へ戻した場合に出す', () => {
  render(<PageScroll />);

  scrollTo(600);
  expect(isShown()).toBe(false);

  scrollTo(500);
  expect(isShown()).toBe(true);

  scrollTo(700);
  expect(isShown()).toBe(false);
});

test('上へ戻しても、先頭から 120px 以内の場合は出さない', () => {
  render(<PageScroll />);
  scrollTo(300);

  scrollTo(100);

  expect(isShown()).toBe(false);
});

test('キーボードでボタンにフォーカスした場合、待たずにツールチップの文言を出す', () => {
  render(<PageScroll />);

  // フォーカスの前にキー操作を送る。ポインタ操作のあとのフォーカスは、React Aria がツールチップの合図にしない
  fireEvent.keyDown(document.body, { key: 'Tab' });
  act(() => screen.getByRole('button', { hidden: true, name: 'ページトップへ' }).focus());

  expect(screen.getByRole('tooltip', { hidden: true }).textContent).toBe('ページトップへ');
});

test.each([
  ['設定の', '即座に', true, 'instant'],
  ['設定でない', 'なめらかに', false, 'smooth'],
])('動きを減らす%s場合、ボタンを押すと先頭へ%s移動する', (_label, _speed, matches, behavior) => {
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches } as MediaQueryList));
  const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<PageScroll />);

  fireEvent.click(screen.getByRole('button', { hidden: true, name: 'ページトップへ' }));

  expect(scrollToSpy).toHaveBeenCalledOnce();
  expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior });
});

// タッチでは、押した瞬間に pointerenter が届く。押している最中にアイコンが動いて消えるのを防ぐ
test.each([
  ['マウスを載せた', 'mouse', 'true'],
  ['タッチで触れた', 'touch', 'false'],
])('%s場合、アイコンを動かす合図（data-floating）を %s で %s にする', (_label, pointerType, expected) => {
  render(<PageScroll />);
  const button = screen.getByRole('button', { hidden: true, name: 'ページトップへ' });

  fireEvent.pointerEnter(button, { pointerType });

  expect(button.getAttribute('data-floating')).toBe(expected);
});
