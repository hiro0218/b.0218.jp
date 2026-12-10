import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { configDefaults, defineConfig } from 'vitest/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': join(__dirname, 'src'),
      '~': join(__dirname, ''),
    },
  },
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
          name: 'unit',
          globals: true,
          environment: 'jsdom',
          // vmThreads・vmForks と isolate: false にはしない。どれも unit テストが落ちる
          pool: 'threads',
          // vi.spyOn と vi.stubGlobal を各テストの前に戻すので、置き換えは beforeEach かテストの中で行う(トップレベルと beforeAll の置き換えは、最初のテストの前に消える)
          restoreMocks: true,
          unstubGlobals: true,
          include: ['**/*.test.{js,ts,jsx,tsx}'],
          // .claude/worktrees は別ブランチの作業ツリーで、自分の node_modules を持つため、拾うと React が二重になって落ちる
          exclude: [...configDefaults.exclude, '.claude/**'],
        },
      },
      {
        extends: true,
        // .storybook/main.ts の stories を、Chromium のテストとして実行する
        plugins: [storybookTest({ configDir: join(__dirname, '.storybook') })],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
