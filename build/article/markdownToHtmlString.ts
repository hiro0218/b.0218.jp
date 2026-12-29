import rehypeShiki from '@shikijs/rehype';
import type { Root } from 'hast';
import type { Schema } from 'hast-util-sanitize';
import { findAndReplace, type ReplaceFunction } from 'mdast-util-find-and-replace';
import rehypeMinifyWhitespace from 'rehype-minify-whitespace';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

import type { LinkPreviewCache } from './linkPreviewCache';
import rehype0218 from './markdownToHtmlString/rehype0218';
import rehypeExternalLink from './markdownToHtmlString/rehypeExternalLink';
import rehypeGfmAlert from './markdownToHtmlString/rehypeGfmAlert';
import rehypeWrapImgWithFigure from './markdownToHtmlString/rehypeWrapImgWithFigure';
import { shikiConfig } from './markdownToHtmlString/shikiConfig';

// `alt` / `title` / `width` / `height` 等の汎用属性は defaultSchema.attributes['*'] に含まれる
// `'data*'` は hast-util-sanitize の特別指定で data-* 属性をすべて許可する (CodePen / Twitter 等の embed が依存)
const sanitizeSchema: Schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'figure', 'figcaption', 'caption', 'iframe'],
  attributes: {
    ...defaultSchema.attributes,
    '*': [...(defaultSchema.attributes?.['*'] ?? []), 'data*'],
    a: [...(defaultSchema.attributes?.a ?? []), 'rel', 'target'],
    // class を落とさない。Page/Post/Content.tsx と widgets.js が、この class で Twitter の埋め込みを見つけるため
    blockquote: [...(defaultSchema.attributes?.blockquote ?? []), ['className', 'twitter-tweet']],
    img: [...(defaultSchema.attributes?.img ?? []), 'loading'],
    iframe: [
      'src',
      'allow',
      'allowFullScreen',
      'allowTransparency',
      'frameBorder',
      'loading',
      'name',
      'referrerPolicy',
      'sandbox',
      'scrolling',
      'srcDoc',
    ],
  },
  protocols: {
    ...defaultSchema.protocols,
    href: [...(defaultSchema.protocols?.href ?? []), 'tel'],
  },
};

// g フラグ付きだが、mdast-util-find-and-replace は使用直前に lastIndex を 0 にリセットするため
// module scope での共有は安全（node_modules/mdast-util-find-and-replace/lib/index.js の handler 実装で確認済み）。
const BREAK_PATTERN = /\r?\n|\r/g;
const replaceWithBreak: ReplaceFunction = () => ({ type: 'break' });

function remarkBreaks() {
  return (tree: Parameters<typeof findAndReplace>[0]) => {
    findAndReplace(tree, [BREAK_PATTERN, replaceWithBreak]);
  };
}

// remark-rehype の既定の接頭辞は使わず、clobberPrefix: '' にする。既定だと、注釈の id と href の両方に接頭辞が付く。
// rehypeSanitize は id・name・aria-describedby・aria-labelledby にだけ無条件で足し、href を変えない。
// 既定のままだと、id だけ二重（user-content-user-content-）になる。href の指す先は DOM に無くなる。
// rehypeSanitize の接頭辞は外さない。外すと、記事の生 HTML に書かれた id / name の DOM clobbering 対策が消える。
// 全リンクの書き換えと、クライアントでの hash の書き換えはしない。どちらも注釈以外の id を追う処理や script が要る。
function rehypeFootnoteHref() {
  const prefix = sanitizeSchema.clobberPrefix ?? '';

  return (tree: Root) => {
    visit(tree, 'element', (node) => {
      const { href, dataFootnoteRef, dataFootnoteBackref } = node.properties;
      if (typeof href !== 'string' || !href.startsWith('#')) return;
      if (dataFootnoteRef === undefined && dataFootnoteBackref === undefined) return;

      node.properties.href = `#${prefix}${href.slice(1)}`;
    });
  };
}

// rehypeRaw 直後にサニタイズし、後段プラグイン (rehypeGfmAlert / rehype0218 等) が
// 生成する `<script type="application/json">` 等の信頼済みノードを保護対象外にする
// remarkRehype の既定の接頭辞は使わず、clobberPrefix: '' にする（理由は rehypeFootnoteHref）
function createBaseProcessor() {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkCjkFriendly)
    .use(remarkBreaks)
    .use(remarkRehype, { footnoteLabel: '注釈', allowDangerousHtml: true, clobberPrefix: '' })
    .use(rehypeRaw)
    .use(rehypeMinifyWhitespace)
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeFootnoteHref)
    .use(rehypeExternalLink);
}

export function createMarkdownToNoteHtmlString(): (markdown: string) => Promise<string> {
  const processor = createBaseProcessor().use(rehypeStringify, { allowDangerousHtml: true });

  return async (markdown) => String(await processor.process(markdown));
}

/** usedLinks には、変換がリンクプレビューのキャッシュを引いた URL が足される */
export function createMarkdownToPostHtmlString(options: {
  sharedCache: LinkPreviewCache;
}): (markdown: string, usedLinks?: Set<string>) => Promise<string> {
  const processor = createBaseProcessor()
    .use(rehypeWrapImgWithFigure)
    .use(rehypeGfmAlert)
    .use(rehypeShiki, shikiConfig)
    .use(rehype0218, options)
    .use(rehypeStringify, { allowDangerousHtml: true });

  return async (markdown, usedLinks) => {
    const file = await processor.process(markdown);
    const { linkPreviewUrls } = file.data;
    if (Array.isArray(linkPreviewUrls)) {
      for (const url of linkPreviewUrls) {
        usedLinks?.add(String(url));
      }
    }

    return String(file);
  };
}
