import type { Element, ElementContent, Root } from 'hast';
import { isElement } from 'hast-util-is-element';
import { SKIP, visit } from 'unist-util-visit';

const WHITESPACE_ONLY_REGEX = /^\s*$/;

const isBlankText = (node: ElementContent): boolean => node.type === 'text' && WHITESPACE_ONLY_REGEX.test(node.value);

/**
 * rehype プラグイン: <p> 要素内の <img> を <figure> でラップ
 *
 * 変換条件:
 * - <p> 要素が <img> 要素のみを含む場合(テキストノードや他の要素があればスキップ)
 * - 各 <img> は個別の <figure> でラップされる
 *
 * @example
 * // 変換あり
 * <p><img src="1.jpg" /><img src="2.jpg" /></p>
 * → <figure><img src="1.jpg" /></figure><figure><img src="2.jpg" /></figure>
 *
 * @example
 * // 変換なし(テキストノード混在)
 * <p><img src="test.jpg" />text</p>
 * → <p><img src="test.jpg" />text</p>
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
