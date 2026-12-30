import type { Page } from '@playwright/test';

/** テスト用のサーバー以外への通信を止める。広告などの外部スクリプトが、後から高さやレイアウトを変えないようにする */
export function blockExternalRequests(page: Page) {
  return page.route(/^https?:\/\/(?!127\.0\.0\.1[:/])/, (route) => route.abort());
}
