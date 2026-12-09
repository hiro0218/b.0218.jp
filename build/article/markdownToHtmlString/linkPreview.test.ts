import { parseOgp } from './linkPreview';

describe('parseOgp', () => {
  it('content 属性が property 属性より前にある meta の場合、その値を返す', () => {
    expect(parseOgp('<head><meta content="Example" property="og:title"></head>')).toEqual({ title: 'Example' });
  });

  it('Twitter Card の meta の場合、OGP の項目に読み替えて返す', () => {
    const html = `
      <head>
        <meta name="twitter:title" content="Twitter title">
        <meta name="twitter:description" content="Twitter description">
        <meta name="twitter:image" content="https://example.com/image.png">
        <meta name="twitter:card" content="summary_large_image">
      </head>
    `;

    const ogp = parseOgp(html);

    expect(ogp).toEqual({
      title: 'Twitter title',
      description: 'Twitter description',
      image: 'https://example.com/image.png',
      card: 'summary_large_image',
    });
  });

  it('OGP の title がない場合、title 要素の値を title として返す', () => {
    const html = '<head><title>Fallback title</title><meta name="description" content="Description"></head>';

    const ogp = parseOgp(html);

    expect(ogp).toEqual({ description: 'Description', title: 'Fallback title' });
  });

  it('対象の meta と title がない場合、null を返す', () => {
    expect(parseOgp('<head><meta name="viewport" content="width=device-width"></head>')).toBeNull();
  });
});
