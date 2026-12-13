import type { Element, ElementContent, Root } from 'hast';
import { isElement } from 'hast-util-is-element';
import { SKIP, visit } from 'unist-util-visit';

const WHITESPACE_ONLY_REGEX = /^\s*$/;

const isBlankText = (node: ElementContent): boolean => node.type === 'text' && WHITESPACE_ONLY_REGEX.test(node.value);

/**
 * <p> の子が <img> だけ（空白だけのテキストは許す）のときに限り、各 <img> を個別の <figure> で包む。それ以外のテキストや要素が混じる <p> は変換しない
 */
export default function rehypeWrapImgWithFigure() {
  return (tree: Root) => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'p' || !parent || index === undefined) return;

      const images = node.children.filter((child) => isElement(child, 'img'));
      if (images.length === 0 || !node.children.every((child) => isElement(child, 'img') || isBlankText(child))) return;

      const figures: Element[] = images.map((img) => ({
        type: 'element',
        tagName: 'figure',
        properties: {},
        children: [img],
      }));
      parent.children.splice(index, 1, ...figures);

      // 置き換えた要素を再訪問しないようスキップ
      return [SKIP, index + figures.length];
    });
  };
}
