import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { type Lhr, summarize } from './cwv-summary';

type Metrics = { lcp: number; cls: number; fcp: number; tbt: number };

// 4 指標がすべて good になる値。しきい値の境界を試す指標だけを上書きして使う。
const GOOD: Metrics = { lcp: 2000, cls: 0.01, fcp: 1000, tbt: 50 };

// 集計が読むフィールドだけを持つ LHR を作る。fetchTime は並び順のテストだけが、formFactor は端末のテストだけが明示し、他は既定値でよい。
const makeLhr = (
  path: string,
  metrics: Metrics,
  { fetchTime = '2026-10-05T00:00:00Z', formFactor = 'mobile' } = {},
): Lhr => ({
  fetchTime,
  requestedUrl: `http://127.0.0.1:3101${path}`,
  lighthouseVersion: '13.5.0',
  configSettings: { formFactor, throttlingMethod: 'simulate', blockedUrlPatterns: ['*ads.example*'] },
  audits: {
    'largest-contentful-paint': { numericValue: metrics.lcp },
    'cumulative-layout-shift': { numericValue: metrics.cls },
    'first-contentful-paint': { numericValue: metrics.fcp },
    'total-blocking-time': { numericValue: metrics.tbt },
  },
});

test('3 回測ったページの場合、各指標の中央値を表示する', () => {
  const reports = [
    makeLhr('/', { lcp: 2000, cls: 0.01, fcp: 1000, tbt: 10 }),
    makeLhr('/', { lcp: 8000, cls: 0, fcp: 5000, tbt: 500 }),
    makeLhr('/', { lcp: 2200, cls: 0.02, fcp: 1200, tbt: 20 }),
  ];

  expect(summarize(reports)).toContain('| `/` | 🟢 2.20 s | 🟢 0.010 | 🟢 1.20 s | 🟢 20 ms |');
});

test.each([
  ['LCP が 2500ms の場合、good と判定する', { lcp: 2500 }, '🟢 2.50 s'],
  ['LCP が 2501ms の場合、needs improvement と判定する', { lcp: 2501 }, '🟡 2.50 s'],
  ['LCP が 4000ms の場合、needs improvement と判定する', { lcp: 4000 }, '🟡 4.00 s'],
  ['LCP が 4001ms の場合、poor と判定する', { lcp: 4001 }, '🔴 4.00 s'],
  ['CLS が 0.1 の場合、good と判定する', { cls: 0.1 }, '🟢 0.100'],
  ['CLS が 0.101 の場合、needs improvement と判定する', { cls: 0.101 }, '🟡 0.101'],
  ['CLS が 0.25 の場合、needs improvement と判定する', { cls: 0.25 }, '🟡 0.250'],
  ['CLS が 0.251 の場合、poor と判定する', { cls: 0.251 }, '🔴 0.251'],
  ['FCP が 1500ms の場合、good と判定する', { fcp: 1500 }, '🟢 1.50 s'],
  ['FCP が 1501ms の場合、needs improvement と判定する', { fcp: 1501 }, '🟡 1.50 s'],
  ['FCP が 3000ms の場合、needs improvement と判定する', { fcp: 3000 }, '🟡 3.00 s'],
  ['FCP が 3001ms の場合、poor と判定する', { fcp: 3001 }, '🔴 3.00 s'],
  ['TBT が 200ms の場合、good と判定する', { tbt: 200 }, '🟢 200 ms'],
  ['TBT が 201ms の場合、needs improvement と判定する', { tbt: 201 }, '🟡 201 ms'],
  ['TBT が 600ms の場合、needs improvement と判定する', { tbt: 600 }, '🟡 600 ms'],
  ['TBT が 601ms の場合、poor と判定する', { tbt: 601 }, '🔴 601 ms'],
])('%s', (_name, override, expected) => {
  const report = makeLhr('/', { ...GOOD, ...override });

  expect(summarize([report])).toContain(expected);
});

test('ページは渡された並びの順に表へ出す', () => {
  // fetchTime は並びと逆にしておき、fetchTime で並べ替えていないことを確かめる
  const reports = [
    makeLhr('/', GOOD, { fetchTime: '2026-10-05T00:00:02Z' }),
    makeLhr('/archive', GOOD, { fetchTime: '2026-10-05T00:00:01Z' }),
  ];

  const table = summarize(reports);

  expect(table.indexOf('| `/` |')).toBeLessThan(table.indexOf('| `/archive` |'));
});

test('SP と PC がある場合、測定順によらず SP、PC の順に表を出す', () => {
  // PC を先に測った入力にしておく
  const reports = [
    makeLhr('/', GOOD, { fetchTime: '2026-10-05T00:00:01Z', formFactor: 'desktop' }),
    makeLhr('/', GOOD, { fetchTime: '2026-10-05T00:00:02Z', formFactor: 'mobile' }),
  ];

  const table = summarize(reports);

  expect(table.indexOf('### SP(モバイル)')).toBeGreaterThanOrEqual(0);
  expect(table.indexOf('### SP(モバイル)')).toBeLessThan(table.indexOf('### PC(デスクトップ)'));
});

test('PC の場合、TBT は PC 用の境界で、LCP は端末共通の境界で判定する', () => {
  // TBT 151ms は SP では good(200ms 以下)、PC では needs improvement(150ms 超)になる。
  const metrics = { ...GOOD, lcp: 2501, tbt: 151 };
  const reports = [makeLhr('/', metrics, { formFactor: 'mobile' }), makeLhr('/', metrics, { formFactor: 'desktop' })];

  const [mobile, desktop] = summarize(reports).split('### PC(デスクトップ)');

  expect(mobile).toContain('| `/` | 🟡 2.50 s | 🟢 0.010 | 🟢 1.00 s | 🟢 151 ms |');
  expect(desktop).toContain('| `/` | 🟡 2.50 s | 🟢 0.010 | 🟢 1.00 s | 🟡 151 ms |');
});

test('2 端末を 3 回ずつ測った場合、端末ごとに中央値を出し、回数は 3 回と書く', () => {
  const measure = (formFactor: string, lcps: number[]) =>
    lcps.map((lcp) => makeLhr('/', { ...GOOD, lcp }, { formFactor }));
  // 端末をまたいで中央値を取ると 2.10 s になり、回数を数えると 6 回になる値にしておく
  const reports = [...measure('mobile', [3000, 9000, 3200]), ...measure('desktop', [1000, 1200, 1100])];

  const [mobile, desktop] = summarize(reports).split('### PC(デスクトップ)');

  expect(mobile).toContain('3.20 s');
  expect(desktop).toContain('1.10 s');
  expect(desktop).toContain('3 回測った中央値');
});

test('ページごとの測定回数が揃っていない場合、エラーを投げる', () => {
  const reports = [makeLhr('/', GOOD), makeLhr('/', GOOD), makeLhr('/archive', GOOD)];

  expect(() => summarize(reports)).toThrow('揃っていません');
});

test('PC だけの場合、SP の表と境界は出さない', () => {
  const note = summarize([makeLhr('/', GOOD, { formFactor: 'desktop' })]);

  expect(note).toContain('### PC(デスクトップ)');
  expect(note).not.toContain('SP');
});

test('測定条件を注記に含める', () => {
  const reports = [makeLhr('/', GOOD), makeLhr('/', GOOD), makeLhr('/', GOOD)];

  const note = summarize(reports);

  expect(note).toContain('Lighthouse 13.5.0 (simulate)');
  expect(note).toContain('3 回測った中央値');
  expect(note).toContain('ブロックして測った');
});

test('注記を作る場合、判定の境界を端末ごとに、絵文字と不等号つきで含める', () => {
  const reports = [makeLhr('/', GOOD, { formFactor: 'mobile' }), makeLhr('/', GOOD, { formFactor: 'desktop' })];

  const note = summarize(reports);

  expect(note).toContain(
    'SP(モバイル)の境界: LCP 🟢 ≤ 2.50 s / 🔴 > 4.00 s、CLS 🟢 ≤ 0.100 / 🔴 > 0.250、FCP 🟢 ≤ 1.50 s / 🔴 > 3.00 s、TBT 🟢 ≤ 200 ms / 🔴 > 600 ms',
  );
  expect(note).toContain(
    'PC(デスクトップ)の境界: LCP 🟢 ≤ 2.50 s / 🔴 > 4.00 s、CLS 🟢 ≤ 0.100 / 🔴 > 0.250、FCP 🟢 ≤ 1.50 s / 🔴 > 3.00 s、TBT 🟢 ≤ 150 ms / 🔴 > 350 ms',
  );
});

test('ブロックしたパターンが無い場合、ブロックした旨を注記に含めない', () => {
  const report = makeLhr('/', GOOD);
  report.configSettings.blockedUrlPatterns = [];

  expect(summarize([report])).not.toContain('ブロックして測った');
});

test('レポートが無い場合、エラーを投げる', () => {
  expect(() => summarize([])).toThrow('レポートがありません');
});

test('指標が欠けたレポートの場合、ページと指標名を含むエラーを投げる', () => {
  const report = { ...makeLhr('/archive', GOOD), audits: {} };

  expect(() => summarize([report])).toThrow('/archive の largest-contentful-paint');
});

test('境界が未定義の formFactor のレポートの場合、その名前を含むエラーを投げる', () => {
  const report = makeLhr('/', GOOD, { formFactor: 'tablet' });

  expect(() => summarize([report])).toThrow('tablet');
});

// import して summarize を呼ぶだけにしない。CI は依存を入れずに node で直接実行するため、
// Node が型を取り除けない構文や、実行の判定の誤りは、import では見つからない。
// scripts/ のまま実行しない。手元の node_modules が見つかり、依存を足した誤りを見逃すため
test('node で直接実行した場合、ディレクトリの LHR を集計した表を標準出力へ出す', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cwv-summary-'));
  const script = join(dir, 'cwv-summary.ts');
  const report = makeLhr('/', GOOD);

  try {
    copyFileSync(join(import.meta.dirname, 'cwv-summary.ts'), script);
    writeFileSync(join(dir, 'mobile-01-1.json'), JSON.stringify(report));
    const output = execFileSync(process.execPath, [script, dir], {
      encoding: 'utf8',
      stdio: 'pipe',
    });

    expect(output).toBe(summarize([report]));
  } finally {
    rmSync(dir, { recursive: true });
  }
});
