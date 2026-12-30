import { describe, expect, it } from 'vitest';
import { SITE_URL } from '@/constants';
import { tagFeedPermalink, tagPath, tagPermalink } from './navigation';

describe('tagPath', () => {
  it('スペースを含む表示名を URL エンコードしてパスを作る', () => {
    expect(tagPath('Web Components')).toBe('/tags/Web%20Components');
  });

  it('2 ページ目以降の場合、ページ番号を付けたパスを返す', () => {
    expect(tagPath('typescript', 2)).toBe('/tags/typescript/2');
  });

  it('1 ページ目の場合、ページ番号を付けないパスを返す', () => {
    expect(tagPath('typescript', 1)).toBe('/tags/typescript');
  });
});

describe('tagPermalink', () => {
  it('タグページの絶対 URL を作る', () => {
    expect(tagPermalink('C++')).toBe(`${SITE_URL}/tags/C%2B%2B`);
  });

  it('2 ページ目以降の場合、ページ番号を付けた絶対 URL を返す', () => {
    expect(tagPermalink('C++', 2)).toBe(`${SITE_URL}/tags/C%2B%2B/2`);
  });
});

describe('tagFeedPermalink', () => {
  it('タグ RSS の絶対 URL を作る', () => {
    expect(tagFeedPermalink('C++')).toBe(`${SITE_URL}/tags/C%2B%2B/feed.xml`);
  });
});
