import type { Metadata } from 'next';
import { getTagArchiveMetadata, TagArchivePage } from '@/app/(ArchivePage)/tags/[slug]/_lib/tagArchivePage';
import { getRoutableTagStaticParams } from '@/lib/tag/routing';

type Params = Promise<{ slug: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return getRoutableTagStaticParams();
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;

  return getTagArchiveMetadata({ slug });
}

export default async function Page({ params }: { params: Params }) {
  const { slug } = await params;

  return <TagArchivePage slug={slug} />;
}
