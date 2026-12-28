/**
 * @typedef {object} Graph
 * @property {Map<string, string[]>} entries - ルート → 最初に読み込む client モジュールの ident
 * @property {Map<string, { path: string, imports: string[] }>} modules - ident → パスと、静的に import するモジュールの ident
 * @property {Map<string, { filename: string, source_path: string, compressed_size: number }[]>} parts - ルート → チャンクに入ったモジュール
 */

const CLIENT_OUTPUT = '[client-fs]/_next/';
const SCHEMA_VERSION = 1;

/**
 * @param {string} jsonl - `next analyze export` の出力(JSON Lines)
 * @returns {Graph}
 */
export function parseGraph(jsonl) {
  const records = jsonl
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const { meta = [], module = [], route = [], part = [] } = Object.groupBy(records, ({ type }) => type);

  // 知らない版を読み進めない。項目の形が違うと、経路の探索が途中で例外になり、比較のコメントごと出なくなるため
  if (records.length > 0 && meta[0]?.schema_version !== SCHEMA_VERSION) {
    throw new Error(`Unsupported schema_version: ${meta[0]?.schema_version}`);
  }

  return {
    entries: new Map(route.map((record) => [record.route, record.entries.flatMap(listClientModules)])),
    modules: new Map(module.map(({ ident, path, dependencies }) => [ident, { path, imports: dependencies.sync }])),
    parts: Map.groupBy(part, (record) => record.route),
  };
}

function listClientModules({ entry_kind, module_ident, client_references = [] }) {
  const references = client_references.map((reference) => reference.module_ident);
  return entry_kind === 'client_bootstrap' ? [module_ident, ...references] : references;
}

/**
 * @param {Graph} graph
 * @param {string} route
 * @param {string[]} scripts - 例: static/chunks/xxxx.js
 * @returns {Record<string, number> | undefined} モジュールのパス → 圧縮後のバイト数。グラフにチャンクが無ければ undefined
 */
export function measureModules(graph, route, scripts) {
  const chunks = new Set(scripts.map((script) => `${CLIENT_OUTPUT}${script}`));
  const parts = (graph.parts.get(route) ?? []).filter(({ filename }) => chunks.has(filename));

  // 空のオブジェクトを返さない。比較元として保存されると、次の比較で全モジュールが新しく入ったと数えられるため
  if (parts.length === 0) return undefined;

  const sizes = {};
  for (const { source_path, compressed_size } of parts) {
    sizes[source_path] = (sizes[source_path] ?? 0) + compressed_size;
  }
  return sizes;
}

/**
 * @param {Graph} graph
 * @param {string} route
 * @param {Set<string>} targets - モジュールのパス
 * @returns {string[]} targets のどれかに着く最短の経路。着かなければ空
 */
export function findImportChain(graph, route, targets) {
  const importers = new Map((graph.entries.get(route) ?? []).map((ident) => [ident, null]));

  // 別の待ち行列を持たない。Map は反復中に足した要素も足した順に返し、そのまま幅優先の探索になるため
  for (const ident of importers.keys()) {
    const { path, imports } = graph.modules.get(ident);
    if (targets.has(path)) return tracePaths(graph, importers, ident);

    for (const imported of imports) {
      if (!importers.has(imported)) importers.set(imported, ident);
    }
  }

  return [];
}

function tracePaths(graph, importers, target) {
  const paths = [];
  for (let ident = target; ident; ident = importers.get(ident)) {
    const { path } = graph.modules.get(ident);
    // 続く同じパスを重ねない。Turbopack は 1 つのファイルを export ごとのモジュールに分けるため
    if (paths[0] !== path) paths.unshift(path);
  }
  return paths;
}
