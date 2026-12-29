import type { Period } from '../reports/report';
import type { IsoDate, Lead } from '../types/lead';
import type { MonthOption } from './performance';

export interface OwnReportProps {
  /** Everything in the person's branch. The report keeps only what is theirs. */
  leads: readonly Lead[];
  name: string;
  month: MonthOption;
  previous: Period;
  previousLabel: string;
  today: IsoDate;
}
