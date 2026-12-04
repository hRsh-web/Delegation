import { cn } from '@/lib/utils';
import { formatWholePct } from '../../../lib/percent';
import { SCORE_LABEL, complianceLabel } from '../../../lib/scoreLabels';
import { fillTone } from './fillCount';
import type { FillSummary } from './fillSummary';

// The four headline rates in one strip, with the counts they come from on a single line beneath.
// Replaces eight large tiles, so the figures the table below depends on fit above the fold.
export const ReportSummary = ({ summary }: { summary: FillSummary }) => {
  const rates = [
    { label: SCORE_LABEL.completion, value: summary.completion },
    { label: SCORE_LABEL.metDeadline, value: summary.metDeadlinePct },
    { label: SCORE_LABEL.onTime, value: summary.onTimeOfFinishedPct },
    { label: complianceLabel('checklist'), value: summary.compliance },
  ];
  const open = summary.open ?? 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-px overflow-hidden rounded-xl border border-border bg-border">
        {rates.map((rate) => (
          <div key={rate.label} className="flex min-w-0 flex-col gap-1 bg-surface px-2 py-2.5 sm:px-3.5 sm:py-3">
            <span className="t-meta font-display font-medium text-text-muted">{rate.label}</span>
            <span className={cn('t-stat font-display font-bold tabular-nums leading-none', rate.value == null ? 'text-text-light' : fillTone(rate.value).text)}>
              {rate.value == null ? '–' : formatWholePct(rate.value)}
            </span>
          </div>
        ))}
      </div>
      <p className="t-meta font-display tabular-nums text-text-secondary">
        {summary.onTime} filled on time · {summary.late} late · {summary.missed} not filled · {open} still open
      </p>
    </div>
  );
};
