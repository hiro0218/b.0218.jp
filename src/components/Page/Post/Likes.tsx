'use client';

import { useEffect, useId, useState } from 'react';
import { AVATAR_SIZE_PX, Avatar, AvatarGroup } from '@/components/UI/Avatar/Avatar';
import { Heading } from '@/components/UI/Heading';
import { Stack } from '@/components/UI/Layout/Stack';
import { WEBMENTION } from '@/constants';
import { LIKE_PROPERTY, type Like, parseLikes } from './Likes/parse';

type Props = {
  url: string;
};

/**
 * サーバー側で取得しない。ビルド成果が動的になるため
 * @summary 記事への Webmention いいね一覧
 */
export function PostLikes({ url }: Props) {
  const headingId = useId();
  const [likes, setLikes] = useState<Like[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    fetchLikes(url, controller.signal)
      .then(setLikes)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        // console.error にしない。webmention.io の不調や通信の遮断は想定内の失敗で、error にすると Next.js の dev overlay が Issue を出し続けるため
        console.warn('Failed to load likes:', error);
        setLikes([]);
      });

    return () => {
      controller.abort();
    };
  }, [url]);

  // 届くまで、また 0 件のときに null を返さない。届いた時点で場所を作ると、下の関連記事が押し下がる
  return (
    <div style={slotStyle}>
      {likes.length > 0 ? (
        <Stack aria-labelledby={headingId} as="section" gap={300}>
          <Heading as="h2" className="sr-only" id={headingId}>
            {likes.length === 1 ? '1 Like' : `${likes.length} Likes`}
          </Heading>
          <AvatarGroup>
            {likes.map((like) => (
              <Avatar key={like.id} name={like.authorName} src={like.authorPhoto} />
            ))}
          </AvatarGroup>
        </Stack>
      ) : null}
    </div>
  );
}

// アバター 1 行の高さ
const slotStyle = { minHeight: AVATAR_SIZE_PX };

async function fetchLikes(targetUrl: string, signal: AbortSignal): Promise<Like[]> {
  const requestUrl = `${WEBMENTION.mentionsApi}?${new URLSearchParams({
    target: targetUrl,
    'wm-property': LIKE_PROPERTY,
    'per-page': '50',
  })}`;
  const response = await fetch(requestUrl, { signal });

  if (!response.ok) {
    console.warn('Failed to load likes:', response.status);
    return [];
  }

  return parseLikes(await response.json());
}
