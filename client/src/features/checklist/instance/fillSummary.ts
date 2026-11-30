import { FAIR_FROM } from '../../../lib/scoreBands';
import type { ReportScore, WeeklyReport } from '../../../api/checklistInstances';

type ReportRow = WeeklyReport['rows'][number];

export type FillShow = 'all' | 'behind' | 'missed';
export const FILL_SHOWS: readonly FillShow[] = ['all', 'behind', 'missed'];

// Whether a checklist row passes the Show filter: Behind is below the fair line, Has misses has a missed run.
export const matchesShow = (row: ReportRow, show: FillShow): boolean => {
  if (show === 'behind') return row.completion != null && row.completion < FAIR_FROM;
  if (show === 'missed') return row.missed > 0;
  return true;
};

const round1 = (n: number): number => Math.round(n * 10) / 10;
const pct = (part: number, whole: number): number | null => (whole > 0 ? round1((part / whole) * 100) : null);

export type FillSummary = Pick<ReportScore, 'due' | 'completed' | 'onTime' | 'late' | 'missed' | 'open' | 'completion' | 'metDeadlinePct' | 'onTimeOfFinishedPct' | 'compliance'>;

// The figures above the list, worked out from the rows on screen so they follow search and filters.
// Same rules as the server: due is filled plus missed, and open runs stay out of every percentage.
export const summarizeRows = (rows: readonly ReportRow[]): FillSummary => {
  let completed = 0, onTime = 0, missed = 0, open = 0, good = 0, checked = 0;
  for (const r of rows) {
    completed += r.completed;
    onTime += r.onTime;
    missed += r.missed;
    open += r.open;
    good += r.answersGood ?? 0;
    checked += r.answersChecked ?? 0;
  }
  const due = completed + missed;
  return {
    due, completed, onTime, late: completed - onTime, missed, open,
    completion: pct(completed, due),
    metDeadlinePct: pct(onTime, due),
    onTimeOfFinishedPct: pct(onTime, completed),
    compliance: pct(good, checked),
  };
};
