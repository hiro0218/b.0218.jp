import { describe, expect, it } from 'vitest';
import type { RawPost } from './raw';
import { isListed } from './visibility';

const baseRaw: RawPost = {
  slug: 'x',
  markdown: '',
  title: 'x',
  date: '2025-01-01T00:00:00.000Z',
  tags: [],
};

describe('isListed', () => {
  it('現在より過去の投稿は一覧に載せる', () => {
    const ctx = { now: new Date('2025-06-01'), isContentPreview: false };
    expect(isListed(baseRaw, ctx)).toBe(true);
  });

  it('現在より未来の投稿は一覧に載せない', () => {
    const future = { ...baseRaw, date: '2026-01-01T00:00:00.000Z' };
    const ctx = { now: new Date('2025-06-01'), isContentPreview: false };
    expect(isListed(future, ctx)).toBe(false);
  });

  it('preview モードでは未来の投稿も一覧に載せる', () => {
    const future = { ...baseRaw, date: '2026-01-01T00:00:00.000Z' };
    const ctx = { now: new Date('2025-06-01'), isContentPreview: true };
    expect(isListed(future, ctx)).toBe(true);
  });

  it('現在と同時刻の投稿は一覧に載せる', () => {
    const ctx = { now: new Date('2025-01-01T00:00:00.000Z'), isContentPreview: false };
    expect(isListed(baseRaw, ctx)).toBe(true);
  });
});
