import escapeHTML from './escapeHTML';

describe('escapeHTML', () => {
  it('文字列でない入力の場合、そのまま返す', () => {
    const input = 123;
    expect(escapeHTML(input as unknown as string)).toBe(input);
  });

  it('"&" を含む場合、"&amp;" に置き換える', () => {
    const input = 'This & that';
    const expectedOutput = 'This &amp; that';
    expect(escapeHTML(input)).toBe(expectedOutput);
  });

  it('"<" を含む場合、"&lt;" に置き換える', () => {
    const input = '2 < 3';
    const expectedOutput = '2 &lt; 3';
    expect(escapeHTML(input)).toBe(expectedOutput);
  });

  it('">" を含む場合、"&gt;" に置き換える', () => {
    const input = '3 > 2';
    const expectedOutput = '3 &gt; 2';
    expect(escapeHTML(input)).toBe(expectedOutput);
  });

  it('二重引用符を含む場合、"&quot;" に置き換える', () => {
    const input = 'John said, "Hello"';
    const expectedOutput = 'John said, &quot;Hello&quot;';
    expect(escapeHTML(input)).toBe(expectedOutput);
  });

  it('一重引用符を含む場合、"&#x27;" に置き換える', () => {
    const input = "It's a test";
    const expectedOutput = 'It&#x27;s a test';
    expect(escapeHTML(input)).toBe(expectedOutput);
  });

  it('バッククォートを含む場合、"&#x60;" に置き換える', () => {
    const input = '`code` example';
    const expectedOutput = '&#x60;code&#x60; example';
    expect(escapeHTML(input)).toBe(expectedOutput);
  });

  it('置き換える文字を複数含む場合、それぞれを置き換える', () => {
    const input = `5 < 6 & "seven" > 'eight'`;
    const expectedOutput = '5 &lt; 6 &amp; &quot;seven&quot; &gt; &#x27;eight&#x27;';
    expect(escapeHTML(input)).toBe(expectedOutput);
  });
});
