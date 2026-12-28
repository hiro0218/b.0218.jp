import { findImportChain } from './graph.js';

/**
 * @typedef {Record<string, { gzip: number, modules?: Record<string, number> }>} Bundle - ルート名か `__global` → 大きさ(バイト)
 *
 * @typedef {object} Cause
 * @property {string} name - npm パッケージ名か、リポジトリのルートからのファイルのパス
 * @property {boolean} isPackage
 * @property {boolean} isNew - 比較元では、このルートの初期 JS に無かった
 * @property {number} delta - モジュールを 1 つずつ圧縮したバイト数の増加。ルートの増加量とは一致しない
 * @property {string | null} importer - 原因の手前で最後に通る、このリポジトリのファイル
 * @property {string[]} chain - ルートが最初に読み込むモジュールから原因までの import 経路
 *
 * @typedef {object} Alert
 * @property {{ route: string, before: number, after: number }[]} routes
 * @property {number} delta - 初期 JS の増加(gzip 後のバイト数)
 * @property {Cause[]} causes - 増加の大きい順。比較元か今回の計測に modules が無ければ空
 * @property {number} unexplainedBytes - delta のうち、causes の合計を超える分
 */

// 最短一致にしない。a/node_modules/b のように入れ子なら、内側の b が原因のため
const PACKAGE_PATH = /.*\bnode_modules\/((?:@[^/]+\/)?[^/]+)/;

/**
 * @param {{ base: Bundle, head: Bundle, graph: import('./graph.js').Graph, threshold: number }} params - graph は head のグラフ
 * @returns {Alert[]} 増加の大きい順
 */
export function buildAlerts({ base, head, graph, threshold }) {
  const alerts = new Map();

  for (const route of Object.keys(head)) {
    if (route === '__global' || !base[route]) continue;

    const before = measureFirstLoad(base, route);
    const after = measureFirstLoad(head, route);
    const delta = after - before;
    if (delta <= threshold) continue;

    const causes = findCauses({ base: base[route].modules, head: head[route].modules, graph, route });
    const explained = causes.reduce((sum, cause) => sum + cause.delta, 0);
    const key = JSON.stringify([delta, causes]);
    const routes = alerts.get(key)?.routes ?? [];
    alerts.set(key, {
      routes: [...routes, { route, before, after }],
      delta,
      causes,
      unexplainedBytes: Math.max(0, delta - explained),
    });
  }

  return [...alerts.values()].sort((a, b) => b.delta - a.delta);
}

/**
 * @param {{ alerts: Alert[] | null, wasAlerted: boolean }} params - alerts は、比較元が無ければ null
 * @returns {'alert' | 'resolved' | 'unknown' | 'none'}
 */
export function deriveState({ alerts, wasAlerted }) {
  if (alerts?.length) return 'alert';
  if (!wasAlerted) return 'none';
  return alerts ? 'resolved' : 'unknown';
}

function measureFirstLoad(bundle, route) {
  return bundle[route].gzip + bundle.__global.gzip;
}

function findCauses({ base, head, graph, route }) {
  if (!base || !head) return [];

  const before = sumByCause(base);

  return [...sumByCause(head)]
    .filter(([name, bytes]) => bytes > (before.get(name) ?? 0))
    .map(([name, bytes]) => {
      const grown = Object.keys(head).filter((path) => nameCause(path) === name && head[path] > (base[path] ?? 0));
      const chain = findImportChain(graph, route, new Set(grown)).map(stripProject);
      return {
        name,
        isPackage: PACKAGE_PATH.test(grown[0]),
        isNew: !before.has(name),
        delta: bytes - (before.get(name) ?? 0),
        importer: chain.slice(0, -1).findLast((path) => !PACKAGE_PATH.test(path)) ?? null,
        chain,
      };
    })
    .sort((a, b) => b.delta - a.delta);
}

function sumByCause(modules) {
  const sums = new Map();
  for (const [path, bytes] of Object.entries(modules)) {
    const name = nameCause(path);
    sums.set(name, (sums.get(name) ?? 0) + bytes);
  }
  return sums;
}

function nameCause(path) {
  return PACKAGE_PATH.exec(path)?.[1] ?? stripProject(path);
}

function stripProject(path) {
  return path.replace(/^\[project\]\//, '');
}
