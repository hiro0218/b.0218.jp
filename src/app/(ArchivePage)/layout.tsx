import type { ReactNode } from 'react';
import { SectionInner } from '@/components/UI/Layout/SectionInner';
import { Stack } from '@/components/UI/Layout/Stack';

type Props = {
  children: ReactNode;
};

export default function ArchivePageLayout({ children }: Props) {
  return (
    <SectionInner size="default">
      <Stack as="section" gap="title">
        {children}
      </Stack>
    </SectionInner>
  );
}
