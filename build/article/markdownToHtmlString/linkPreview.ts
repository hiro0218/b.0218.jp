import type { Element, ElementContent, Root, RootContent, Text } from 'hast';
import { LINK_PREVIEW_CLASS_NAME, serializeLinkPreviewData } from '@/lib/domain/embeddedContent';
import type { LinkPreviewCache } from '../linkPreviewCache';
import { getCachedOgp, hasCachedError, setCacheEntry } from '../linkPreviewCache';
import { getHTML, getMeta } from './linkPreviewDom';
import { handleError } from './linkPreviewError';

type OpgProps = {
  description?: string;
  image?: string;
  title?: string;
  card?: 'summary' | 'summary_large_image' | 'app' | 'player';
};
type OgpKey = keyof OpgProps;

const OGP_KEY_BY_PROPERTY: Record<string, OgpKey> = { 'og:title': 'title', 'og:image': 'image' };
const OGP_KEY_BY_NAME: Record<string, OgpKey> = { description: 'description', 'twitter:card': 'card' };

const setPreviewLinkNodes = (node: Element, href: string, domain: string, ogp: OpgProps) => {
  if (Object.keys(ogp).length === 0) return;
  if (!ogp.title) return;

  try {
    node.properties = {
      className: [LINK_PREVIEW_CLASS_NAME],
    };
    node.tagName = 'script';
    node.properties.type = 'application/json';

    const data: Text = {
      type: 'text',
      value: serializeLinkPreviewData({
        card: ogp?.card || 'summary',
        link: href,
        thumbnail: ogp.image,
        title: ogp.title,
        description: ogp.description ? ogp.description.substring(0, 50) : '',
        domain: domain,
      }),
    };

    node.children = [data];
  } catch (error) {
    handleError(error, href);
  }
};

const canTransformLinkPreview = (node: Element, index: number, parent: Root | Element) => {
  // a要素ではない
  if (node.type !== 'element' && node.tagName !== 'a') {
    return false;
  }

  // a要素に子がない
  if (!node.children.length) {
    return false;
  }

  // textノードではない
  if (node.children[0].type !== 'text') {
    return false;
  }

  // 親がp要素ではない
  if ((parent.type !== 'element' || parent.tagName !== 'p') && parent.children[0].type === 'element') {
    return false;
  }

  // 子がtext、textがhrefと一致すること
  if (node.children.length === 1 && node.children[0].value !== node?.properties?.href) {
    return false;
  }

  const siblings = parent ? parent.children : [];
  const prevNode = !!index && siblings[index - 1];
  const nextNode = !!index && siblings[index + 1];

  // 前後が空行だった場合はtrue
  return !checkBreakNode(prevNode) && !checkBreakNode(nextNode);
};

const checkBreakNode = (node: boolean | ElementContent | RootContent) => {
  if (typeof node === 'boolean') {
    return node;
  }

  try {
    return (node.type === 'element' && node.tagName === 'br') || !!node;
  } catch {
    return false;
  }
};

const getOgpContent = (element: HTMLMetaElement): [OgpKey, string] | null => {
  const key =
    OGP_KEY_BY_PROPERTY[element.getAttribute('property') ?? ''] ?? OGP_KEY_BY_NAME[element.getAttribute('name') ?? ''];
  if (!key) return null;

  return [key, element.getAttribute('content') ?? ''];
};

const getOgpProps = (meta: HTMLMetaElement[]): OpgProps => {
  const ogpEntries = meta.map(getOgpContent).filter((entry) => entry !== null);
  return Object.fromEntries(ogpEntries);
};

const transformLinkPreview = async (node: Element, index: number, parent: Root | Element, cache: LinkPreviewCache) => {
  if (!canTransformLinkPreview(node, index, parent)) return;

  const href = node.properties?.href;

  // URLが有効かつHTTPで始まる外部リンクのみを処理
  if (typeof href !== 'string' || !href.startsWith('http')) return;

  try {
    const domain = new URL(href).hostname;

    // 直近で取得失敗したURLはTTL内で再フェッチしない
    if (hasCachedError(cache, href)) {
      return;
    }

    // キャッシュヒット時はフェッチをスキップ
    const cachedOgp = getCachedOgp(cache, href);
    if (cachedOgp) {
      setPreviewLinkNodes(node, href, domain, cachedOgp);
      return;
    }

    const result = await getHTML(href);
    if (!result) {
      setCacheEntry(cache, href, null, true);
      return;
    }

    const meta = getMeta(result);
    if (!meta) {
      setCacheEntry(cache, href, null, true);
      return;
    }

    const ogp = getOgpProps(Array.from(meta));
    setCacheEntry(cache, href, ogp);
    setPreviewLinkNodes(node, href, domain, ogp);
  } catch (error) {
    handleError(error, `Failed to transform link preview for: ${href}`);
    setCacheEntry(cache, href, null, true);
  }
};

export default transformLinkPreview;
