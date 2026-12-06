import type { DOMNode, Element } from 'html-react-parser';

/** domToReact に渡す子のノード */
export function childNodesOf(element: Element): Array<DOMNode> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- domhandler の ChildNode は CDATA と Document を含むが、HTML の解析ではどちらも子にならない
  return element.children as Array<DOMNode>;
}
