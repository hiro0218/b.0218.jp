import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { configDefaults, defineConfig } from 'vitest/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 実行する環境のタイムゾーンに任せない。CI は UTC、手元は日本時間で、日付の表示を確かめるテストが CI でだけ落ちるため
process.env.TZ = 'Asia/Tokyo';

const DIST_JSON = /[\\/]dist[\\/]([\w-]+)\.json$/;
const EMPTY_DIST_ID = '\0empty-dist:';

// 手元の dist/ をテストに読ませない。CI の dist は EMPTY_DIST なので、本物の記事に頼ったテストや、EMPTY_DIST に足し忘れた JSON が CI でだけ落ちるため
const emptyDist = {
  name: 'empty-dist',
  enforce: 'pre' as const,
  resolveId(source: string) {
    const name = source.startsWith(join(__dirname, 'dist')) ? DIST_JSON.exec(source)?.[1] : undefined;
    return name && `${EMPTY_DIST_ID}${name}`;
  },
  load(id: string) {
    if (!id.startsWith(EMPTY_DIST_ID)) return undefined;
    const name = JSON.stringify(id.slice(EMPTY_DIST_ID.length));
    // EMPTY_DIST をこの設定ファイルで import しない。Vite が、設定から .ts を読む形をやめる予定だと警告するため
    return `
      import { EMPTY_DIST } from ${JSON.stringify(join(__dirname, 'build/shared/distFiles.ts'))};
      if (!Object.hasOwn(EMPTY_DIST, ${name})) {
        throw new Error('dist/' + ${name} + '.json が EMPTY_DIST に無い。build/shared/distFiles.ts の DistFiles と EMPTY_DIST に足す');
      }
      export default EMPTY_DIST[${name}];
    `;
  },
};

const chromium = {
  enabled: true,
  headless: true,
  provider: playwright({}),
  instances: [{ browser: 'chromium' as const }],
  // 既定の import map で mock を配らない。並列に動かすと vi.mock が当たらず、本物のモジュールが読まれて時々落ちるため
  importMapMocks: false,
};

// DOM を使うテスト。jsdom で動かさない。showModal・matchMedia・CSS の遷移などが無く、スタブが実際のブラウザと食い違っても気づけないため
const DOM_TESTS = [
  // 除く 3 つは DOM を使わず、React の要素か HTML の文字列を検査する
  'src/**/!(HTMLParser.integration|ThirdPartyScripts|splitContentForAds).test.tsx',
  'src/components/App/useHeaderVisibility.test.ts',
  'src/hooks/useClipboardCopy.test.ts',
  'src/lib/browser/smoothScroll.test.ts',
];

const sharedTestOptions = {
  globals: true,
  // vi.spyOn と vi.stubGlobal を各テストの前に戻すので、置き換えは beforeEach かテストの中で行う(トップレベルと beforeAll の置き換えは、最初のテストの前に消える)
  restoreMocks: true,
  unstubGlobals: true,
};

export default defineConfig({
  plugins: [emptyDist, react()],
  resolve: {
    alias: {
      '@': join(__dirname, 'src'),
      '~': join(__dirname, ''),
    },
  },
  // アイコンを事前バンドルに入れない。アイコンごとの入口が 1 つずつ別の依存になり、足した直後の実行で Vite がページを読み込み直して、テストが落ちるため
  optimizeDeps: { exclude: ['@phosphor-icons/react'] },
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.{ts,tsx}', 'build/**/*.{ts,tsx,mts}'],
      exclude: ['**/*.d.ts', 'src/stories/**'],
      // 全体で 1 つの下限にしない。build の低さに合わせると src の低下を見逃し、src に合わせると build で必ず落ちるため
      thresholds: {
        'src/**': { statements: 80, branches: 80, functions: 80, lines: 80 },
        // build は 80 にしない。起動スクリプトと worker にテストが無いため、下回らせないための値にする
        'build/**': { statements: 49, branches: 53, functions: 57, lines: 49 },
      },
    },
    projects: [
      {
        extends: true,
        test: {
          ...sharedTestOptions,
          name: 'unit',
          environment: 'node',
          // vmThreads・vmForks と isolate: false にはしない。どれも unit テストが落ちる
          pool: 'threads',
          setupFiles: ['./vitest.unit.setup.ts'],
          include: ['**/*.test.{js,ts,jsx,tsx}'],
          // .claude/worktrees は別ブランチの作業ツリーで、自分の node_modules を持つため、拾うと React が二重になって落ちる
          // _article は別リポジトリ（サブモジュール）のテストで、Vitest は suite を見つけられずに失敗する
          exclude: [...configDefaults.exclude, '.claude/**', '_article/**', ...DOM_TESTS],
        },
      },
      {
        extends: true,
        test: {
          ...sharedTestOptions,
          name: 'browser',
          // unit と同時に走らせない。CPU を取り合い、import に時間がかかるテストが 5 秒の上限を超えるため
          sequence: { groupOrder: 1 },
          include: DOM_TESTS,
          setupFiles: ['./vitest.browser.setup.ts'],
          browser: { ...chromium, screenshotFailures: false },
        },
      },
      {
        extends: true,
        // .storybook/main.ts の stories を、Chromium のテストとして実行する
        plugins: [storybookTest({ configDir: join(__dirname, '.storybook') })],
        test: {
          name: 'storybook',
          browser: chromium,
        },
      },
    ],
  },
});
