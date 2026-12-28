import { expect, test } from 'vitest';
import { SITE_FEED_PATH } from '@/constants';
import { getMetadata } from './_metadata';

const page = { title: 'タイトル', description: '説明', url: 'https://example.com/page' };

test('alternates と twitter の指定がない場合、RSS の自動検出と X のアカウントを含める', () => {
  const metadata = getMetadata(page);

  expect(metadata.alternates).toEqual({ canonical: page.url, types: { 'application/rss+xml': SITE_FEED_PATH } });
  expect(metadata.twitter).toEqual({ card: 'summary', site: '@hiro0218', creator: '@hiro0218' });
});

test('twitter を指定した場合、指定していない項目を残して上書きする', () => {
  const metadata = getMetadata({ ...page, twitter: { card: 'summary_large_image' } });

  expect(metadata.twitter).toEqual({ card: 'summary_large_image', site: '@hiro0218', creator: '@hiro0218' });
});
