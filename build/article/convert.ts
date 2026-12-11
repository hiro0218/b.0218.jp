import type { Post } from '@/types/source';
import type { RawPost } from './raw';

export type ConvertRawPostDeps = {
  markdownToPostHtml: (markdown: string) => Promise<string>;
  markdownToNoteHtml: (markdown: string) => Promise<string>;
};

export async function convertRawPost(raw: RawPost, deps: ConvertRawPostDeps): Promise<Post> {
  const [content, noteContent] = await Promise.all([
    deps.markdownToPostHtml(raw.markdown).then((html) => html.trim()),
    raw.note ? deps.markdownToNoteHtml(raw.note) : Promise.resolve(''),
  ]);

  return {
    title: raw.title,
    slug: raw.slug,
    date: raw.date,
    content,
    tags: raw.tags,
    noindex: raw.noindex,
    ...(raw.updated && { updated: raw.updated }),
    ...(noteContent && { note: noteContent }),
  };
}
