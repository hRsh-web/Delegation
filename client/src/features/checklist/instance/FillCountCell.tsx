import { cn } from '@/lib/utils';
import { formatWholePct } from '../../../lib/percent';
import { fillTone, formatCount } from './fillCount';

interface FillCountCellProps {
  done: number | undefined;
  due: number | undefined;
  pct: number | null | undefined;
  unit?: string;
  note?: string;
  emptyTitle?: string;
}

// Two lines: the rate, then its count and any open note. The rate's colour carries the band, so no bar is needed.
export const FillCountCell = ({ done, due, pct, unit, note, emptyTitle }: FillCountCellProps) => {
  if (done === undefined || due === undefined || due === 0 || pct == null) {
    return (
      <span className="flex flex-col items-end leading-tight" title={emptyTitle}>
        <span className="t-card font-display font-semibold text-text-light">–</span>
        {note && <span className="t-meta font-display text-text-muted whitespace-nowrap">{note}</span>}
      </span>
    );
  }
  const tone = fillTone(pct);
  const count = `${formatCount(done)} of ${formatCount(due)}${unit ? ` ${unit}` : ''}`;
  return (
    <span className="flex flex-col items-end leading-tight tabular-nums">
      <span className={cn('t-card font-display font-bold whitespace-nowrap', tone.text)}>{formatWholePct(pct)}</span>
      <span className="t-meta font-medium text-text-muted whitespace-nowrap">
        {count}{note ? <span className="font-display"> · {note}</span> : null}
      </span>
    </span>
  );
};
