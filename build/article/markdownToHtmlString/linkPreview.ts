import { setTimeout as sleep } from 'node:timers/promises';
import { inspect } from 'node:util';
import type { Element } from 'hast';
import { htmlToDOM } from 'html-react-parser';
import pLimit from 'p-limit';
import { LINK_PREVIEW_CLASS_NAME, serializeLinkPreviewData } from '@/lib/domain/embeddedContent';
import * as Log from '~/build/shared/logger';
import { type LinkPreviewCache, lookupOgp, normalizeURL, type Ogp, setCacheEntry } from '../linkPreviewCache';

const FETCH_HEADERS = {
  'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  accept: 'text/html',
  'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8',
};
const FETCH_TIMEOUT = 5000;
const RETRY_DELAY_MS = 1000;
const MAX_CONCURRENCY = 5;

/** OGP が取得しづらいドメイン */
const IGNORE_DOMAINS = new Set(['jira.atlassian.com', 'www.ups.com', 'web.archive.org']);

/** meta の property(無ければ name)から OGP の項目への対応。同じ項目は先に出た meta を使う */
const OGP_KEY_BY_META = new Map<string, keyof Ogp>([
  ['og:title', 'title'],
  ['twitter:title', 'title'],
  ['description', 'description'],
  ['og:description', 'description'],
  ['twitter:description', 'description'],
  ['og:image', 'image'],
  ['twitter:image', 'image'],
  ['twitter:card', 'card'],
]);

type HtmlNode = {
  data?: string;
  name?: string;
  attribs?: Record<string, string>;
  children?: readonly HtmlNode[];
};

/** body の中は読まない。本文に書かれた meta や、SVG の title を、ページの情報と誤るため */
function collectHeadNodes(nodes: readonly HtmlNode[]): HtmlNode[] {
  return nodes.flatMap((node) => (node.name === 'body' ? [] : [node, ...collectHeadNodes(node.children ?? [])]));
}

function logError(error: unknown, message: string): void {
  if (error instanceof TypeError) {
    Log.error('Fetch Error:', error.message, message);
    return;
  }

  Log.error('Occurred unexpected error:', error instanceof Error ? String(error) : inspect(error), message);
}

function readMetaOgp(headNodes: readonly HtmlNode[]): Ogp {
  const ogp: Ogp = {};
  for (const { attribs = {} } of headNodes.filter(({ name }) => name === 'meta')) {
    const { content } = attribs;
    const key = OGP_KEY_BY_META.get(attribs.property ?? attribs.name ?? '');
    if (key && content && ogp[key] === undefined) {
      ogp[key] = content;
    }
  }
  return ogp;
}

/** og:title と twitter:title が無ければ title 要素で補う。どの項目も取れなければ null を返す */
export function parseOgp(html: string): Ogp | null {
  // DOM を実装した jsdom で解析しない。meta と title を読むだけなのに、読み込みが記事の変換より遅くなることがあるため
  const headNodes = collectHeadNodes(htmlToDOM(html));
  const ogp = readMetaOgp(headNodes);
  const titleElement = headNodes.find(({ name }) => name === 'title');
  const title = ogp.title ?? titleElement?.children?.[0]?.data?.trim();
  if (title) {
    ogp.title = title;
  }

  return Object.keys(ogp).length > 0 ? ogp : null;
}

async function fetchHead(url: string): Promise<string> {
  const response = await fetch(url, { headers: FETCH_HEADERS, signal: AbortSignal.timeout(FETCH_TIMEOUT) });
  if (!response.ok) return '';

  const text = await response.text();
  const headEnd = text.indexOf('</head>');
  return headEnd > 0 ? text.substring(0, headEnd + '</head>'.length) : text;
}

/** 取得できなければ空文字列を返す。例外は 1 回だけ待ってから再試行する */
async function fetchHTML(url: string): Promise<string> {
  const { protocol, hostname } = new URL(url);
  if (IGNORE_DOMAINS.has(hostname) || protocol !== 'https:') return '';

  const normalizedUrl = normalizeURL(url);
  return fetchHead(normalizedUrl)
    .catch(async () => {
      await sleep(RETRY_DELAY_MS);
      return fetchHead(normalizedUrl);
    })
    .catch((error: unknown) => {
      logError(error, `Failed to fetch HTML from: ${url}`);
      return '';
    });
}

function renderLinkPreview(node: Element, href: string, ogp: Ogp): void {
  if (!ogp.title) return;

  node.tagName = 'script';
  node.properties = { className: [LINK_PREVIEW_CLASS_NAME], type: 'application/json' };
  node.children = [
    {
      type: 'text',
      value: serializeLinkPreviewData({
        card: ogp.card || 'summary',
        link: href,
        thumbnail: ogp.image,
        title: ogp.title,
        description: ogp.description ? ogp.description.substring(0, 50) : '',
        domain: new URL(href).hostname,
      }),
    },
  ];
}

async function transformLinkPreview(node: Element, href: string, cache: LinkPreviewCache): Promise<void> {
  try {
    const cached = lookupOgp(cache, href);
    switch (cached.kind) {
      // 直近で取得に失敗した URL は、TTL の間は取得し直さない
      case 'error':
        return;
      case 'hit':
        renderLinkPreview(node, href, cached.ogp);
        return;
      case 'miss': {
        const html = await fetchHTML(href);
        const ogp = html ? parseOgp(html) : null;
        setCacheEntry(cache, href, ogp);
        if (ogp) {
          renderLinkPreview(node, href, ogp);
        }
        return;
      }
      default:
        cached satisfies never;
    }
  } catch (error) {
    logError(error, `Failed to transform link preview for: ${href}`);
    setCacheEntry(cache, href, null);
  }
}

/** a 要素を、OGP の JSON を持つ script 要素に書き換える。title が取れなかったリンクは a のまま残す */
export async function transformLinkPreviews(
  links: readonly { node: Element; href: string }[],
  cache: LinkPreviewCache,
): Promise<void> {
  const limit = pLimit(MAX_CONCURRENCY);

  await Promise.all(
    links.map(({ node, href }) =>
      limit(() =>
        transformLinkPreview(node, href, cache).catch((error: unknown) => {
          logError(error, 'Unhandled error in link preview transform');
        }),
      ),
    ),
  );
}
