import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowDownUp, ArrowRight, ArrowUp, Building2, Minus, RefreshCw, ShieldQuestion, Store } from 'lucide-react';
import { Button, DateRangePicker, EmptyState, InlineError, PANEL_CLASS, Skeleton, type DateRangeValue } from '../../../components';
import { cn } from '@/lib/utils';
import type { ExplorerRow } from '../../../api/scores';
import { useScoreExplorer } from '../../scores/useScoreExplorer';
import { usePcApprovalBuckets } from '../../pc/usePcApprovalBuckets';
import { TONE_BAR, TONE_TEXT, toneOf } from '../../dashboard/scoreTone';
import { activePreset, presetRange, type PresetKey } from './presetRanges';
import type { TrendSeries } from './ReportTrendChart';
import type { OverviewScoreWindow } from './useOverviewScores';
import { useBiMatrix } from './bi/useBiMatrix';
import { autoPeriod, bucketLabel, previousWindow } from './bi/biTimeUtils';
import { cellValue, deltaOf, sortBiRows } from './bi/biMetrics';

const ReportTrendChart = lazy(() => import('./ReportTrendChart'));

export type BreakdownView = 'department' | 'store';

const CHIPS: { key: PresetKey; label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'lastMonth', label: 'Last month' },
  { key: 'last30', label: '30 days' },
  { key: 'quarter', label: 'Quarter' },
  { key: 'year', label: 'Year' },
];

const SERIES: TrendSeries[] = [{ key: 'overall', label: 'Overall score', color: 'var(--color-vivid-blue)' }];
const BREAKDOWN_PREVIEW = 6;

/** Percent change from the previous period. Null when there is nothing to compare against. */
const pctChange = (cur: number | null, prev: number | null | undefined): number | null => {
  if (cur === null || prev === null || prev === undefined) return null;
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 100);
};

const round1 = (v: number) => Math.round(v * 10) / 10;

const overallOf = (row?: ExplorerRow) => (row && row.totalDue > 0 ? row.overall : null);
const completionOf = (row?: ExplorerRow) => (row && row.checklist.due > 0 ? row.checklist.completion : null);
const lateOf = (row?: ExplorerRow) => (row ? row.checklist.late + row.ticket.late + row.delegation.late : null);

interface Delta { value: number; unit: string }

const DeltaBadge = ({ delta, lowerIsBetter = false }: { delta: Delta | null; lowerIsBetter?: boolean }) => {
  if (!delta) return null;
  const Icon = delta.value > 0 ? ArrowUp : delta.value < 0 ? ArrowDown : Minus;
  const good = delta.value === 0 ? null : (delta.value > 0) !== lowerIsBetter;
  const tone = good === null ? 'text-text-muted' : good ? 'text-success' : 'text-danger';
  const text = delta.value === 0 ? 'No change' : `${delta.value > 0 ? '+' : ''}${delta.value}${delta.unit}`;
  return (
    <span className={cn('inline-flex items-center gap-1 t-meta font-display font-semibold tabular-nums', tone)}>
      <Icon size={12} strokeWidth={2.5} aria-hidden="true" />
      {text}
      <span className="sr-only"> compared with the period before</span>
    </span>
  );
};

interface KpiTileProps {
  label: string;
  value: string;
  valueClass?: string;
  caption: string;
  delta?: Delta | null;
  lowerIsBetter?: boolean;
  icon?: ReactNode;
}

const KpiTile = ({ label, value, valueClass, caption, delta = null, lowerIsBetter, icon }: KpiTileProps) => (
  <div className={cn(PANEL_CLASS, 'flex min-w-0 flex-col gap-2 p-3.5')}>
    <div className="flex items-center gap-1.5">
      {icon}
      <p className="t-meta font-display font-semibold text-text-muted leading-snug">{label}</p>
    </div>
    <p className={cn('t-stat font-display font-bold tabular-nums leading-none text-text', valueClass)}>{value}</p>
    <div className="flex flex-col gap-1">
      <DeltaBadge delta={delta} lowerIsBetter={lowerIsBetter} />
      <p className="t-meta text-text-muted leading-snug">{caption}</p>
    </div>
  </div>
);

interface PhoneOverviewProps {
  scoreWindow: OverviewScoreWindow | null;
  range: DateRangeValue;
  onRangeChange: (range: DateRangeValue) => void;
  updatedAt: number | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  actions: ReactNode;
  onOpenScores: (view: BreakdownView) => void;
  footer: ReactNode;
}

export const PhoneOverview = ({ scoreWindow: win, range, onRangeChange, updatedAt, isRefreshing, onRefresh, actions, onOpenScores, footer }: PhoneOverviewProps) => {
  const [breakdownView, setBreakdownView] = useState<BreakdownView>('department');
  const [lowestFirst, setLowestFirst] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const from = win?.from;
  const to = win?.to;
  const prior = useMemo(() => (from && to ? previousWindow(from, to) : null), [from, to]);

  const totals = useScoreExplorer(from && to ? { from, to, view: 'department' } : null);
  const priorTotals = useScoreExplorer(prior ? { from: prior.from, to: prior.to, view: 'department' } : null);
  const breakdown = useScoreExplorer(from && to ? { from, to, view: breakdownView } : null);

  const period = from && to ? autoPeriod(from, to) : 'day';
  const matrix = useBiMatrix(from && to ? { from, to, view: 'department', period } : null);
  const approvals = usePcApprovalBuckets();

  const cur = totals.data?.total;
  const prev = priorTotals.data?.total;
  const overall = overallOf(cur);
  const overallPrev = overallOf(prev);
  const completion = completionOf(cur);
  const completionPrev = completionOf(prev);
  const late = lateOf(cur);
  const latePrev = lateOf(prev);
  const kpiLoading = totals.isPending && !totals.data;
  const kpiFailed = totals.isError && !totals.data;

  const trend = useMemo(() => {
    const data = matrix.data;
    if (!data) return [];
    return data.total.cells.map((cell, i) => {
      const b = data.buckets[i];
      return {
        bucket: data.period === 'day' ? b?.from ?? '' : b ? bucketLabel(data.period, b) : '',
        overall: cellValue(cell, 'all', 'score'),
      };
    });
  }, [matrix.data]);
  const trendHasScores = trend.some((p) => p.overall !== null);

  const rows = useMemo(
    () => sortBiRows(breakdown.data?.rows ?? [], 'all', 'score', lowestFirst),
    [breakdown.data, lowestFirst],
  );
  const visibleRows = showAll ? rows : rows.slice(0, BREAKDOWN_PREVIEW);
  const BreakdownIcon = breakdownView === 'store' ? Store : Building2;

  const active = useMemo(() => activePreset(range, new Date()), [range]);
  const updatedText = updatedAt
    ? `Updated ${new Date(updatedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
    : win?.label ?? '';

  return (
    <div className="flex w-full flex-col gap-6">
      <section aria-label="Period" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 t-meta text-text-muted">{updatedText}</p>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <Button variant="ghost" size="sm" onClick={onRefresh} disabled={isRefreshing} aria-label="Refresh numbers" className="pointer-coarse:min-h-11">
              <RefreshCw size={14} aria-hidden="true" className={cn(isRefreshing && 'animate-spin')} />
            </Button>
          </div>
        </div>
        <div role="group" aria-label="Date range" className="grid grid-cols-3 gap-2">
          {CHIPS.map(({ key, label }) => {
            const on = active === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => onRangeChange(presetRange(key, new Date()))}
                className={cn(
                  'min-h-11 rounded-xl border px-2 t-meta font-display font-semibold outline-none transition-colors duration-150 ease-out cursor-pointer active:scale-[0.985] focus-visible:ring-2 focus-visible:ring-primary-500/40',
                  on ? 'border-primary-500/50 bg-primary-500/10 text-primary-700 dark:text-primary-300' : 'border-border/70 bg-surface text-text-secondary hover:border-border-hover hover:text-text',
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <DateRangePicker value={range} onChange={onRangeChange} placeholder="Custom dates" className="w-full" />
      </section>

      <section aria-label="Key numbers" className="flex flex-col gap-3">
        <h2 className="t-section font-display font-bold text-text">Key numbers</h2>
        {kpiFailed ? (
          <InlineError message="We couldn't load the key numbers." onRetry={() => void totals.refetch()} />
        ) : kpiLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <KpiTile
              label="Overall score"
              value={overall === null ? '–' : `${round1(overall)}%`}
              valueClass={TONE_TEXT[toneOf(overall)]}
              caption={cur ? `${cur.totalDue} items due` : 'Nothing due'}
              delta={overall !== null && overallPrev !== null && overallPrev !== undefined ? { value: deltaOf(overall, overallPrev) ?? 0, unit: ' pts' } : null}
            />
            <KpiTile
              label="Checklists done"
              value={completion === null ? '–' : `${Math.round(completion)}%`}
              valueClass={TONE_TEXT[toneOf(completion)]}
              caption={cur ? `${cur.checklist.done} of ${cur.checklist.due} done` : 'No checklists due'}
              delta={completion !== null && completionPrev !== null && completionPrev !== undefined ? { value: deltaOf(completion, completionPrev) ?? 0, unit: ' pts' } : null}
            />
            <KpiTile
              label="Late work"
              value={late === null ? '–' : String(late)}
              valueClass={late ? 'text-danger' : 'text-text'}
              caption="Checklists, tickets and delegations"
              delta={pctChange(late, latePrev) === null ? null : { value: pctChange(late, latePrev) ?? 0, unit: '%' }}
              lowerIsBetter
            />
            <KpiTile
              label="Waiting for approval"
              icon={<ShieldQuestion size={13} aria-hidden="true" className="text-text-muted" />}
              value={String(approvals.total.pending)}
              valueClass={approvals.total.old > 0 ? 'text-danger' : 'text-text'}
              caption={approvals.total.old > 0 ? `${approvals.total.old} over 24 hours · live` : 'None over 24 hours · live'}
            />
          </div>
        )}
      </section>

      <section aria-label="Score trend" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="t-section font-display font-bold text-text">Score over time</h2>
          <span className="t-meta text-text-muted">Dashed line: 80%</span>
        </div>
        <div className={cn(PANEL_CLASS, 'p-3')}>
          {matrix.isError && !matrix.data ? (
            <InlineError message="We couldn't load the trend." onRetry={() => void matrix.refetch()} />
          ) : matrix.isPending && !matrix.data ? (
            <Skeleton className="h-56 w-full rounded-xl" />
          ) : !trendHasScores ? (
            <EmptyState size="compact" icon={ShieldQuestion} title="No scores in this period" />
          ) : (
            <div className="h-56 w-full">
              <Suspense fallback={<Skeleton className="h-full w-full rounded-xl" />}>
                <ReportTrendChart
                  data={trend}
                  series={SERIES}
                  groupBy={period === 'day' ? 'day' : 'year'}
                  valueSuffix="%"
                  yDomain={[0, 100]}
                />
              </Suspense>
            </div>
          )}
        </div>
        <p className="t-meta text-text-muted">Tap or drag across the chart to read a score.</p>
      </section>

      <section aria-label="Breakdown" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="t-section font-display font-bold text-text">Breakdown</h2>
          <Button variant="ghost" size="sm" onClick={() => setLowestFirst((v) => !v)} aria-pressed={lowestFirst} className="pointer-coarse:min-h-11">
            <ArrowDownUp size={14} aria-hidden="true" />
            {lowestFirst ? 'Lowest first' : 'Highest first'}
          </Button>
        </div>

        <div role="group" aria-label="Group by" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-hover/60 p-1">
          {(['department', 'store'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={breakdownView === v}
              onClick={() => { setBreakdownView(v); setShowAll(false); }}
              className={cn(
                'min-h-11 rounded-lg t-meta font-display font-semibold outline-none transition-colors duration-150 ease-out cursor-pointer focus-visible:ring-2 focus-visible:ring-primary-500/40',
                breakdownView === v ? 'bg-surface text-text shadow-sm' : 'text-text-muted hover:text-text',
              )}
            >
              {v === 'department' ? 'Departments' : 'Stores'}
            </button>
          ))}
        </div>

        {breakdown.isError && !breakdown.data ? (
          <InlineError message="We couldn't load the breakdown." onRetry={() => void breakdown.refetch()} />
        ) : breakdown.isPending && !breakdown.data ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState size="compact" icon={BreakdownIcon} title="Nothing to show" description="No items are due in this period." />
        ) : (
          <>
            <ul className="flex flex-col gap-2" aria-label={breakdownView === 'store' ? 'Stores' : 'Departments'}>
              {visibleRows.map((row) => {
                const value = overallOf(row);
                const tone = toneOf(value);
                return (
                  <li key={row.id} className={cn(PANEL_CLASS, 'flex flex-col gap-2 p-3.5')}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 flex-1 t-card font-display font-bold text-text leading-snug">{row.name}</p>
                      <span className={cn('shrink-0 t-card font-display font-bold tabular-nums', TONE_TEXT[tone])}>
                        {value === null ? '–' : `${round1(value)}%`}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-hover" aria-hidden="true">
                      <div className={cn('h-full rounded-full transition-[width] duration-300 ease-out', TONE_BAR[tone])} style={{ width: `${Math.min(100, Math.max(0, value ?? 0))}%` }} />
                    </div>
                    <p className="t-meta text-text-muted">{row.totalDue === 0 ? 'Nothing due' : `${row.totalDue} items due`}</p>
                  </li>
                );
              })}
            </ul>
            {rows.length > BREAKDOWN_PREVIEW && (
              <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)} className="self-center pointer-coarse:min-h-11">
                {showAll ? 'Show fewer' : `Show all ${rows.length}`}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => onOpenScores(breakdownView)} className="self-center pointer-coarse:min-h-11">
              Open full ranking
              <ArrowRight size={14} aria-hidden="true" />
            </Button>
          </>
        )}
      </section>

      {footer}
    </div>
  );
};
