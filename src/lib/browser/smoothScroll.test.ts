import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import initializeSmoothScroll from './smoothScroll';

describe('initializeSmoothScroll', () => {
  let cleanup: (() => void) | undefined;

  beforeEach(() => {
    document.body.innerHTML = '';
    // 実際の scrollIntoView と matchMedia に任せない。スクロールの有無と、動きを減らす設定をテストが決めるため
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false } as MediaQueryList));
  });

  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
  });

  const clickLink = (init?: MouseEventInit) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    screen.getByRole('link').dispatchEvent(event);
    return event;
  };

  const runImmediately = (task: () => void) => task();

  it('mokuji.js v5 形式の URL-encoded id にそのままヒットするアンカーを解決する', () => {
    document.body.innerHTML = `
      <a id="link" href="#%E8%83%8C%E6%99%AF">背景</a>
      <h2 id="%E8%83%8C%E6%99%AF">背景</h2>
    `;
    const heading = document.getElementById('%E8%83%8C%E6%99%AF') as HTMLElement;
    const scrollSpy = vi.spyOn(heading, 'scrollIntoView').mockImplementation(() => {});

    cleanup = initializeSmoothScroll(runImmediately);
    const event = clickLink();

    expect(event.defaultPrevented).toBe(true);
    expect(scrollSpy).toHaveBeenCalledOnce();
  });

  it('id がデコード済み形式の場合、フォールバックで解決する', () => {
    document.body.innerHTML = `
      <a id="link" href="#%E8%83%8C%E6%99%AF">背景</a>
      <h2 id="背景">背景</h2>
    `;
    const heading = document.getElementById('背景') as HTMLElement;
    const scrollSpy = vi.spyOn(heading, 'scrollIntoView').mockImplementation(() => {});

    cleanup = initializeSmoothScroll(runImmediately);
    const event = clickLink();

    expect(event.defaultPrevented).toBe(true);
    expect(scrollSpy).toHaveBeenCalledOnce();
  });

  it('#top の場合は documentElement にスクロールする', () => {
    document.body.innerHTML = `<a id="link" href="#top">Top</a>`;
    const scrollSpy = vi.spyOn(document.documentElement, 'scrollIntoView').mockImplementation(() => {});

    cleanup = initializeSmoothScroll(runImmediately);
    const event = clickLink();

    expect(event.defaultPrevented).toBe(true);
    expect(scrollSpy).toHaveBeenCalledOnce();
  });

  it('URL を更新したあとの処理を預ける仲介を渡した場合、預けた処理が実行されるまでスクロールしない', () => {
    document.body.innerHTML = `
      <a id="link" href="#section">Section</a>
      <h2 id="section">Section</h2>
    `;
    const heading = document.getElementById('section') as HTMLElement;
    const scrollSpy = vi.spyOn(heading, 'scrollIntoView').mockImplementation(() => {});
    const pushStateSpy = vi.spyOn(history, 'pushState');
    const runAfterUrlUpdate = vi.fn();

    cleanup = initializeSmoothScroll(runAfterUrlUpdate);
    clickLink();

    expect(pushStateSpy).toHaveBeenCalledWith({}, '', '#section');
    expect(runAfterUrlUpdate).toHaveBeenCalledOnce();
    expect(scrollSpy).not.toHaveBeenCalled();

    runAfterUrlUpdate.mock.calls[0][0]();

    expect(scrollSpy).toHaveBeenCalledOnce();
  });

  it('#top の場合は URL を更新せず、預けずにすぐスクロールする', () => {
    document.body.innerHTML = `<a id="link" href="#top">Top</a>`;
    const scrollSpy = vi.spyOn(document.documentElement, 'scrollIntoView').mockImplementation(() => {});
    const pushStateSpy = vi.spyOn(history, 'pushState');
    const runAfterUrlUpdate = vi.fn();

    cleanup = initializeSmoothScroll(runAfterUrlUpdate);
    clickLink();

    expect(pushStateSpy).not.toHaveBeenCalled();
    expect(runAfterUrlUpdate).not.toHaveBeenCalled();
    expect(scrollSpy).toHaveBeenCalledOnce();
  });

  it('動きを減らす設定の場合は instant、そうでない場合は smooth でスクロールする', () => {
    document.body.innerHTML = `
      <a id="link" href="#section">Section</a>
      <h2 id="section">Section</h2>
    `;
    const heading = document.getElementById('section') as HTMLElement;
    const scrollSpy = vi.spyOn(heading, 'scrollIntoView').mockImplementation(() => {});

    cleanup = initializeSmoothScroll(runImmediately);
    clickLink();
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true } as MediaQueryList));
    clickLink();

    expect(scrollSpy.mock.calls).toEqual([[{ behavior: 'smooth' }], [{ behavior: 'instant' }]]);
  });

  it.each([
    ['Cmd', { metaKey: true }],
    ['Ctrl', { ctrlKey: true }],
    ['Shift', { shiftKey: true }],
    ['Alt', { altKey: true }],
    ['中ボタン', { button: 1 }],
  ])('%s を伴うクリックの場合、ブラウザの動作に任せる', (_, init) => {
    document.body.innerHTML = `
      <a id="link" href="#section">Section</a>
      <h2 id="section">Section</h2>
    `;
    const pushStateSpy = vi.spyOn(history, 'pushState');

    cleanup = initializeSmoothScroll(runImmediately);
    const event = clickLink(init);

    expect(event.defaultPrevented).toBe(false);
    expect(pushStateSpy).not.toHaveBeenCalled();
  });

  it('target="_blank" のリンクの場合、ブラウザの動作に任せる', () => {
    document.body.innerHTML = `
      <a id="link" href="#section" target="_blank">Section</a>
      <h2 id="section">Section</h2>
    `;

    cleanup = initializeSmoothScroll(runImmediately);
    const event = clickLink();

    expect(event.defaultPrevented).toBe(false);
  });

  it('存在しない id の場合は preventDefault しない', () => {
    document.body.innerHTML = `<a id="link" href="#nonexistent">Missing</a>`;

    cleanup = initializeSmoothScroll(runImmediately);
    const event = clickLink();

    expect(event.defaultPrevented).toBe(false);
  });
});
