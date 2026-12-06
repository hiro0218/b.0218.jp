import { describe, expect, it } from 'vitest';
import { isAgentFile } from './utils';

describe('isAgentFile', () => {
  it('CLAUDE.md の場合、true を返す', () => {
    expect(isAgentFile('CLAUDE.md')).toBe(true);
  });

  it('AGENTS.md の場合、true を返す', () => {
    expect(isAgentFile('AGENTS.md')).toBe(true);
  });

  it('大文字と小文字が異なる場合も、true を返す', () => {
    expect(isAgentFile('claude.md')).toBe(true);
    expect(isAgentFile('Agents.MD')).toBe(true);
  });

  it('通常のページの場合、false を返す', () => {
    expect(isAgentFile('about.md')).toBe(false);
    expect(isAgentFile('privacy.md')).toBe(false);
  });
});
