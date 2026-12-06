import { styleText } from 'node:util';
import { error, info, warn } from './logger';

describe('ログを出力する関数', () => {
  it('error の場合、error の接頭辞を付けて console.error に出力する', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const message = 'This is an error message';
    error(message);
    expect(consoleErrorSpy).toHaveBeenCalledWith(`${styleText('red', 'error')} -`, message);
    consoleErrorSpy.mockRestore();
  });

  it('warn の場合、warn の接頭辞を付けて console.warn に出力する', () => {
    const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const message = 'This is a warning message';
    warn(message);
    expect(consoleWarnSpy).toHaveBeenCalledWith(`${styleText('yellow', 'warn')}  -`, message);
    consoleWarnSpy.mockRestore();
  });

  it('info の場合、info の接頭辞を付けて console.log に出力する', () => {
    const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const message = 'This is an info message';
    info(message);
    expect(consoleLogSpy).toHaveBeenCalledWith(`${styleText('cyan', 'info')}  -`, message);
    consoleLogSpy.mockRestore();
  });
});
