import type { ReactNode } from 'react';
import { PostInner } from '@/components/Page/Post/PostInner';

type Props = {
  children: ReactNode;
};

export default function PostPageLayout({ children }: Props) {
  return (
    <PostInner>
      <section>{children}</section>
    </PostInner>
  );
}
