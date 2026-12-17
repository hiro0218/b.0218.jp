import { cpus, totalmem } from 'node:os';
import nextBuildId from 'next-build-id';

const getStaticGenerationConfig = () => {
  const memoryGB = totalmem() / 1024 ** 3;
  const maxConcurrency = Math.max(2, Math.min(cpus().length - 1, 16));
  const minPagesPerWorker = memoryGB < 8 ? 15 : memoryGB >= 16 ? 50 : 25;

  return {
    staticGenerationMaxConcurrency: maxConcurrency,
    staticGenerationMinPagesPerWorker: minPagesPerWorker,
    staticGenerationRetryCount: 1,
  };
};

// generateBuildId と env で別々に git を呼ばない。ビルドの途中で HEAD が動くと、.next/BUILD_ID と OGP の ts が食い違うため
const buildId = nextBuildId.sync({ dir: import.meta.dirname });

/** @type {import('next').NextConfig} */
const nextConfig = {
  // redirects() と headers() をここに書かない。静的書き出しでは効かず、public/_redirects と public/_headers が担うため
  output: 'export',

  reactStrictMode: true,

  devIndicators: false,

  reactCompiler: true,

  // next build で型検査をしない。JavaScript 版の tsc が走り、prebuild の build:typecheck(tsrs)と二重になって遅いため。
  // prebuild を通さず next build を実行すると、型エラーがあってもビルドが通る
  typescript: {
    ignoreBuildErrors: true,
  },

  experimental: {
    scrollRestoration: false,
    ...getStaticGenerationConfig(),
    optimizePackageImports: [
      '@react-aria/dialog',
      '@react-aria/focus',
      '@react-aria/interactions',
      '@react-aria/textfield',
      '@react-aria/tooltip',
      '@react-aria/utils',
      'html-react-parser',
      'react-stately',
    ],
  },

  logging: {
    browserToTerminal: true,
  },

  generateBuildId: () => buildId,

  env: {
    BUILD_ID: buildId,
  },
};

export default nextConfig;
