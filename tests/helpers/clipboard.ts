import { vi } from 'vitest';

export function mockClipboard(writeText: (text: string) => Promise<void>) {
  const clipboard = { writeText: vi.fn(writeText) };

  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: clipboard,
  });

  return clipboard;
}

// Reflect.deleteProperty で消さない。clipboard は Navigator.prototype の getter なので、navigator から消しても残るため
export function hideClipboard() {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
}
