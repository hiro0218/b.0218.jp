'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { PostMokuji } from '@/components/Page/Post/Mokuji';
import { css, cx } from '@/ui/styled';
import { ArticleAd } from './ArticleAd';

type ClientProps = {
  children: ReactNode;
};

export function Client({ children }: ClientProps) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // 新しいページの Twitter ウィジェットを読み込むため、pathname が変わるたびにこの effect を再実行する
  useEffect(() => {
    if (!ref.current) {
      return;
    }

    // twttr?. の ? を外さない。widgets.js は Page/Post/Content.tsx が tweet を含む記事だけで読み込むため、twttr が無い記事がある
    window.twttr?.widgets.load(ref.current);
  }, [pathname]);

  return (
    <div>
      <PostMokuji className={mokujiStyle} refContent={ref} />
      {/* e-content を .post-content に付けない。広告分割で本文が複数の .post-content に分かれるため、全体を包むこの要素だけに付ける */}
      <section className={cx('e-content', contentStyle)} ref={ref}>
        {children}
      </section>
      <ArticleAd />
    </div>
  );
}

// 1024px 以上は上の余白を付けない。目次が PostInner の 2 列目に重なる（PostMokuji の absolute）ため
const mokujiStyle = css`
  margin-top: var(--spacing-400);

  @media (--isPostTwoColumn) {
    margin-top: 0;
  }
`;

const contentStyle = css`
  margin-top: var(--spacing-page);
`;
