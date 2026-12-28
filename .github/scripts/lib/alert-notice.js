/** 次の実行が、このコメントに警告があったことを見分けるための目印 */
export const ALERT_MARKER = '<!-- bundle-increase-alert -->';

const MAX_CAUSES = 5;
const COVERED_RATIO = 0.95;

/**
 * @typedef {object} Notice
 * @property {ReturnType<import('./alert.js').deriveState>} state
 * @property {import('./alert.js').Alert[] | null} alerts - 比較元が無ければ null
 * @property {number} threshold - バイト
 */

/**
 * @param {Notice} notice
 * @returns {string} コメントの見出しの直後に入れる Markdown。伝えることが無ければ空文字
 */
export function renderNotice({ state, alerts, threshold }) {
  switch (state) {
    case 'alert':
      return `${renderAlertBlock(alerts, threshold)}\n\n${renderDetails(alerts)}\n\n${ALERT_MARKER}\n\n`;
    case 'resolved':
      return `> [!TIP]\n> 前回の計測ではしきい値を超えていた初期 JS の増加が、${formatSize(threshold)} 以内に戻った。\n\n`;
    case 'unknown':
      // 目印を外さない。外すと、比較元が戻った次の実行で、増加が解消したことを伝えられないため
      return `> [!NOTE]\n> 前回の計測では、初期 JS の増加がしきい値(${formatSize(threshold)})を超えていた。今回は比較元の計測が無いため、解消したかを判定できない。\n\n${ALERT_MARKER}\n\n`;
    default:
      return '';
  }
}

/**
 * @param {Notice} notice
 * @returns {string} ジョブのサマリーに書く Markdown。伝えることが無いときも、判定の結果を 1 文で返す
 */
export function renderSummary(notice) {
  if (notice.state !== 'none') return renderNotice(notice);
  if (!notice.alerts) return '比較元の計測が無いため、初期 JS の増加を判定していない。\n';
  return `初期 JS が ${formatSize(notice.threshold)} を超えて増えたルートは無い。\n`;
}

function renderAlertBlock(alerts, threshold) {
  const items = alerts.map(({ routes, delta, causes }) => {
    const names = selectMainCauses(causes).map(({ name }) => `\`${name}\``);
    const cause = names.length > 0 ? `原因は ${names.join('、')}` : '原因のモジュールは特定できない';
    return `> - **+${formatSize(delta)}**: ${routes.map(({ route }) => `\`${route}\``).join('、')}(${routes.length} ルート)。${cause}`;
  });

  const heading = `> [!WARNING]\n> **初期 JS が、しきい値(${formatSize(threshold)})を超えて増えた。**\n>`;
  return [heading, ...items].join('\n');
}

function renderDetails(alerts) {
  return `<details>
<summary>増加の内訳と直し方</summary>

${alerts.map(renderAlertDetail).join('\n\n')}

サイズは gzip 後の値である。原因ごとの値は、モジュールを 1 つずつ圧縮した推定値なので、合計はルートの増加量と一致しない。import 経路は、最短の 1 本だけを示す。

</details>`;
}

function renderAlertDetail({ routes, delta, causes, unexplainedBytes }) {
  const rows = routes.map(
    ({ route, before, after }) => `| \`${route}\` | ${formatSize(before)} | ${formatSize(after)} |`,
  );
  const mainCauses = selectMainCauses(causes);
  const restCount = causes.length - mainCauses.length;

  return [
    `#### +${formatSize(delta)}`,
    '',
    '| ルート | 比較元 | この PR |',
    '| --- | --- | --- |',
    ...rows,
    '',
    ...(causes.length > 0 ? mainCauses.map(renderCause) : [UNKNOWN_CAUSE]),
    ...(restCount > 0
      ? [`- ほかの原因 ${restCount} 件の合計: +${formatSize(sumDelta(causes.slice(-restCount)))}`]
      : []),
    ...(causes.length > 0 && unexplainedBytes > 0
      ? [`- +${formatSize(unexplainedBytes)} は、どのモジュールによるものか特定できない`]
      : []),
  ].join('\n');
}

const UNKNOWN_CAUSE =
  '- 原因のモジュールは特定できない。比較元か今回の計測に、モジュール別の内訳が無いときに起きる。比較元とこの PR のブランチで `npm run build:analyzer` を実行し、内訳を比べる';

function renderCause(cause) {
  const { name, delta, isNew, importer, chain } = cause;
  return [
    `- \`${name}\`: +${formatSize(delta)}${isNew ? '(初期 JS に新しく入った)' : ''}`,
    ...(importer ? [`  - import しているファイル: \`${importer}\``] : []),
    ...(chain.length > 1 ? [`  - import 経路: ${chain.map((path) => `\`${path}\``).join(' → ')}`] : []),
    `  - 直し方: ${suggestFix(cause)}`,
  ].join('\n');
}

function suggestFix({ isPackage, isNew }) {
  if (!isPackage) {
    return 'このファイルの差分で、新しく import したものと埋め込んだデータを確かめ、初回の表示に要らないものを外すか、`import()` で遅らせる';
  }
  if (isNew) {
    return '初回の表示に要らなければ、使うときに `next/dynamic` か `import()` で読み込む(そのファイルを `build/shared/sourceConventions.test.ts` の `LAZY_LOADERS` に足す)。初回に要るなら、使う機能だけを import するか、より小さいパッケージに替える';
  }
  return 'バージョンを上げたなら、変更履歴で増えた理由を確かめる。上げていなければ、新しく import した機能が初回の表示に要るかを見直す';
}

// 増えた原因をすべて並べない。1 つの import を足すだけで、圧縮の具合が数バイト変わるファイルも混ざるため
function selectMainCauses(causes) {
  const total = sumDelta(causes);
  return causes.filter((_, i) => i < MAX_CAUSES && sumDelta(causes.slice(0, i)) < total * COVERED_RATIO);
}

function sumDelta(causes) {
  return causes.reduce((sum, { delta }) => sum + delta, 0);
}

function formatSize(bytes) {
  return `${(bytes / 1000).toFixed(2)} kB`;
}
