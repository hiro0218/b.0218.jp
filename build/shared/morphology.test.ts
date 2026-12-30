import type { KuromojiToken, Tokenizer } from 'kuromojin';
import { describe, expect, it, vi } from 'vitest';
import { isMeaningfulToken, tokenizeMeaningfulText } from './morphology';

function createToken(overrides: Partial<KuromojiToken>): KuromojiToken {
  return { pos: '名詞', pos_detail_1: '一般', basic_form: '', ...overrides } as KuromojiToken;
}

function createMockTokenizer(tokens: KuromojiToken[]): Tokenizer {
  return { tokenize: vi.fn(() => tokens) } as unknown as Tokenizer;
}

describe('isMeaningfulToken', () => {
  it('名詞・動詞・形容詞・副詞を意味のあるトークンとして扱う', () => {
    expect(isMeaningfulToken(createToken({ pos: '名詞', basic_form: 'プログラミング' }))).toBe(true);
    expect(isMeaningfulToken(createToken({ pos: '動詞', basic_form: '書く' }))).toBe(true);
    expect(isMeaningfulToken(createToken({ pos: '形容詞', basic_form: '美しい' }))).toBe(true);
    expect(isMeaningfulToken(createToken({ pos: '副詞', basic_form: 'かなり' }))).toBe(true);
  });

  it('対象外の品詞・数詞・接尾語・stop word・1文字・数字のみを除外する', () => {
    expect(isMeaningfulToken(createToken({ pos: '助詞', pos_detail_1: '格助詞', basic_form: 'を' }))).toBe(false);
    expect(isMeaningfulToken(createToken({ pos: '名詞', pos_detail_1: '数', basic_form: '100' }))).toBe(false);
    expect(isMeaningfulToken(createToken({ pos: '名詞', pos_detail_1: '接尾', basic_form: '個' }))).toBe(false);
    expect(isMeaningfulToken(createToken({ pos: '名詞', pos_detail_1: '一般', basic_form: 'の' }))).toBe(false);
    expect(isMeaningfulToken(createToken({ pos: '名詞', pos_detail_1: '一般', basic_form: 'あ' }))).toBe(false);
    expect(isMeaningfulToken(createToken({ pos: '名詞', pos_detail_1: '一般', basic_form: '42' }))).toBe(false);
  });
});

describe('tokenizeMeaningfulText', () => {
  it('意味のあるトークンの基本形だけを返す', () => {
    const tokens = [
      createToken({ pos: '名詞', pos_detail_1: '一般', basic_form: 'プログラミング', surface_form: 'プログラミング' }),
      createToken({ pos: '動詞', pos_detail_1: '自立', basic_form: '書く', surface_form: '書い' }),
      createToken({ pos: '形容詞', pos_detail_1: '自立', basic_form: '美しい', surface_form: '美しく' }),
      createToken({ pos: '助詞', pos_detail_1: '格助詞', basic_form: 'を', surface_form: 'を' }),
    ];

    const result = tokenizeMeaningfulText('プログラミングを書い美しく', createMockTokenizer(tokens));

    expect(result).toEqual(['プログラミング', '書く', '美しい']);
  });

  it('tokenizer の例外を呼び出し側へ伝える', () => {
    const tokenizer = {
      tokenize: vi.fn(() => {
        throw new Error('tokenize failed');
      }),
    } as unknown as Tokenizer;

    expect(() => tokenizeMeaningfulText('test', tokenizer)).toThrow('tokenize failed');
  });
});
