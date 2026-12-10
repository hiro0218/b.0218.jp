import { BetaAnalyticsDataClient } from '@google-analytics/data';
import { loadEnvConfig } from '@next/env';
import * as Log from '~/build/shared/logger';
import { BUILD_PATHS } from '~/build/shared/paths';

loadEnvConfig(BUILD_PATHS.root);

const GA_DATE_RANGE = '183daysAgo';
const GA_RESULT_LIMIT = 50;

function readGoogleAnalyticsEnv() {
  const { GA_PROPERTY_ID, GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL, GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY } = process.env;

  if (!GA_PROPERTY_ID || !GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL || !GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) {
    const missing = Object.entries({
      GA_PROPERTY_ID,
      GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL,
      GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY,
    }).flatMap(([name, value]) => (value ? [] : [name]));

    throw new Error(`Missing Google Analytics environment variables: ${missing.join(', ')}`);
  }

  return {
    propertyId: GA_PROPERTY_ID,
    clientEmail: GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL,
    privateKey: GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.split(String.raw`\n`).join('\n'),
  };
}

export const getPopularArticles = async (): Promise<Record<string, number>> => {
  if (process.env.SKIP_GA === 'true') {
    Log.info('Skip Google Analytics fetch');
    return {};
  }

  const { propertyId, clientEmail, privateKey } = readGoogleAnalyticsEnv();
  const analyticsDataClient = new BetaAnalyticsDataClient({
    credentials: { client_email: clientEmail, private_key: privateKey },
  });
  const [response] = await analyticsDataClient.runReport({
    property: `properties/${propertyId}`,
    dateRanges: [{ startDate: GA_DATE_RANGE, endDate: '1daysAgo' }],
    dimensions: [{ name: 'pagePath' }],
    metrics: [{ name: 'screenPageViews' }],
    // トップページ（/）を除く
    dimensionFilter: {
      filter: { fieldName: 'pagePath', stringFilter: { matchType: 'FULL_REGEXP', value: '^/[^/]+$' } },
    },
    limit: GA_RESULT_LIMIT,
  });
  const result: Record<string, number> = {};

  for (const row of response.rows ?? []) {
    const slug = row.dimensionValues?.[0].value?.replace('/', '').replace('.html', '');

    if (slug) {
      result[slug] = Number(row.metricValues?.[0].value);
    }
  }

  Log.info('Get popular articles from Google Analytics');

  return result;
};
