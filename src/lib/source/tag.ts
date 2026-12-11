import { createEagerSource } from '@/lib/distLoader/eagerSource';
import { isObject } from '@/lib/utils/isObject';
import { isStringArray } from '@/lib/utils/isStringArray';
import type { TagCounts, TagIndex } from '@/types/source';
import tagsWithCountData from '~/dist/tags-with-count.json';
import tagsData from '~/dist/tags.json';

function isTagIndex(value: unknown): value is TagIndex {
  return isObject(value) && Object.values(value).every(isStringArray);
}

function isTagCountsArray(value: unknown): value is TagCounts[] {
  return (
    Array.isArray(value) &&
    value.every((tag) => isObject(tag) && typeof tag.name === 'string' && typeof tag.count === 'number')
  );
}

export const getTagsJson = createEagerSource(tagsData, isTagIndex, 'tags');

export const getTagsWithCount = createEagerSource(tagsWithCountData, isTagCountsArray, 'tags-with-count');
