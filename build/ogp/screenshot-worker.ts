import { type Browser, chromium, type Page } from 'playwright-chromium';

import * as Log from '~/build/shared/logger';

import { OGP_CONFIG } from './config';
import { getOgpTheme, getThemeVariables } from './theme';
import type { Post, WorkerMessage } from './types';

const SERVER_URL = `${OGP_CONFIG.serverUrl}/`;
const VIEWPORT = { width: 1200, height: 630 };
const PAGE_GOTO_TIMEOUT = 10000;
const PAGE_RELOAD_TIMEOUT = 5000;
const FONT_WAIT_TIMEOUT = 1000;
const FONT_CHECK_INTERVAL = 50;
const CHROMIUM_ARGS = [
  '--disable-extensions',
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--no-sandbox',
  '--js-flags=--expose-gc',
];

function sendMessage(message: WorkerMessage): void {
  process.send?.(message);
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function setPostDataAndWaitForFonts(page: Page, post: Pick<Post, 'tags' | 'title'>): Promise<void> {
  await page.evaluate(
    async ({ title, variables, fontWaitTimeout, fontCheckInterval }) => {
      for (const [name, value] of variables) {
        document.documentElement.style.setProperty(name, value);
      }

      const heading = document.getElementById('title');
      if (!heading) {
        throw new Error('#title not found');
      }
      heading.textContent = title;

      const startTime = Date.now();
      while (Date.now() - startTime < fontWaitTimeout) {
        if (document.fonts.check('900 56px "Noto Sans JP"')) {
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, fontCheckInterval));
      }

      await document.fonts.ready;
    },
    {
      title: post.title,
      variables: getThemeVariables(getOgpTheme(post.tags)),
      fontWaitTimeout: FONT_WAIT_TIMEOUT,
      fontCheckInterval: FONT_CHECK_INTERVAL,
    },
  );
}

async function openPage(browser: Browser): Promise<Page> {
  const page = await browser.newPage({ bypassCSP: true, viewport: VIEWPORT });

  await page.goto(SERVER_URL, { waitUntil: 'domcontentloaded', timeout: PAGE_GOTO_TIMEOUT });

  return page;
}

/** 再読み込みし、それも失敗したら新しいページに差し替える。差し替えにも失敗したら元のページを返す */
async function recoverPage(browser: Browser, page: Page): Promise<Page> {
  const reloaded = await page.reload({ timeout: PAGE_RELOAD_TIMEOUT }).then(
    () => true,
    () => false,
  );

  if (reloaded) return page;

  let replacement = page;
  try {
    replacement = await openPage(browser);
    await page.close();
  } catch (error) {
    Log.error('Page Recovery', `Failed to recover page: ${toErrorMessage(error)}`);
  }

  return replacement;
}

/** ページを pagesPerWorker 枚開き、各ページが空いたら次の記事を撮る */
async function captureAll(browser: Browser, posts: Post[]): Promise<void> {
  const pages: Page[] = [];

  for (let i = 0; i < OGP_CONFIG.pagesPerWorker; i++) {
    const page = await openPage(browser);

    await setPostDataAndWaitForFonts(page, { tags: [], title: 'Cache Warming' });
    pages.push(page);
  }

  let next = 0;

  await Promise.all(
    pages.map(async (_, lane) => {
      while (next < posts.length) {
        const post = posts[next++];

        try {
          await setPostDataAndWaitForFonts(pages[lane], post);
          await pages[lane].screenshot({
            fullPage: false,
            path: `${OGP_CONFIG.outputDir}/${post.slug}.${OGP_CONFIG.outputExt}`,
            type: 'jpeg',
            quality: 85,
          });
          sendMessage({ kind: 'completed' });
        } catch (error) {
          pages[lane] = await recoverPage(browser, pages[lane]);
          sendMessage({ kind: 'failed', slug: post.slug, error: toErrorMessage(error) });
        }
      }
    }),
  );
}

process.once('message', async (posts: Post[]) => {
  let browser: Browser | undefined;

  try {
    browser = await chromium.launch({ args: CHROMIUM_ARGS, handleSIGINT: false });
    await captureAll(browser, posts);
  } catch (error) {
    sendMessage({ kind: 'crashed', error: toErrorMessage(error) });
  } finally {
    await browser?.close();
    process.exit(0);
  }
});
