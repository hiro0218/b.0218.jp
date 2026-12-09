import { availableParallelism } from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Post, PostSimilarityIndex, TagSimilarityScores } from '@/types/source';
import { getTokenizer } from '../shared/morphology';
import {
  calculateBm25Idf,
  calculateDocFrequency,
  calculateIdfWeightedJaccard,
  calculateSublinearTf,
  filterRareTerms,
} from './scoring';
import { extractTextFromPost, preprocessText } from './textProcessing';

const SIMILARITY_LIMIT = 6;
const MIN_SIMILARITY_SCORE = 0.05;
const MAX_SIMILARITY_CANDIDATES = 50;
const TAG_WEIGHT = 0.6;
const CONTENT_WEIGHT = 0.4;
const RECENCY_BONUS_FACTOR = 0.1;
const RECENCY_DECAY_MS = 30 * 24 * 60 * 60 * 1000;
const TAG_SIMILARITY_BASE_THRESHOLD = 0.5;
const TAG_SIMILARITY_JACCARD_WEIGHT = 0.4;
const TAG_SIMILARITY_RELATED_WEIGHT = 0.6;

const MAX_TOKENIZE_WORKERS = 4;
const MIN_POSTS_FOR_WORKER_TOKENIZATION = 16;

/** 類似度の計算に要る記事ごとの値。並行する配列や辞書に分けず、1 つの記事に 1 つ持たせる */
type Doc = {
  slug: string;
  tags: string[];
  /** sortedTags に関連が載っているタグだけ */
  validTags: string[];
  vector: Map<string, number>;
  norm: number;
  timestamp: number | null;
};

/** texts と同じ順のトークン列を返す。worker の失敗はビルドの失敗にする */
function runTokenizeWorker(texts: string[]): Promise<string[][]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'preprocessWorker.ts'), {
      execArgv: ['--require', 'esbuild-register'],
    });

    // 完了後の exit による reject は、settle 済みの Promise では無視されるため、完了の旗を持たない
    worker.once('message', (tokens: string[][]) => {
      void worker.terminate();
      resolve(tokens);
    });
    worker.once('error', reject);
    worker.once('exit', (code) => reject(new Error(`tokenize worker exited with code ${code}`)));
    worker.postMessage(texts);
  });
}

async function tokenizePosts(posts: Post[]): Promise<string[][]> {
  const texts = posts.map(extractTextFromPost);
  const workerCount =
    texts.length < MIN_POSTS_FOR_WORKER_TOKENIZATION
      ? 1
      : Math.min(MAX_TOKENIZE_WORKERS, Math.max(1, availableParallelism() - 1));

  if (workerCount === 1) {
    const tokenizer = await getTokenizer();

    return texts.map((text) => preprocessText(text, tokenizer));
  }

  const chunkSize = Math.ceil(texts.length / workerCount);
  const chunks = Array.from({ length: workerCount }, (_, i) => texts.slice(i * chunkSize, (i + 1) * chunkSize));

  return (await Promise.all(chunks.map(runTokenizeWorker))).flat();
}

function toTimestamp(post: Post): number | null {
  for (const value of [post.updated, post.date]) {
    const time = value ? new Date(value).getTime() : Number.NaN;

    if (!Number.isNaN(time)) return time;
  }

  return null;
}

function createDocs(posts: Post[], tokens: string[][], sortedTags: TagSimilarityScores): Doc[] {
  const idf = calculateBm25Idf(posts.length, filterRareTerms(calculateDocFrequency(tokens)));

  return posts.map((post, index): Doc => {
    const tf = calculateSublinearTf(tokens[index]);
    const vector = new Map<string, number>();
    let normSum = 0;

    for (const word in tf) {
      const weight = idf[word];

      if (weight === undefined) continue;

      const value = tf[word] * weight;

      vector.set(word, value);
      normSum += value * value;
    }

    return {
      slug: post.slug,
      tags: post.tags,
      validTags: post.tags.filter((tag) => sortedTags[tag]),
      vector,
      norm: Math.sqrt(normSum),
      timestamp: toTimestamp(post),
    };
  });
}

function calculateCosineSimilarity(a: Doc, b: Doc): number {
  // 小さい方のベクトルを走査して効率化する
  const [smaller, larger] = a.vector.size <= b.vector.size ? [a.vector, b.vector] : [b.vector, a.vector];
  let dotProduct = 0;

  for (const [word, value] of smaller) {
    const other = larger.get(word);

    if (other !== undefined) {
      dotProduct += value * other;
    }
  }

  return Math.min(1, dotProduct / (a.norm * b.norm));
}

function calculateTagSimilarity(
  a: Doc,
  b: Doc,
  sortedTags: TagSimilarityScores,
  tagIdf: Record<string, number>,
): number {
  if (a.validTags.length === 0 || b.validTags.length === 0) return 0;

  const threshold = TAG_SIMILARITY_BASE_THRESHOLD * (1 - 0.1 * Math.min(a.validTags.length, b.validTags.length));
  let relatedScoreSum = 0;
  let relatedCount = 0;

  for (const tagA of a.validTags) {
    for (const tagB of b.validTags) {
      const score = sortedTags[tagA][tagB];

      // score の有無だけで判定しない。タグが 11 個以上だと threshold が負になり、スコア 0 も通ってしまう
      if (score && score >= threshold) {
        relatedScoreSum += score;
        relatedCount++;
      }
    }
  }

  const relatedScore = relatedCount > 0 ? relatedScoreSum / relatedCount : 0;

  return (
    calculateIdfWeightedJaccard(a.validTags, b.validTags, tagIdf) * TAG_SIMILARITY_JACCARD_WEIGHT +
    relatedScore * TAG_SIMILARITY_RELATED_WEIGHT
  );
}

function calculatePostSimilarity(
  candidate: Doc,
  target: Doc,
  sortedTags: TagSimilarityScores,
  tagIdf: Record<string, number>,
): number {
  const tagScore = calculateTagSimilarity(candidate, target, sortedTags, tagIdf);
  const contentScore = calculateCosineSimilarity(candidate, target);
  const recencyBonus =
    candidate.timestamp === null || target.timestamp === null
      ? 0
      : RECENCY_BONUS_FACTOR * Math.max(0, 1 - Math.abs(candidate.timestamp - target.timestamp) / RECENCY_DECAY_MS);

  return Math.round((TAG_WEIGHT * tagScore + CONTENT_WEIGHT * contentScore) * (1 + recencyBonus) * 10000) / 10000;
}

/** 共通タグが多い順に、上位の候補の添字を返す。候補が 2 件に満たないときは空 */
function findCandidateIndices(target: Doc, targetIndex: number, docIndicesByTag: Map<string, Set<number>>): number[] {
  // target.tags の重複は除かない。重複したタグは共通タグ数に 2 回数える
  const commonTagCounts = new Map<number, number>();

  for (const tag of target.tags) {
    for (const index of docIndicesByTag.get(tag) ?? []) {
      if (index !== targetIndex) {
        commonTagCounts.set(index, (commonTagCounts.get(index) ?? 0) + 1);
      }
    }
  }

  if (commonTagCounts.size < 2) return [];

  // sort は安定で、共通タグ数が同じ候補は commonTagCounts の挿入順(タグ順、記事順)のまま残る。構築順を変えると同順位の並びが変わる
  return Array.from(commonTagCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, MAX_SIMILARITY_CANDIDATES)
    .map(([index]) => index);
}

/**
 * 各記事に対して関連度の高い記事を計算し、類似度スコアを返す
 *
 * @param posts - 全記事の配列。slug は一意で、tags を持つ
 * @param sortedTags - タグ間の類似度スコアマップ
 * @returns 記事スラッグをキーとし、関連記事スラッグとスコアのマップを値とする配列
 */
export async function getRelatedPosts(posts: Post[], sortedTags: TagSimilarityScores): Promise<PostSimilarityIndex> {
  const docs = createDocs(posts, await tokenizePosts(posts), sortedTags);

  const docIndicesByTag = new Map<string, Set<number>>();
  for (const [index, doc] of docs.entries()) {
    for (const tag of new Set(doc.tags)) {
      docIndicesByTag.set(tag, (docIndicesByTag.get(tag) ?? new Set<number>()).add(index));
    }
  }

  const tagIdf = calculateBm25Idf(
    docs.length,
    Object.fromEntries(Array.from(docIndicesByTag, ([tag, indices]) => [tag, indices.size])),
  );

  return Object.fromEntries(
    docs.flatMap((target, targetIndex): [string, Record<string, number>][] => {
      if (target.norm === 0) return [];

      // sort は安定で、同点の候補は findCandidateIndices の順のまま残る
      const related = findCandidateIndices(target, targetIndex, docIndicesByTag)
        .map((index) => docs[index])
        .filter((candidate) => candidate.norm !== 0)
        .map((candidate): [string, number] => [
          candidate.slug,
          calculatePostSimilarity(candidate, target, sortedTags, tagIdf),
        ])
        .filter(([, score]) => score >= MIN_SIMILARITY_SCORE)
        .sort(([, a], [, b]) => b - a)
        .slice(0, SIMILARITY_LIMIT);

      return related.length === 0 ? [] : [[target.slug, Object.fromEntries(related)]];
    }),
  );
}
