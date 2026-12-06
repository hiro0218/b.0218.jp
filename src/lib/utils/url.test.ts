import { SITE_URL } from '@/constants';

import { convertPostSlugToPath, getOgpImage, getPermalink } from './url';

describe('convertPostSlugToPath', () => {
  it('slug を渡した場合、記事のパスを返す', () => {
    const slug = 'example-post';
    const expectedOutput = `/${slug}.html`;
    expect(convertPostSlugToPath(slug)).toBe(expectedOutput);
  });
});

describe('getPermalink', () => {
  it('slug を渡した場合、記事のパーマリンクを返す', () => {
    const slug = 'example-post';
    const expectedOutput = `${SITE_URL}/${slug}.html`;
    expect(getPermalink(slug)).toBe(expectedOutput);
  });
});

describe('getOgpImage', () => {
  it('slug を渡した場合、OGP 画像の URL を返す', () => {
    const slug = 'example-post';
    const expectedOutput = `${SITE_URL}/images/ogp/${slug}.jpg`;
    expect(getOgpImage(slug)).toBe(expectedOutput);
  });
});
