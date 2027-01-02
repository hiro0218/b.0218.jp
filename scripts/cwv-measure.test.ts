import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// Lighthouse と sleep をスタブに差し替え、通信も待機もせずにスクリプトを丸ごと実行する。
const SCRIPT_PATH = join(import.meta.dirname, 'cwv-measure.sh');
const BASE = 'https://preview.example.workers.dev';

type Request = { url: string; statusCode: number };
/** Lighthouse の 1 回の実行。page-error は、ページ自体が 404 で異常終了する場合を表す */
type Run = 'page-error' | Request[];

// n 回目の呼び出しで FIXTURES/<n>.json を LHR として書き出す。無ければ last.json を使う
const LIGHTHOUSE_STUB = String.raw`#!/usr/bin/env bash
set -euo pipefail
count=$(($(cat "$FIXTURES/count") + 1))
echo "$count" > "$FIXTURES/count"
fixture="$FIXTURES/$count.json"
[[ -f "$fixture" ]] || fixture="$FIXTURES/last.json"
for arg in "$@"; do
  case "$arg" in --output-path=*) cp "$fixture" "${'$'}{arg#--output-path=}" ;; esac
done
if grep -q runtimeError "$fixture"; then
  echo 'Runtime error encountered: (Status code: 404)' >&2
  exit 1
fi
`;

const toLhr = (run: Run) =>
  run === 'page-error'
    ? { runtimeError: { code: 'ERRORED_DOCUMENT_REQUEST' } }
    : { audits: { 'network-requests': { details: { items: run } } } };

const OK: Run = [{ url: `${BASE}/`, statusCode: 200 }];

/** 1 つの分担だけを測る。runs を使い切ったあとは、last の結果を繰り返す */
const measure = ({ runs = [], last = OK }: { runs?: Run[]; last?: Run }) => {
  const dir = mkdtempSync(join(tmpdir(), 'cwv-measure-'));

  try {
    const binDir = join(dir, 'bin');
    const outDir = join(dir, 'out');
    mkdirSync(binDir);
    writeFileSync(join(binDir, 'lighthouse'), LIGHTHOUSE_STUB, { mode: 0o755 });
    writeFileSync(join(binDir, 'sleep'), '#!/usr/bin/env bash\n', { mode: 0o755 });
    writeFileSync(join(dir, 'count'), '0');
    writeFileSync(join(dir, 'last.json'), JSON.stringify(toLhr(last)));
    for (const [index, run] of runs.entries()) {
      writeFileSync(join(dir, `${index + 1}.json`), JSON.stringify(toLhr(run)));
    }

    const result = spawnSync('bash', [SCRIPT_PATH, join(binDir, 'lighthouse'), outDir, BASE, '1/12'], {
      encoding: 'utf8',
      env: Object.fromEntries<string>([
        ['PATH', `${binDir}:${process.env.PATH ?? ''}`],
        ['FIXTURES', dir],
      ]) as NodeJS.ProcessEnv,
    });
    const firstReport = join(outDir, 'desktop-01-1.json');
    return {
      status: result.status,
      output: result.stdout + result.stderr,
      firstReport: existsSync(firstReport) ? JSON.parse(readFileSync(firstReport, 'utf8')) : null,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test('ページが一時的に 404 を返した場合、測り直した結果を残す', () => {
  const { status, firstReport } = measure({ runs: ['page-error', 'page-error'] });

  expect(status).toBe(0);
  expect(firstReport).toEqual(toLhr(OK));
});

test('ページは 200 でも自サイトの JS が 404 だった場合、測り直した結果を残す', () => {
  const missingChunk = { url: `${BASE}/_next/static/chunks/a.js`, statusCode: 404 };
  const { status, firstReport } = measure({ runs: [[...OK, missingChunk]] });

  expect(status).toBe(0);
  expect(firstReport).toEqual(toLhr(OK));
});

test('外部のファイルだけが 404 だった場合、その測定をそのまま使う', () => {
  const withExternalError: Run = [...OK, { url: 'https://external.example/a.js', statusCode: 404 }];
  const { status, firstReport } = measure({ runs: [withExternalError] });

  expect(status).toBe(0);
  expect(firstReport).toEqual(toLhr(withExternalError));
});

test('404 が続く場合、測れなかったページを示して失敗する', () => {
  const { status, output } = measure({ last: 'page-error' });

  expect(status).toBe(1);
  expect(output).toContain('::error::desktop の / を');
});

test('自サイトの JS の 404 が続く場合、その URL を示して失敗する', () => {
  const url = `${BASE}/_next/static/chunks/a.js`;
  const { status, output } = measure({ last: [...OK, { url, statusCode: 404 }] });

  expect(status).toBe(1);
  expect(output).toContain(`404 ${url}`);
});
