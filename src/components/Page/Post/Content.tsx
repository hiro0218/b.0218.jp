import Script from 'next/script';
import { Fragment } from 'react';
import { parser } from '@/components/Page/_shared/HTMLParser';
import type { Post } from '@/types/source';
import { ArticleAd } from './Content/ArticleAd';
import { Client } from './Content/Client';
import { splitContentForAds } from './Content/splitContentForAds';

type ContentProps = {
  content: Post['content'];
};

export function PostContent({ content }: ContentProps) {
  const sections = splitContentForAds(parser(content));
  const hasTweet = content.includes('twitter-tweet');

  return (
    <>
      {hasTweet && <Script src="https://platform.twitter.com/widgets.js" strategy="lazyOnload" />}
      <Client>
        {sections.map((section, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- sections は記事本文から静的に導出され、レンダリング中に順序や件数が変わらない
          <Fragment key={index}>
            {index > 0 ? <ArticleAd /> : null}
            <div className="post-content">{section}</div>
          </Fragment>
        ))}
      </Client>
    </>
  );
}
