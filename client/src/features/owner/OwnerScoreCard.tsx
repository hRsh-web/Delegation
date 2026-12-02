import { cn } from '@/lib/utils';
import { InlineError, PANEL_CLASS } from '../../components';
import { formatPctFixed } from '../../lib/percent';
import type { ExplorerRow } from '../../api/scores';
import { MODULE_LABEL } from '../../lib/scoreLabels';
import { DashCardHeader } from '../dashboard/DashCardHeader';
import { FigureCard } from '../dashboard/FigureCard';
import { figureToneOf } from '../dashboard/scoreTone';
import { figureOf, type OwnerFigure } from './ownerWindow';
import { OwnerDayByDay } from './OwnerDayByDay';

const MODULES = ['checklist', 'ticket', 'delegation'] as const;
const GRID_COLS: Record<number, string> = { 1: 'sm:grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4' };

interface Compare {
  before: ExplorerRow | undefined;
  loading: boolean;
  failed: boolean;
  from: string;
  to: string;
  days: number;
}

const ChangeCaption = ({ now, before, compare }: { now: number | null; before: number | null; compare: Compare }) => {
  if (now === null || compare.failed || compare.loading || before === null) return null;
  // Difference of the two figures as shown (one decimal), so the caption always matches the tiles.
  const diff = Math.round((Math.round(now * 10) / 10 - Math.round(before * 10) / 10) * 10) / 10;
  if (diff === 0) return <span className="font-semibold text-text-muted">0%</span>;
  return (
    <span className={cn('font-semibold tabular-nums', diff > 0 ? 'text-vivid-green-text' : 'text-vivid-red-text')}>
      {diff > 0 ? '+' : '−'}{Math.abs(diff)}%
    </span>
  );
};

interface OwnerScoreCardProps {
  total: ExplorerRow | undefined;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  compare: Compare;
  detailHref: string;
}

export const OwnerScoreCard = ({ total, loading, failed, onRetry, compare, detailHref }: OwnerScoreCardProps) => {
  const withData = loading ? [...MODULES] : MODULES.filter((m) => figureOf(total, m) !== null);
  const single = !loading && withData.length === 1;
  const moduleTiles = single ? [] : withData;
  const tiles: { key: OwnerFigure; label: string }[] = [
    { key: 'all', label: single ? MODULE_LABEL[withData[0]!] : 'Score' },
    ...moduleTiles.map((key) => ({ key, label: MODULE_LABEL[key] })),
  ];
  return (
  <section aria-labelledby="owner-score-heading" className={cn(PANEL_CLASS, 'flex flex-col')}>
    <DashCardHeader id="owner-score-heading" title="Company score" />
    <div className="flex flex-col gap-3 p-4 sm:p-5">
      {failed ? (
        <InlineError message="Couldn't load the company score." onRetry={onRetry} />
      ) : (
        <>
          <div
            className={cn(
              'grid gap-2',
              tiles.length === 1 ? 'grid-cols-1' : 'grid-cols-2',
              tiles.length > 1 && tiles.length % 2 === 1 && 'max-sm:[&>*:first-child]:col-span-2',
              GRID_COLS[tiles.length],
            )}
          >
            {tiles.map(({ key, label }) => {
              const now = figureOf(total, key);
              return (
                <FigureCard
                  key={key}
                  label={label}
                  value={now}
                  tone={figureToneOf(now)}
                  bar={now}
                  loading={loading}
                  decimals={1}
                  format={formatPctFixed}
                  caption={loading ? undefined : <ChangeCaption now={now} before={figureOf(compare.before, key)} compare={compare} />}
                  to={detailHref}
                />
              );
            })}
          </div>
        </>
      )}
      <OwnerDayByDay />
    </div>
  </section>
  );
};
