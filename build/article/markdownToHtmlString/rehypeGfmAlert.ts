import type { ElementContent, Root } from 'hast';
import { isElement } from 'hast-util-is-element';
import { toHtml } from 'hast-util-to-html';
import { visit } from 'unist-util-visit';

import { ALERT_KINDS, type AlertKind, GFM_ALERT_CLASS_NAME, serializeAlertData } from '@/lib/domain/embeddedContent';

// ラベルの文字列を、ALERT_KINDS とは別にここへ並べない。並べると、綴りの違う種別が型を通る。runtime の検証で弾かれ、記事の alert が消える
const ALERT_KIND_BY_LABEL = new Map<string, AlertKind>(ALERT_KINDS.map((kind) => [`[!${kind.toUpperCase()}]`, kind]));

/** 最初のラベルのテキストと、その直後の br を取り除く */
function removeLabel(nodes: ElementContent[]): ElementContent[] {
  const labelIndex = nodes.findIndex((node) => node.type === 'text' && ALERT_KIND_BY_LABEL.has(node.value));
  if (labelIndex === -1) return nodes;

  return nodes.toSpliced(labelIndex, isElement(nodes[labelIndex + 1], 'br') ? 2 : 1);
}

/**
 * GFM の alert の blockquote を、次の JSON を持つ script 要素に置き換える。
 *
 * @example
 * ```html
 * <script type="application/json">
 * {
 *   "type": "alert",
 *   "data": {
 *     "type": "note",
 *     "text": "This is a note."
 *   }
 * }
 * </script>
 * ```
 */
export default function rehypeGfmAlert() {
  return (tree: Root) => {
    // isElement(node, 'blockquote') で絞らない。tagName が 'blockquote' 型に固定され、下で script へ書き換えられないため
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'blockquote') return;

      // alert でない blockquote からも、改行だけのテキストを除く
      node.children = node.children.filter((child) => !(child.type === 'text' && child.value === '\n'));

      // 最初の子は、プレーンテキストのラベルで始まる段落に限る
      const [paragraph] = node.children;
      if (!isElement(paragraph, 'p') || paragraph.children[0]?.type !== 'text') return;
      const alertKind = ALERT_KIND_BY_LABEL.get(paragraph.children[0].value);
      if (!alertKind) return;

      // 段落の間には空行を入れる
      const alertText = node.children
        .filter((child) => child.type === 'element')
        .map((child) => toHtml(removeLabel(child.children)))
        .join('\n\n');

      node.tagName = 'script';
      node.properties = { className: [GFM_ALERT_CLASS_NAME], 'data-alert-type': alertKind, type: 'application/json' };
      node.children = [{ type: 'text', value: serializeAlertData({ type: alertKind, text: alertText }) }];
    });
  };
}
