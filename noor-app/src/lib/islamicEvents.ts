import { t } from './i18n';
import type { UpcomingIslamicEvent } from './prayerUtils';

/** When an event begins: "Tonight", "Tomorrow", "In 5 days" */
export const startsLabel = ({ startsIn: n, night }: UpcomingIslamicEvent) =>
  n < 0 ? t('Since last night') : n === 0 ? (night ? t('Tonight') : t('Today')) : n === 1 ? t('Tomorrow') : t('In {n} days', { n });
