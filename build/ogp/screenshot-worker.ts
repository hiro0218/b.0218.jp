import { copyFile } from 'node:fs/promises';

import { type Browser, chromium, type Page } from 'playwright-chromium';

import * as Log from '~/build/shared/logger';

import { OGP_CONFIG } from './config';
import { getOgpTheme, getThemeVariables } from './theme';
import type { Post, RenderJob, WorkerMessage } from './types';

const SERVER_URL = `${OGP_CONFIG.serverUrl}/`;
const VIEWPORT = { width: 1200, height: 630 };
const PAGE_GOTO_TIMEOUT = 10000;
const PAGE_RELOAD_TIMEOUT = 5000;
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
    async ({ title, variables }) => {
      for (const [name, value] of variables) {
        document.documentElement.style.setProperty(name, value);
      }

      const heading = document.getElementById('title');
      if (!heading) {
        throw new Error('#title not found');
      }
      heading.textContent = title;

      // ready だけで待たない。差し替えた文字の subset を読み込み始める前に解決し、代替フォントで撮ることがあるため
      // 失敗しても画像は作る(保存するかは hasLoadedWebFonts で決める)
      await document.fonts.load('900 56px "Noto Sans JP"', document.body.innerText).catch(() => undefined);
      await document.fonts.ready;
    },
    { title: post.title, variables: getThemeVariables(getOgpTheme(post.tags)) },
  );
}

async function openPage(browser: Browser): Promise<Page> {
  const page = await browser.newPage({ bypassCSP: true, viewport: VIEWPORT });

  // domcontentloaded で進まない。フォントの CSS が届く前に撮り、代替フォントの画像になるため
  await page.goto(SERVER_URL, { waitUntil: 'load', timeout: PAGE_GOTO_TIMEOUT });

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

/** Web フォントを 1 つ以上読み込み、失敗も読み込み中のものも無いか */
function hasLoadedWebFonts(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const faces = [...document.fonts];
    return (
      faces.some((face) => face.status === 'loaded') &&
      faces.every((face) => face.status !== 'error' && face.status !== 'loading')
    );
  });
}

/** ページを pagesPerWorker 枚開き、各ページが空いたら次の記事を撮る */
async function captureAll(browser: Browser, posts: RenderJob[]): Promise<void> {
  const pages: Page[] = [];

  for (let i = 0; i < Math.min(OGP_CONFIG.pagesPerWorker, posts.length); i++) {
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
          await pages[lane].screenshot({ fullPage: false, path: post.outputPath, type: 'jpeg', quality: 85 });
          // 代替フォントで描いた画像をキャッシュに残さない。残すと、次のビルドでも撮り直さない
          if (await hasLoadedWebFonts(pages[lane])) {
            await copyFile(post.outputPath, post.cachePath);
          }
          sendMessage({ kind: 'completed' });
        } catch (error) {
          pages[lane] = await recoverPage(browser, pages[lane]);
          sendMessage({ kind: 'failed', slug: post.slug, error: toErrorMessage(error) });
        }
      }
    }),
  );
}

process.once('message', async (posts: RenderJob[]) => {
  let browser: Browser | undefined;
  let exitCode = 0;

  try {
    browser = await chromium.launch({ args: CHROMIUM_ARGS, handleSIGINT: false });
    await captureAll(browser, posts);
  } catch (error) {
    sendMessage({ kind: 'crashed', error: toErrorMessage(error) });
    exitCode = 1;
  } finally {
    await browser?.close();
    process.exit(exitCode);
  }
});
