import { createEagerSource } from '@/lib/distLoader/eagerSource';
import { isObject } from '@/lib/utils/isObject';
import type { Page } from '@/types/source';
import pagesData from '~/dist/pages.json';

function isPage(value: unknown): value is Page {
  return (
    isObject(value) &&
    typeof value.title === 'string' &&
    typeof value.slug === 'string' &&
    typeof value.date === 'string' &&
    typeof value.content === 'string'
  );
}

function isPageArray(value: unknown): value is Page[] {
  return Array.isArray(value) && value.every(isPage);
}

/** 固定ページ (about / privacy 等、Post と区別される非記事) を取得する。 */
export const getPagesJson = createEagerSource(pagesData, isPageArray, 'pages');
