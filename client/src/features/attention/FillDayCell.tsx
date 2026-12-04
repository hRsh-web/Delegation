import { memo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { Skeleton, InlineError } from '../../components';
import { checklistInstanceApi, type ChecklistInstance } from '../../api/checklistInstances';
import type { DayCell, DayState } from '../../api/exceptions';
import { answerText } from '../checklist/instance/answerText';
import { DAY_LOOK, dayMonthOf } from './attentionDisplay';

// Every day is a ring so the grid reads as one set of circles. Filled, partly filled and missed days
// get a coloured tick, dash or cross; open days are a primary-tinted ring; days with nothing due are a faint ring.
const RING: Record<DayState, string> = {
  done: DAY_LOOK.done.cell,
  partial: DAY_LOOK.partial.cell,
  missed: DAY_LOOK.missed.cell,
  open: 'rounded-full border-2 border-primary-500/60 bg-primary-500/5 text-primary-600 dark:text-primary-300',
  none: 'rounded-full border border-border/70 text-text-light',
};

const GLYPH: Partial<Record<DayState, typeof Check>> = { done: Check, missed: X };

const RunAnswers = ({ run }: { run: ChecklistInstance }) => {
  const done = run.items.filter((i) => i.isDone).length;
  return (
    <section className="flex flex-col gap-2 border-t border-border/60 pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 flex-1 line-clamp-2 t-card font-display font-bold leading-snug text-text">{run.title}</p>
        <span className="shrink-0 t-meta font-display font-semibold tabular-nums text-text-muted">{done} of {run.items.length} done</span>
      </div>
      <ul className="flex max-h-64 flex-col divide-y divide-border/50 overflow-y-auto rounded-lg border border-border/60">
        {run.items.map((item) => {
          const answer = answerText(item);
          const Mark = item.isDone ? Check : X;
          return (
            <li key={item.id} className="flex items-start gap-2.5 px-3 py-2">
              <span
                aria-hidden="true"
                className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full', item.isDone ? 'bg-success text-white' : 'border border-border text-text-light')}
              >
                <Mark size={12} strokeWidth={3} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="t-meta font-display font-semibold leading-snug text-text">{item.label}</span>
                <span className={cn('t-meta leading-snug', answer ? 'text-text-secondary' : 'text-text-light')}>{answer ?? (item.isDone ? 'Done' : 'Not answered')}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <Link
        to={`/checklists/${run.id}`}
        viewTransition
        className="inline-flex min-h-11 w-fit items-center gap-1 rounded-lg t-meta font-display font-semibold text-primary-700 outline-none hover:text-primary-900 focus-visible:ring-2 focus-visible:ring-primary-500/40 sm:min-h-9 dark:text-primary-300"
      >
        Open checklist
        <ChevronRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
};

interface FillDayCellProps {
  userId: string;
  personName: string;
  cell: DayCell;
}

export const FillDayCell = memo(({ userId, personName, cell }: FillDayCellProps) => {
  const [open, setOpen] = useState(false);
  const look = DAY_LOOK[cell.state];
  const Glyph = GLYPH[cell.state];
  const label = `${dayMonthOf(cell.date)}: ${look.label}${cell.total ? ` (${cell.done} of ${cell.total} done)` : ''}`;
  const mark = (
    <span aria-hidden="true" className={cn('flex size-6 items-center justify-center sm:size-7', RING[cell.state])}>
      {Glyph && <Glyph size={12} strokeWidth={3} />}
    </span>
  );

  const runs = useQuery({
    queryKey: ['fill-day-runs', userId, cell.date],
    queryFn: () => checklistInstanceApi.list({ assigneeId: userId, from: cell.date, to: cell.date, limit: 20 }).then((r) => r.data),
    enabled: open,
    staleTime: 60_000,
  });

  // A day with nothing due has no answers to show, so it stays a plain, non-tappable ring.
  if (cell.total === 0) {
    return (
      <span role="img" aria-label={label} title={label} className="mx-auto flex size-11 items-center justify-center sm:size-9">
        {mark}
      </span>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${personName}, ${label}. Show the answers`}
          title={label}
          className="mx-auto flex size-11 cursor-pointer items-center justify-center rounded-lg outline-none transition-colors duration-150 hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-primary-500/40 sm:size-9"
        >
          {mark}
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" className="flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-3 p-4">
        <div className="flex flex-col gap-0.5">
          <p className="t-card font-display font-bold text-text">{personName}</p>
          <p className="t-meta font-display font-medium text-text-muted">{dayMonthOf(cell.date)} · {look.label}</p>
        </div>
        {runs.isPending ? (
          <div className="flex flex-col gap-2" role="status" aria-label="Loading the answers">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        ) : runs.isError ? (
          <InlineError message="Couldn't load the answers." onRetry={() => void runs.refetch()} />
        ) : runs.data && runs.data.length > 0 ? (
          runs.data.map((run) => <RunAnswers key={run.id} run={run} />)
        ) : (
          <p className="t-meta font-display text-text-muted">No checklist was saved for this day.</p>
        )}
      </PopoverContent>
    </Popover>
  );
});
FillDayCell.displayName = 'FillDayCell';
