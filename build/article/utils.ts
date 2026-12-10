import path from 'node:path';
import { fdir } from 'fdir';

const AGENT_FILES = new Set(['CLAUDE.MD', 'AGENTS.MD']);

export const getSlug = (file: string) => path.basename(file).replace('.md', '');

export const getMarkdownFiles = (directory: string, maxDepth = 0) =>
  new fdir()
    .withMaxDepth(maxDepth)
    .withRelativePaths()
    .filter((file) => file.endsWith('.md'))
    .crawl(directory)
    .withPromise();

export const isAgentFile = (filename: string): boolean => AGENT_FILES.has(filename.toUpperCase());
