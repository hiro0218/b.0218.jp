/**
 * クライアント露出が許される環境変数の集約モジュール。
 * サーバ専用シークレットはここに置かない。
 */

export const isDevelopment = process.env.NODE_ENV === 'development';
export const isProduction = process.env.NODE_ENV === 'production';

export const buildId = process.env.BUILD_ID ?? '';
