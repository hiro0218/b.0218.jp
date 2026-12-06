'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

type TweetLoaderProps = {
  contentRef: React.RefObject<HTMLDivElement | null>;
};

export function TweetLoader({ contentRef }: TweetLoaderProps) {
  const pathname = usePathname();

  // 新しいページの Twitter ウィジェットを読み込むため、pathname が変わるたびにこの effect を再実行する
  useEffect(() => {
    if (!contentRef.current) {
      return;
    }

    // twttr?. の ? を外さない。widgets.js は Page/Post/Content.tsx が tweet を含む記事だけで読み込むため、twttr が無い記事がある
    window.twttr?.widgets.load(contentRef.current);
  }, [pathname, contentRef]);

  return null;
}
