import { defineConfig } from '@pandacss/dev';
import pkg from './package.json' with { type: 'json' };
import { dataCss } from './src/ui/styled/global/css/data';
import { shikiCss } from './src/ui/styled/global/css/shiki';
import globalVars from './src/ui/styled/global/vars';
import { keyframes } from './src/ui/styled/theme/keyframes';
import { semanticTokens } from './src/ui/styled/theme/semanticTokens';
import { tokens } from './src/ui/styled/theme/tokens';

export default defineConfig({
  preflight: false,

  syntax: 'template-literal',
  jsxFramework: 'react',

  include: ['./src/{app,components,ui}/**/*.{ts,tsx}', './src/stories/_internal/**/*.{ts,tsx}'],
  exclude: ['./src/ui/lib/**/*.{ts,tsx}'],

  lightningcss: true,
  browserslist: pkg.browserslist,
  logLevel: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',
  minify: process.env.NODE_ENV === 'production' ? true : false,
  hash: {
    cssVar: false,
    className: true,
  },

  importMap: {
    css: '@/ui/styled',
    jsx: '@/ui/styled',
  },

  // 既定のトークンを取り除く（presets を空にする）
  presets: [],

  // 既定の utility を取り除く
  eject: true,

  globalVars,

  globalCss: {
    ...dataCss,
    ...shikiCss,
  },

  theme: {
    tokens,
    semanticTokens,
    keyframes,
  },

  outdir: 'styled-system',
});
