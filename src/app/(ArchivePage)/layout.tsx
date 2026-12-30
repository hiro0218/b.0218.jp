import type { ReactNode } from 'react';
import { titleSection } from '@/components/Page/_shared/pageSections';
import { SectionInner } from '@/components/UI/Layout/SectionInner';

type Props = {
  children: ReactNode;
};

export default function ArchivePageLayout({ children }: Props) {
  return (
    <SectionInner size="default">
      <section className={titleSection}>{children}</section>
    </SectionInner>
  );
}
