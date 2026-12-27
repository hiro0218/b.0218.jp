import type { ListItem } from 'schema-dts';

import type { Activities, Post } from '@/types/source';

import {
  getDescriptionText,
  getActivitiesStructured,
  getBlogPostingImage,
  getBlogPostingStructured,
  getBreadcrumbStructured,
  getOrganizationStructured,
} from './json-ld';

vi.mock('@/lib/tag/routing', () => ({
  getRoutableTags: () => [{ name: 'routable', count: 3 }],
}));

const createPost = (tags: string[]): Post => ({
  slug: 'example',
  title: 'Example',
  date: '2025-01-01T00:00:00.000Z',
  content: '<p>本文</p>',
  tags,
});

describe('getDescriptionText', () => {
  it('本文に数字と記号がある場合、残して返す', () => {
    expect(getDescriptionText('<p>2025年12月の #1 は ES2024 の * 演算子</p>')).toBe(
      '2025年12月の #1 は ES2024 の * 演算子',
    );
  });

  it('本文に絵文字がある場合、取り除いて返す', () => {
    expect(getDescriptionText('<p>公開🎉した👨‍👩‍👧家族🇯🇵の旗👍🏽</p>')).toBe('公開した家族の旗');
  });

  it('番号の絵文字と前後の改行がある場合、数字だけを残して返す', () => {
    expect(getDescriptionText('\n<p> 手順1️⃣ </p>\n')).toBe('手順1');
  });

  it('本文に文字参照がある場合、元の文字に戻して返す', () => {
    expect(getDescriptionText('<p>R&#x26;B と &#x3C;div> の話</p>')).toBe('R&B と <div> の話');
  });

  it('本文に埋め込みの JSON がある場合、含めずに返す', () => {
    expect(
      getDescriptionText(
        '<p>前</p><script class="link-preview" type="application/json">{"type":"link-preview"}</script><p>後</p>',
      ),
    ).toBe('前後');
  });

  it('本文に注意枠がある場合、枠の中の文章を含めて返す', () => {
    const alert = '{"type":"alert","data":{"type":"note","text":"<p>注意</p>"}}';

    expect(
      getDescriptionText(`<p>前</p><script class="gfm-alert" type="application/json">${alert}</script><p>後</p>`),
    ).toBe('前注意後');
  });

  it('本文に iframe がある場合、属性と代替テキストを含めずに返す', () => {
    expect(
      getDescriptionText(
        '<iframe srcdoc="<style>body { margin: 0; }</style>">代替 <a href="#">Pen</a></iframe><p>本文</p>',
      ),
    ).toBe('本文');
  });

  it('上限の位置にサロゲートペアがある場合、文字を分けずに切って返す', () => {
    expect(getDescriptionText(`<p>${'あ'.repeat(159)}𠮷い</p>`)).toBe(`${'あ'.repeat(159)}𠮷`);
  });
});

describe('getBreadcrumbStructured', () => {
  const crumbsOf = (tags: string[]) =>
    (getBreadcrumbStructured(createPost(tags)).itemListElement as ListItem[]).map(({ name, item }) => ({ name, item }));

  it('先頭のタグにタグ別ページがある場合、そのタグを中間の階層にする', () => {
    expect(crumbsOf(['routable', 'other']).slice(1)).toEqual([
      { name: 'routable', item: 'https://b.0218.jp/tags/routable' },
      { name: 'Example', item: undefined },
    ]);
  });

  it('先頭のタグにタグ別ページが無い場合、ページのある次のタグを中間の階層にする', () => {
    expect(crumbsOf(['few', 'routable']).slice(1)).toEqual([
      { name: 'routable', item: 'https://b.0218.jp/tags/routable' },
      { name: 'Example', item: undefined },
    ]);
  });

  it('どのタグにもタグ別ページが無い場合、タグを階層にしない', () => {
    expect(crumbsOf(['few']).slice(1)).toEqual([{ name: 'Example', item: undefined }]);
  });
});

describe('getBlogPostingImage', () => {
  it('technology カテゴリのタグでは tech サムネイルを返す', () => {
    expect(getBlogPostingImage(createPost(['AI']))).toBe('https://b.0218.jp/thumbnail/tech.png');
  });

  it('other カテゴリのタグでは note サムネイルを返す', () => {
    expect(getBlogPostingImage(createPost(['雑記']))).toBe('https://b.0218.jp/thumbnail/note.png');
  });

  it('映画系タグでは movie サムネイルを優先する', () => {
    expect(getBlogPostingImage(createPost(['名探偵コナン']))).toBe('https://b.0218.jp/thumbnail/movie.png');
  });

  it('カテゴリを判定できない場合は etc サムネイルを返す', () => {
    expect(getBlogPostingImage(createPost(['unknown']))).toBe('https://b.0218.jp/thumbnail/etc.png');
  });
});

describe('getBlogPostingStructured', () => {
  it('schema.org image にカテゴリ別サムネイルを設定する', () => {
    expect(getBlogPostingStructured(createPost(['CSS'])).image).toEqual(['https://b.0218.jp/thumbnail/develop.png']);
  });

  it('author は about ページを指す @id 参照と、Google 推奨の name/url を返す', () => {
    expect(getBlogPostingStructured(createPost(['CSS'])).author).toEqual({
      '@type': 'Person',
      '@id': 'https://b.0218.jp/about',
      name: 'hiro',
      url: 'https://b.0218.jp/about',
    });
  });
});

describe('getBlogPostingStructured の dateModified', () => {
  it.each([
    ['後の日の場合、更新日', '2024-02-01T12:00:00.000Z', '2024-02-01T12:00:00.000Z'],
    ['同じ日の後の時刻の場合、更新日', '2024-01-01T23:00:00.000Z', '2024-01-01T23:00:00.000Z'],
    ['同じ日の前の時刻の場合、公開日', '2024-01-01T09:00:00.000Z', '2024-01-01T12:00:00.000Z'],
    ['前の日の場合、公開日', '2023-12-01T12:00:00.000Z', '2024-01-01T12:00:00.000Z'],
  ])('更新日が公開日より%sを返す', (_, updated, expected) => {
    const post = { ...createPost(['CSS']), date: '2024-01-01T12:00:00.000Z', updated };

    expect(getBlogPostingStructured(post).dateModified).toBe(expected);
  });
});

describe('getOrganizationStructured', () => {
  it('address は国だけを持つ PostalAddress を返す', () => {
    expect(getOrganizationStructured()).toEqual(
      expect.objectContaining({ address: { '@type': 'PostalAddress', addressCountry: 'JP' } }),
    );
  });
});

describe('getActivitiesStructured', () => {
  const activities: Activities = {
    companies: [{ id: 'zozo', name: '株式会社ZOZO', url: 'https://corp.zozo.com/' }],
    works: [
      { type: 'slide', title: '登壇資料', url: 'https://speakerdeck.com/example', companyId: 'zozo' },
      { type: 'blog', title: '寄稿記事', url: 'https://techblog.example.com/entry', companyId: null },
      {
        type: 'event',
        title: '登壇イベント',
        url: 'https://connpass.com/event/example',
        companyId: 'zozo',
        date: '2023-11-06T19:00:00+09:00',
      },
    ],
  };

  it('event はデータが不完全なため ItemList から除外する', () => {
    const itemListElement = getActivitiesStructured(activities).itemListElement as ListItem[];
    expect(itemListElement).toHaveLength(2);
  });

  it('ItemList の position を 1 始まりの連番で振る', () => {
    const itemListElement = getActivitiesStructured(activities).itemListElement as ListItem[];
    expect(itemListElement.map((item) => item.position)).toEqual([1, 2]);
  });

  it('slide は PresentationDigitalDocument に変換し、companyId から publisher を解決する', () => {
    const itemListElement = getActivitiesStructured(activities).itemListElement as ListItem[];
    const [slideItem] = itemListElement;
    expect(slideItem.item).toEqual({
      '@type': 'PresentationDigitalDocument',
      name: '登壇資料',
      url: 'https://speakerdeck.com/example',
      author: { '@type': 'Person', '@id': 'https://b.0218.jp/about', name: 'hiro', url: 'https://b.0218.jp/about' },
      publisher: { '@type': 'Organization', name: '株式会社ZOZO', url: 'https://corp.zozo.com/' },
    });
  });

  it('blog は Article に変換し、companyId が null なら publisher を含めない', () => {
    const itemListElement = getActivitiesStructured(activities).itemListElement as ListItem[];
    const [, blogItem] = itemListElement;
    expect(blogItem.item).toEqual({
      '@type': 'Article',
      headline: '寄稿記事',
      url: 'https://techblog.example.com/entry',
      author: { '@type': 'Person', '@id': 'https://b.0218.jp/about', name: 'hiro', url: 'https://b.0218.jp/about' },
    });
  });
});
