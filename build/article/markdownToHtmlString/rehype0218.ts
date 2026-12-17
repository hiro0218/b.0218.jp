import type { Element, Root } from 'hast';
import { visit } from 'unist-util-visit';

import { SITE_URL } from '@/constants';
import { type LinkPreviewCache, normalizeURL } from '../linkPreviewCache';
import { readLocalImageDimensions } from './imageDimensions';
import { transformLinkPreviews } from './linkPreview';
import { isSiteUrl } from './rehypeExternalLink';

/** p の先頭で、テキストから始まる http の a。子がテキスト 1 つなら、そのテキストが href と同じものに限る */
function isLinkPreviewCandidate(node: Element, href: string, index: number, parent: Root | Element): boolean {
  const [first] = node.children;
  if (index !== 0 || parent.type !== 'element' || parent.tagName !== 'p' || first.type !== 'text') return false;

  return href.startsWith('http') && (node.children.length > 1 || first.value === href);
}

/** 自サイトの絶対 URL をパスに直す。link-preview にする a なら、その href を返す */
function prepareAnchor(node: Element, index: number, parent: Root | Element): string | null {
  if (node.children.length === 0) return null;

  // includes で判定しない。クエリなどに自サイトの URL を含む外部 URL を自サイトと誤り、URL の途中を削るため
  if (typeof node.properties.href === 'string' && isSiteUrl(node.properties.href)) {
    node.properties.href = node.properties.href.slice(SITE_URL.length);
  }

  const { href } = node.properties;
  return typeof href === 'string' && isLinkPreviewCandidate(node, href, index, parent) ? href : null;
}

/** 先頭の画像だけは遅延読み込みにしない */
function transformImage(node: Element, imageIndex: number): void {
  const { src, width, height } = node.properties;
  if (typeof src === 'string' && (width == null || height == null)) {
    const dimensions = readLocalImageDimensions(src);
    if (dimensions) {
      node.properties.width ??= dimensions.width;
      node.properties.height ??= dimensions.height;
    }
  }

  if (imageIndex > 0) {
    node.properties.loading = 'lazy';
    node.properties.decoding = 'async';
  }
}

/** sharedCache をプラグインの中で load・save しない。呼び出し側と別のキャッシュができると、増えたエントリが保存も記事のキーへの反映もされない。読み書きは呼び出し側(post.ts)だけが行う */
const rehype0218 = ({ sharedCache }: { sharedCache: LinkPreviewCache }) => {
  return async (tree: Root, file: { data: Record<string, unknown> }) => {
    const links: { node: Element; href: string }[] = [];
    let imageIndex = 0;

    visit(tree, 'element', (node, index, parent) => {
      if (!parent || index === undefined) return;

      switch (node.tagName) {
        case 'a': {
          const href = prepareAnchor(node, index, parent);
          if (href) {
            links.push({ node, href });
          }
          return;
        }
        case 'img':
          transformImage(node, imageIndex++);
          return;
        case 'p':
          if (node.children.length === 0) {
            parent.children.splice(index, 1);
          }
      }
    });

    file.data.linkPreviewUrls = links.flatMap(({ href }) => (URL.canParse(href) ? [normalizeURL(href)] : []));

    await transformLinkPreviews(links, sharedCache);
  };
};

export default rehype0218;
