import * as fs from 'node:fs';
import path from 'node:path';
import { imageSize } from 'image-size';
import { BUILD_PATHS } from '../../shared/paths';

type ImageDimensions = {
  width: number;
  height: number;
};

const dimensionsCache = new Map<string, ImageDimensions | null>();

// 全 img ノードで使い回すため module scope で1回だけ生成する
const QUERY_OR_HASH_PATTERN = /[?#]/;

/** /images/ の下の記事の画像だけを解決する。不正な URL encoding・null byte・画像のディレクトリの外は null */
function resolveArticleImagePath(src: string): string | null {
  const [pathname] = src.split(QUERY_OR_HASH_PATTERN);
  if (!pathname.startsWith('/images/')) return null;

  let relativePath: string;
  try {
    relativePath = decodeURIComponent(pathname.slice('/images/'.length));
  } catch {
    return null;
  }
  if (!relativePath || relativePath.includes('\0')) return null;

  const imageRoot = path.resolve(BUILD_PATHS.articleImages);
  const imagePath = path.resolve(imageRoot, relativePath);
  const relativeToRoot = path.relative(imageRoot, imagePath);
  return relativeToRoot.startsWith('..') || path.isAbsolute(relativeToRoot) ? null : imagePath;
}

/** 読めない・画像でないファイルも null として覚え、同じファイルを読み直さない */
function readImageDimensions(imagePath: string): ImageDimensions | null {
  try {
    const { width, height } = imageSize(fs.readFileSync(imagePath));
    return { width, height };
  } catch {
    return null;
  }
}

export function readLocalImageDimensions(src: string): ImageDimensions | null {
  const imagePath = resolveArticleImagePath(src);
  if (!imagePath) return null;

  if (!dimensionsCache.has(imagePath)) {
    dimensionsCache.set(imagePath, readImageDimensions(imagePath));
  }
  return dimensionsCache.get(imagePath) ?? null;
}
