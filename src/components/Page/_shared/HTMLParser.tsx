import reactHtmlParser, { type Element, type HTMLReactParserOptions } from 'html-react-parser';
import { handleAlert } from './HTMLParser/AlertHandler';
import { handleAnchor } from './HTMLParser/AnchorHandler';
import { handleCodeBlock } from './HTMLParser/CodeBlockHandler';
import { handleCodePen } from './HTMLParser/CodePenHandler';
import { handleLinkPreview } from './HTMLParser/LinkPreviewHandler';
import { handleTable } from './HTMLParser/TableHandler';
import type { Replacer } from './HTMLParser/types';
import { handleZoomImage } from './HTMLParser/ZoomImageHandler';

// h2 を置き換える replacer は足さない。splitContentForAds（広告の挿入位置）は child.type === 'h2' で見出しを探す。置き換えると、広告の入る位置が無くなるため
const replacers: Replacer[] = [
  handleAnchor,
  handleAlert,
  handleLinkPreview,
  handleTable,
  handleZoomImage,
  handleCodeBlock,
];

// rehypeGfmAlert は blockquote を <script type="application/json" class="gfm-alert"> に変換するため、
// htmlparser2 の type が 'script' / 'style' になる要素もハンドラ対象に含める。
const isReplaceableElement = (domNode: unknown): domNode is Element => {
  if (typeof domNode !== 'object' || domNode === null || !('type' in domNode)) return false;
  const { type } = domNode;
  return type === 'tag' || type === 'script' || type === 'style';
};

const applyHandlers = (domNode: Element, options: HTMLReactParserOptions) => {
  handleCodePen(domNode);

  for (const replace of replacers) {
    const result = replace(domNode, options);
    if (result !== undefined) return result;
  }

  return domNode;
};

const reactHtmlParserOptions: HTMLReactParserOptions = {
  replace: (domNode) => {
    if (!isReplaceableElement(domNode) || !domNode.attribs) {
      return domNode;
    }

    return applyHandlers(domNode, reactHtmlParserOptions);
  },
};

export const parser = (content: string) => {
  return reactHtmlParser(content, reactHtmlParserOptions);
};
