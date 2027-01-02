export type PageSlug = 'about' | 'privacy';

export type PageConfig = {
  title: string;
  description: string;
};

export const PAGE_CONFIGS: Record<PageSlug, PageConfig> = {
  about: {
    title: 'このサイトについて',
    description: 'サイトと運営者について',
  },
  privacy: {
    title: 'プライバシーポリシー',
    description: '広告の配信、Cookie、アクセス解析、個人情報の扱いについて',
  },
};
