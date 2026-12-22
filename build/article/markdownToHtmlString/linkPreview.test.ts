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

  it('body の中に meta と title がある場合、読まずに null を返す', () => {
    const html = `
      <html>
        <head><meta charset="utf-8"></head>
        <body><meta property="og:title" content="Body title"><svg><title>Icon</title></svg></body>
      </html>
    `;

    expect(parseOgp(html)).toBeNull();
  });

  it('head の中に本文用の要素が混ざっている場合、その後の meta の値も返す', () => {
    expect(parseOgp('<head><div></div><meta property="og:title" content="Example"></head>')).toEqual({
      title: 'Example',
    });
  });

  it('head のタグが省略されている場合、meta の値を返す', () => {
    const html = '<!DOCTYPE html><title>Page title</title><meta property="og:description" content="Description">';

    expect(parseOgp(html)).toEqual({ title: 'Page title', description: 'Description' });
  });

  it('同じ項目の meta が複数ある場合、先に出た値を返す', () => {
    const html = `
      <head>
        <meta property="og:title" content="">
        <meta name="twitter:title" content="First">
        <meta property="og:title" content="Second">
      </head>
    `;

    expect(parseOgp(html)).toEqual({ title: 'First' });
  });

  it('値に文字参照がある場合、文字に戻して返す', () => {
    const html = '<head><title>A &amp; B</title><meta name="description" content="&quot;C&quot; &#x3042;"></head>';

    expect(parseOgp(html)).toEqual({ title: 'A & B', description: '"C" あ' });
  });

  it('タグと属性の名前が大文字の場合、小文字と同じ値を返す', () => {
    expect(parseOgp('<HEAD><META PROPERTY="og:title" CONTENT="Example"></HEAD>')).toEqual({ title: 'Example' });
  });
});
