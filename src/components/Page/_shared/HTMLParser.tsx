import reactHtmlParser, {
  attributesToProps,
  type DOMNode,
  domToReact,
  type Element,
  type HTMLReactParserOptions,
} from 'html-react-parser';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { Alert } from '@/components/UI/Alert';
import { CodeBlock } from '@/components/UI/CodeBlock';
import { LinkPreview } from '@/components/UI/LinkPreview';
import { ZoomImage } from '@/components/UI/ZoomImage';
import { SITE_URL } from '@/constants';
import {
  GFM_ALERT_CLASS_NAME,
  LINK_PREVIEW_CLASS_NAME,
  parseAlertData,
  parseLinkPreviewData,
} from '@/lib/domain/embeddedContent';

function childNodesOf(element: Element): DOMNode[] {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- domhandler の ChildNode は CDATA と Document を含むが、HTML の解析ではどちらも子にならない
  return element.children as DOMNode[];
}

/** ユーザー起源の HTML から dangerouslySetInnerHTML を作らないため、props から除く */
function toSafeProps(node: Element) {
  const { dangerouslySetInnerHTML, ...props } = attributesToProps(node.attribs, node.name);
  return props;
}

/** 埋め込みの JSON（<script type="application/json"> の中身）を文字列で取り出す */
function readEmbeddedJson(domNode: Element): string | null {
  const json = domToReact(childNodesOf(domNode));
  return typeof json === 'string' ? json : null;
}

function isInsideAnchor(element: Element): boolean {
  for (let node = element.parent; node; node = node.parent) {
    if ('name' in node && node.name === 'a') return true;
  }

  return false;
}

// Text のインスタンスかを instanceof で判定しない。html-react-parser が re-export する Text クラスは、内部で使うインスタンスと一致せず、常に false になるため
function isTextNode(node: unknown): node is { type: 'text'; data: string } {
  return typeof node === 'object' && node !== null && 'type' in node && node.type === 'text';
}

/**
 * CodePen の iframe の firstChild のテキストを書き換える。ハイドレーション時のエスケープ文字の不一致を防ぐため
 */
function normalizeCodePen(domNode: Element): void {
  if (domNode.name !== 'iframe') return;

  const firstChild = domNode.children[0];
  // 基準の URL を省かない。記事の iframe には、//codepen.io で始まる scheme の無い src があるため
  const host = URL.parse(domNode.attribs.src ?? '', SITE_URL)?.hostname;

  if (host === 'codepen.io' && isTextNode(firstChild)) firstChild.data = 'CodePen';
}

function replaceEmbeddedContent(domNode: Element): ReactElement | undefined {
  switch (domNode.attribs.class) {
    case GFM_ALERT_CLASS_NAME: {
      const json = readEmbeddedJson(domNode);
      const alertData = json === null ? null : parseAlertData(json);

      // 契約の AlertKind を UI の AlertType へ橋渡しする箇所。両者の値集合が乖離すると
      // （UI が未対応の値を持つと）ここが代入エラーになり、片側だけの変更を検出できる。
      // 不正な placeholder は DOM に残さず空に置換する
      return alertData ? <Alert html={alertData.data.text} type={alertData.data.type} /> : <></>;
    }
    case LINK_PREVIEW_CLASS_NAME: {
      const json = readEmbeddedJson(domNode);
      const linkPreviewData = json === null ? null : parseLinkPreviewData(json);

      return linkPreviewData ? <LinkPreview {...linkPreviewData.data} /> : <></>;
    }
    default:
      return undefined;
  }
}

function replaceElement(domNode: Element, options: HTMLReactParserOptions): ReactElement | undefined {
  switch (domNode.name) {
    case 'table':
      // tabIndex を付けるのは、あふれたときだけにしない。あふれるかは画面の幅で変わる。判定に client の計測が要るため、サーバーの描画では決められない
      return (
        // <section> に替えると、引用の中の表が post-content の blockquote > :is(p, div) の余白の規則から外れて間隔が変わる
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 横にスクロールする箱は、キーボードで焦点が入らないと矢印キーでスクロールできない（axe: scrollable-region-focusable）
        <div aria-label="表" className="c-table-scrollable" role="region" tabIndex={0}>
          <table {...toSafeProps(domNode)}>{domToReact(childNodesOf(domNode), options)}</table>
        </div>
      );
    case 'img': {
      const { src } = domNode.attribs;
      if (!src || isInsideAnchor(domNode)) return undefined;

      const { alt, ...props } = toSafeProps(domNode);
      return <ZoomImage {...props} alt={typeof alt === 'string' ? alt : ''} src={src} />;
    }
    case 'pre':
      return <CodeBlock preProps={toSafeProps(domNode)}>{domToReact(childNodesOf(domNode), options)}</CodeBlock>;
    default:
      return undefined;
  }
}

// rehypeGfmAlert は blockquote を <script type="application/json" class="gfm-alert"> に変換するため、
// htmlparser2 の type が 'script' / 'style' になる要素もハンドラ対象に含める。
function isReplaceableElement(domNode: DOMNode): domNode is Element {
  return domNode.type === 'tag' || domNode.type === 'script' || domNode.type === 'style';
}

// h2 を置き換えない。splitContentForAds（広告の挿入位置）は child.type === 'h2' で見出しを探す。置き換えると、広告の入る位置が無くなるため
const reactHtmlParserOptions: HTMLReactParserOptions = {
  replace: (domNode) => {
    if (!isReplaceableElement(domNode)) {
      return domNode;
    }

    normalizeCodePen(domNode);

    const { href } = domNode.attribs;
    if (domNode.name === 'a' && href?.startsWith('/')) {
      return (
        <Link {...toSafeProps(domNode)} href={href}>
          {domToReact(childNodesOf(domNode), reactHtmlParserOptions)}
        </Link>
      );
    }

    return replaceEmbeddedContent(domNode) ?? replaceElement(domNode, reactHtmlParserOptions) ?? domNode;
  },
};

export const parser = (content: string) => {
  return reactHtmlParser(content, reactHtmlParserOptions);
};
