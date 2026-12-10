import { describe, expect, it } from 'vitest';
import { selectPostsWithoutImages } from './screenshot-generator';

describe('selectPostsWithoutImages', () => {
  it('既存画像がない記事のみを返すこと', () => {
    const posts = [{ slug: 'a' }, { slug: 'b' }];
    const result = selectPostsWithoutImages(posts, ['a.jpg'], 'jpg');

    expect(result).toEqual([{ slug: 'b' }]);
  });
});
