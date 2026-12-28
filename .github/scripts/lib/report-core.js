/**
 * Copyright (c) HashiCorp, Inc.
 * SPDX-License-Identifier: MPL-2.0
 */

/**
 * Next.js 16対応バンドルサイズ解析スクリプト（コアロジック）
 *
 * ルートごとの代表の静的 HTML から、初回に読み込む JS（noModule を除く <script src>）を数える。
 * webpack と Turbopack のどちらのビルドでも、同じ方法で数えられる。
 *
 * build-manifest.json の rootMainFiles と static/chunks/app のチャンクは使わない。
 * Turbopack の出力には app/ が無く、チャンクの名前は内容のハッシュだけで、ビルドごとに変わる。
 * 名前を比較の単位にすると、PR の比較はチャンクが変わるたびに、すべてを新規ページとして報告する。
 */

import fs from 'fs';
import { gzipSizeSync } from 'gzip-size';
import path from 'path';
import { BUILD_OUTPUT_DIRECTORY, readGraph, safeReadJSON, safeWriteFile } from '../utils.js';
import { measureModules } from './graph.js';

const SCRIPT_TAG = /<script\b[^>]*\bsrc="\/_next\/([^"]+)"[^>]*>/g;

// HTML と JS を .next/server/app と .next/static から読まない。同じファイルが out にあり、.next から読むと CI の成果物に .next/server(約 580 MB)を入れる必要があるため
const EXPORT_DIRECTORY = 'out';

export function runReport() {
  const nextMetaRoot = path.join(process.cwd(), BUILD_OUTPUT_DIRECTORY);
  try {
    fs.accessSync(nextMetaRoot, fs.constants.R_OK);
  } catch (_err) {
    throw new Error(
      `No build output found at "${nextMetaRoot}" - you may not have your working directory set correctly, or not have run "next build".`,
    );
  }

  const prerenderManifestPath = path.join(nextMetaRoot, 'prerender-manifest.json');
  const prerenderManifest = safeReadJSON(prerenderManifestPath);

  if (!prerenderManifest) {
    throw new Error(`prerender-manifest.json not found at ${prerenderManifestPath}`);
  }

  const exportRoot = path.join(process.cwd(), EXPORT_DIRECTORY);
  const scriptRoot = path.join(exportRoot, '_next');
  const memoryCache = new Map();

  // ルートの全ページを読まない。同じルートのページは同じ JS を読むため、最初の 1 ページだけを読む
  const scriptsByRoute = new Map();
  for (const [routePath, route] of Object.entries(prerenderManifest.routes)) {
    // route handler（feed.xml など）は HTML を持たない
    // global-error は root layout を置き換えて JS が少ない。共通の JS の算出に入れると、共通分が runtime だけに縮む
    if (route.routeType !== 'page' || route.srcRoute === '/_global-error' || scriptsByRoute.has(route.srcRoute)) {
      continue;
    }

    const fileName = routePath === '/' ? 'index' : routePath.slice(1);
    const html = fs.readFileSync(path.join(exportRoot, `${fileName}.html`), 'utf8');
    scriptsByRoute.set(route.srcRoute, extractScripts(html));
  }

  if (scriptsByRoute.size === 0) {
    throw new Error(`No prerendered page found in ${exportRoot}`);
  }

  // 全ルートの HTML が共通して読む JS が、グローバルのバンドル
  const globalScripts = [...scriptsByRoute.values()].reduce((common, scripts) =>
    common.filter((script) => scripts.includes(script)),
  );
  const globalBundleSizes = getScriptSizes(globalScripts, scriptRoot, memoryCache);

  const graph = readGraph();
  const allPageSizes = {};
  for (const [route, scripts] of scriptsByRoute) {
    const ownScripts = scripts.filter((script) => !globalScripts.includes(script));
    allPageSizes[route] = {
      ...getScriptSizes(ownScripts, scriptRoot, memoryCache),
      modules: measureModules(graph, route, scripts),
    };
  }

  const rawData = JSON.stringify({
    ...allPageSizes,
    __global: globalBundleSizes,
  });

  console.log('\n=== Bundle Analysis Results ===');
  console.log(
    `Global bundle: ${formatBytes(globalBundleSizes.raw)} (raw), ${formatBytes(globalBundleSizes.gzip)} (gzip)`,
  );
  console.log(`  - scripts shared by every page: ${globalScripts.length}`);
  console.log(`Routes analyzed: ${scriptsByRoute.size}`);
  console.log('================================\n');

  const outputPath = path.join(nextMetaRoot, 'analyze/__bundle_analysis.json');
  safeWriteFile(outputPath, rawData);

  console.log('Bundle analysis saved to:', outputPath);
}

/**
 * HTML が初回に読み込む JS の、_next からの相対パスを返す
 * 外部のスクリプト（広告・計測など）は、ビルドの成果物ではないので含めない
 * @param {string} html - 静的 HTML
 * @returns {string[]} 例: static/chunks/xxxx.js
 */
function extractScripts(html) {
  const scripts = new Set();

  for (const [tag, src] of html.matchAll(SCRIPT_TAG)) {
    // noModule の script は古いブラウザ向けの polyfill で、現行のブラウザは読まない
    if (/\bnomodule\b/i.test(tag)) continue;

    // [slug] のような名前は、HTML では %5Bslug%5D の形で書かれている
    scripts.add(decodeURIComponent(src.split('?')[0]));
  }

  return [...scripts];
}

function getScriptSizes(scriptPaths, scriptRoot, memoryCache) {
  const res = scriptPaths.reduce(
    (acc, scriptPath) => {
      const [rawSize, gzipSize] = getScriptSize(scriptPath, scriptRoot, memoryCache);
      acc.raw += rawSize;
      acc.gzip += gzipSize;
      return acc;
    },
    { raw: 0, gzip: 0 },
  );
  return res;
}

/**
 * Calculates the raw and gzipped size of a single script file
 * Uses an in-memory cache to avoid re-calculating sizes for the same file
 * @param {string} scriptPath - Relative path to the script file from the exported _next directory
 * @param {string} scriptRoot - The exported _next directory
 * @param {Map<string, [number, number]>} memoryCache - サイズキャッシュ
 * @returns {[number, number]} Tuple of [rawSize, gzipSize] in bytes
 */
function getScriptSize(scriptPath, scriptRoot, memoryCache) {
  const encoding = 'utf8';
  const p = path.join(scriptRoot, scriptPath);

  let rawSize, gzipSize;
  if (memoryCache.has(p)) {
    const cached = memoryCache.get(p);
    rawSize = cached[0];
    gzipSize = cached[1];
  } else {
    try {
      if (!fs.existsSync(p)) {
        throw new Error(`File does not exist: ${p}`);
      }
      const textContent = fs.readFileSync(p, encoding);
      rawSize = Buffer.byteLength(textContent, encoding);
      gzipSize = gzipSizeSync(textContent);
      memoryCache.set(p, [rawSize, gzipSize]);
    } catch (err) {
      console.error('❌ Error processing file');
      console.error(`   Full path: ${p}`);
      console.error(`   Relative path: ${scriptPath}`);
      console.error(`   Error: ${err.message}`);
      rawSize = 0;
      gzipSize = 0;
    }
  }

  return [rawSize, gzipSize];
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
}
