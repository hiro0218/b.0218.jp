import type { PostPopularityScores } from '@/types/source';
import { writeDist } from '~/build/shared/dist';
import { getPopularArticles } from './ga';
import { getBookmarkArticles } from './hatena';

void (async () => {
  const [bookmark, ga] = await Promise.all([getBookmarkArticles(), getPopularArticles()]);
  const scores: PostPopularityScores = {};

  for (const slug of new Set([...Object.keys(bookmark), ...Object.keys(ga)])) {
    const hatena = bookmark[slug] || 0;
    const gaCount = ga[slug] || 0;

    scores[slug] = { total: hatena + gaCount, ga: gaCount, hatena };
  }

  await writeDist(
    'posts-popular',
    Object.fromEntries(Object.entries(scores).sort(([, a], [, b]) => b.total - a.total)),
  );
})();
