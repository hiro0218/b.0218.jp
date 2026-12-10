import * as Log from '~/build/shared/logger';

const SEED = 42;
const MAX_ITERATIONS = 100;

/**
 * 簡易 seeded PRNG（再現可能なシャッフル用）
 * LCG (Linear Congruential Generator) で [0, 1) の範囲を返す
 */
function createRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x80000000;
  };
}

/**
 * Fisher-Yates シャッフル（破壊的）
 */
function shuffle<T>(arr: T[], rand: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** 隣接ノードのラベルに重み付き投票し、最多のラベルを返す。同点時は現ラベルを保持する（安定性優先） */
function voteLabel(current: number, neighbors: Map<string, number>, label: Map<string, number>): number {
  const votes = new Map<number, number>();

  for (const [neighbor, weight] of neighbors) {
    const neighborLabel = label.get(neighbor);

    if (neighborLabel !== undefined) {
      votes.set(neighborLabel, (votes.get(neighborLabel) ?? 0) + weight);
    }
  }

  let best = current;
  for (const [candidate, weight] of votes) {
    if (weight > (votes.get(best) ?? 0)) {
      best = candidate;
    }
  }

  return best;
}

/** order の [ノード, 現在のラベル] の順にラベルを更新し、1 つでも変わったら true を返す */
function propagateOnce(
  order: [string, number][],
  adjMap: Map<string, Map<string, number>>,
  label: Map<string, number>,
): boolean {
  let changed = false;

  for (const [node, current] of order) {
    const next = voteLabel(current, adjMap.get(node) ?? new Map(), label);

    if (next !== current) {
      label.set(node, next);
      changed = true;
    }
  }

  return changed;
}

/**
 * Label Propagation によるコミュニティ検出
 *
 * 各ノードに初期ラベルを割り当て、隣接ノードの重み付き投票で
 * ラベルを伝播させることでクラスタを形成する。
 *
 * @param nodes - ノード（タグ名）の配列
 * @param adjMap - ノード間の重み付き隣接マップ
 * @returns タグ名の配列の配列（各配列が1クラスタ）。大きい順
 */
export function labelPropagation(nodes: string[], adjMap: Map<string, Map<string, number>>): string[][] {
  const label = new Map(nodes.map((node, i) => [node, i]));
  const rand = createRng(SEED);

  for (let iter = 0; propagateOnce(shuffle([...label], rand), adjMap, label); iter++) {
    if (iter + 1 === MAX_ITERATIONS) {
      Log.warn(`Label Propagation が ${MAX_ITERATIONS} 回で収束しなかった`);
      break;
    }
  }

  return [...Map.groupBy(nodes, (node) => label.get(node)).values()].sort((a, b) => b.length - a.length);
}
