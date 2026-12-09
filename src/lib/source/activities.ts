import { createEagerSource } from '@/lib/distLoader/eagerSource';
import { isObject } from '@/lib/utils/isObject';
import type { Activities, ActivityCompany, ActivityWork, ActivityWorkType } from '@/types/source';
import activitiesData from '~/dist/activities.json';

const ACTIVITY_WORK_TYPES = ['slide', 'blog', 'event'] as const satisfies readonly ActivityWorkType[];

function isActivityCompany(value: unknown): value is ActivityCompany {
  return (
    isObject(value) && typeof value.id === 'string' && typeof value.name === 'string' && typeof value.url === 'string'
  );
}

function isActivityWork(value: unknown): value is ActivityWork {
  return (
    isObject(value) &&
    // work.type が json-ld.ts の switch が網羅する3値のいずれかであることを検証する
    ACTIVITY_WORK_TYPES.some((type) => type === value.type) &&
    typeof value.title === 'string' &&
    typeof value.url === 'string' &&
    (value.companyId === null || typeof value.companyId === 'string')
  );
}

function isActivities(value: unknown): value is Activities {
  return (
    isObject(value) &&
    Array.isArray(value.companies) &&
    value.companies.every(isActivityCompany) &&
    Array.isArray(value.works) &&
    value.works.every(isActivityWork)
  );
}

/** 登壇・執筆などの活動実績（companies / works）を取得する。 */
export const getActivitiesJson = createEagerSource(activitiesData, isActivities, 'activities');
