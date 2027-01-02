import { styleText } from 'node:util';
import { error, info, warn } from './logger';

describe('ログを出力する関数', () => {
  it.each([
    { name: 'error', log: error, method: 'error', prefix: `${styleText('red', 'error')} -` },
    { name: 'warn', log: warn, method: 'warn', prefix: `${styleText('yellow', 'warn')}  -` },
    { name: 'info', log: info, method: 'log', prefix: `${styleText('cyan', 'info')}  -` },
  ] as const)('$name の場合、$name の接頭辞を付けて console.$method に出力する', ({ log, method, prefix }) => {
    const spy = vi.spyOn(console, method).mockImplementation(() => {});
    const message = 'message';
    log(message);
    expect(spy).toHaveBeenCalledWith(prefix, message);
  });
});
