import { memo, useId, useMemo, useState } from 'react';
import { ChevronDown, ClipboardList, Store } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Collapse, EmptyState } from '../../../components';
import type { WeeklyReport } from '../../../api/checklistInstances';
import { formatWholePct } from '../../../lib/percent';
import { FillCell, FillLegend } from './FillMatrix';
import { fillTone } from './fillCount';
import { groupByChecklist } from './fillMatrixState';
import { MetricBar, ScoreBadge, ScoreTrack, StackBar } from './fillParts';
import { sortByScore, type FillSort } from './fillView';

type FillRow = WeeklyReport['rows'][number];
const rowKey = (row: FillRow) => `${row.definitionId}-${row.storeId}-${row.scopeKey}`;

const ChecklistFillCard = memo(({ row, people }: { row: FillRow; people?: readonly FillRow[] }) => {
  const [open, setOpen] = useState(false);
  const detailId = useId();
  return (
    <li className={cn('flex flex-col gap-3 rounded-2xl border bg-surface p-4 transition-[border-color] duration-150 ease-out hover:border-border-hover', row.missed > 0 ? 'border-vivid-red/30' : 'border-border/60')}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-500/10 text-primary-700 dark:text-primary-300" aria-hidden="true">
          <ClipboardList className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="line-clamp-2 t-card font-display font-bold leading-snug text-text">{row.name}</span>
          <span className="flex min-w-0 items-center gap-1 t-meta text-text-muted">
            <Store className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{row.storeName}</span>
          </span>
        </span>
        <ScoreBadge pct={row.completion} caption="Due checklists that got filled" />
      </div>

      <ScoreTrack pct={row.completion} thick />

      <ol className="flex flex-wrap items-center justify-between gap-y-1" aria-label="Each day">
        {row.cells.map((cell) => (
          <li key={cell.date}><FillCell cell={cell} name={row.name} /></li>
        ))}
      </ol>

      <StackBar
        label="Checklists due"
        segments={[
          { key: 'onTime', label: 'On time', value: row.onTime, className: 'bg-vivid-green' },
          { key: 'late', label: 'Late', value: row.late, className: 'bg-vivid-sky' },
          { key: 'missed', label: 'Not filled', value: row.missed, className: 'bg-vivid-red' },
          { key: 'open', label: 'Open', value: row.open, className: 'bg-primary-500/40' },
        ]}
      />

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={detailId}
        className="inline-flex h-11 w-full cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-xl border border-border/60 px-3 t-meta font-display font-semibold text-text-secondary outline-none transition-[border-color,color,transform] duration-150 ease-out hover:border-border-hover hover:text-text active:scale-[0.985] focus-visible:ring-2 focus-visible:ring-primary-500/40 pointer-fine:h-9"
      >
        {open ? 'Hide breakdown' : 'Show breakdown'}
        <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} aria-hidden="true" />
      </button>

      <Collapse open={open} id={detailId}>
        <div className="flex flex-col gap-4 pt-1">
          <MetricBar label="Questions done" done={row.questionsDone} due={row.questionsDue} pct={row.questionsPct} />
          <MetricBar label="Met deadline" done={row.onTime} due={row.due} pct={row.rate} unit={row.due === 1 ? 'day' : 'days'} />
          <MetricBar label="On time, of those filled" done={row.onTime} due={row.completed} pct={row.onTimeOfFinishedPct} />
          <MetricBar label="Answers right" done={row.answersGood} due={row.answersChecked} pct={row.compliance} />
          {people && people.length > 1 && (
            <div className="flex flex-col gap-2">
              <p className="t-meta font-display font-semibold text-text-secondary">People</p>
              <ul className="flex flex-col divide-y divide-border/60 rounded-xl border border-border/60">
                {people.map((p) => (
                  <li key={rowKey(p)} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="flex min-w-0 flex-col">
                      <span className="line-clamp-2 t-meta font-display font-semibold leading-snug text-text">{p.name}</span>
                      {p.missed > 0 && <span className="t-meta font-medium text-danger">{p.missed} not filled</span>}
                    </span>
                    <span className={cn('shrink-0 t-card font-display font-bold tabular-nums', p.completion == null ? 'text-text-light' : fillTone(p.completion).text)}>
                      {formatWholePct(p.completion)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Collapse>
    </li>
  );
});
ChecklistFillCard.displayName = 'ChecklistFillCard';

// The list only. Show and Sort live in the filter panel, so the stats above the list and these cards use the same rows.
export const FillChecklistCards = ({ data, people, sort }: { data: WeeklyReport; people?: readonly FillRow[]; sort: FillSort }) => {
  const peopleByChecklist = useMemo(() => groupByChecklist(people), [people]);
  const shown = useMemo(
    () => sortByScore(data.rows, (r) => r.completion, (r) => `${r.name} ${r.storeName}`, sort),
    [data.rows, sort],
  );
  return (
    <div className="flex flex-col gap-3">
      {shown.length === 0 ? (
        <EmptyState size="compact" icon={ClipboardList} title="No checklists here" description="Try another filter." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {shown.map((row) => <ChecklistFillCard key={rowKey(row)} row={row} people={peopleByChecklist.get(row.definitionId)} />)}
        </ul>
      )}
      <FillLegend data={data} />
    </div>
  );
};
