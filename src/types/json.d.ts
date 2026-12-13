import type { SearchDataPayload } from '@/lib/search';

declare module '~/dist/search.json' {
  const data: SearchDataPayload;
  export default data;
}

declare module '~/dist/*.json' {
  const value: unknown;
  export default value;
}
