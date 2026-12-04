import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Grid3x3, Search, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Combobox, EmptyState, ExportMenu, InlineError, Input, NoticeBanner, PeriodStepper, SelectDropdown, Skeleton } from '../../components';
import { FILL_SORTS, FILL_SORT_OPTIONS, sortByScore, type FillSort } from '../checklist/instance/fillView';
import { fillFilterCounts, fillFilterOptions, matchesFillFilter, type FillFilter } from './fillFilter';
import { exportPct, exportTitle, type TableRows } from '../../lib/exportTable';
import { StatusFigureStats, type StatusFigureItem } from '../dashboard/StatusFigureStats';
import { FillCountCell } from '../checklist/instance/FillCountCell';
import { COUNT_CELL_CLASS, COUNT_HEAD_CLASS, countText, fillKind } from '../checklist/instance/fillCount';
import { ApiError } from '../../api/http';
import { useAuth } from '../../context/AuthContext';
import { useDepartmentsQuery, useStoresQuery } from '../tickets/hook';
import { useOrgToday } from '../checklist/useOrgToday';
import { windowFor } from '../dashboard/scorePeriods';
import { PeriodTabControl } from '../dashboard/PeriodTabControl';
import { useUrlFilters } from '../../lib/useUrlFilters';
import { FilterChips, FilterPanel, FilterSection, type FilterChipItem } from './FilterPanel';
import { ChoiceChip, ChoiceWrap } from '../../components/optionsSheet';

type FillScope = 'week' | 'month' | 'year' | 'all';
const FILL_SCOPES: readonly FillScope[] = ['week', 'month', 'year', 'all'];
const FILL_SCOPE_LABEL: Record<FillScope, string> = { week: 'Week', month: 'Month', year: 'Year', all: 'All' };
// Week and Month show the day grid. Year and All show one total per person, so they start from the first day on record.
const ALL_DATA_FROM = '2000-01-01';
type PeriodKey = 'completion' | 'people' | 'perfect' | 'notFilled';

// Every filter lives in the URL, so Back from a person or a checklist lands on the same view.
const URL_DEFAULTS = { scope: 'month', back: '0', dept: '', store: '', show: 'all', sort: 'low', q: '' };
const FILL_FILTERS: readonly FillFilter[] = ['all', 'behind', 'streak', 'perfect'];
const parseBack = (v: string): number => {
  const n = Number(v);
  return Number.isInteger(n) && n <= 0 && n > -1000 ? n : 0;
};
import { useCanOversee, useFillHeatmap } from './useAttention';
import { FillPeriodTable } from './FillPeriodTable';
import { FillDayCell } from './FillDayCell';
import { useScoreExplorer } from '../scores/useScoreExplorer';
import { sortRows } from '../scores/scoresDisplay';
import { PersonAttentionSheet } from './PersonAttentionSheet';
import { LevelAvatar } from './AttentionParts';
import { DAY_LOOK, pctText, weekdayOf } from './attentionDisplay';
import type { DayState } from '../../api/exceptions';

const LEGEND: DayState[] = ['done', 'partial', 'missed', 'open', 'none'];

type SummaryKey = 'fill' | 'people' | 'perfect' | 'repeat';

export const FillHeatmapPage = ({ leading }: { leading?: ReactNode } = {}) => {
  const { user } = useAuth();
  const orgWide = user?.role === 'ADMIN' || user?.role === 'PC' || user?.role === 'OWNER';
  const today = useOrgToday();
  const [f, patch] = useUrlFilters(URL_DEFAULTS);
  const scope = FILL_SCOPES.find((x) => x === f.scope) ?? 'month';
  const offset = scope === 'all' ? 0 : parseBack(f.back);
  const departmentId = f.dept;
  const storeId = f.store;
  const filter = FILL_FILTERS.find((x) => x === f.show) ?? 'all';
  const sort = FILL_SORTS.find((x) => x === f.sort) ?? 'low';
  const setScope = (next: FillScope) => patch({ scope: next, back: '0' });
  const setOffset = (next: number | ((o: number) => number)) => patch({ back: String(typeof next === 'function' ? next(offset) : next) });
  const setDepartmentId = (id: string) => patch({ dept: id });
  const setStoreId = (id: string) => patch({ store: id });
  const setFilter = (next: FillFilter) => patch({ show: next });
  const setSort = (next: FillSort) => patch({ sort: next });
  // Typing stays local and reaches the URL after a short pause, so the list reacts at once and Back still remembers the search.
  const [query, setQuery] = useState(f.q);
  // On phones the search is an icon until it is used, so the page stays clean. From sm up the field is always open.
  const [searchOpen, setSearchOpen] = useState(false);
  const searchShown = searchOpen || query !== '';
  const openSearch = () => {
    setSearchOpen(true);
    requestAnimationFrame(() => document.getElementById('fill-search')?.focus());
  };
  useEffect(() => {
    const next = query.trim();
    if (next === f.q) return;
    const timer = setTimeout(() => patch({ q: next }), 250);
    return () => clearTimeout(timer);
  }, [query, f.q, patch]);
  const [openPerson, setOpenPerson] = useState<string | null>(null);
  const isDayScope = scope === 'week' || scope === 'month';
  const win = scope === 'all' ? { from: ALL_DATA_FROM, to: today, label: 'All data' } : windowFor(scope, offset, today);
  const heatmap = useFillHeatmap(win.from, win.to, departmentId, storeId, isDayScope);
  const departments = useDepartmentsQuery(orgWide);
  const stores = useStoresQuery(orgWide);

  const data = heatmap.data;
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = data?.people ?? [];
    return q ? all.filter((p) => p.name.toLowerCase().includes(q) || p.departmentName?.toLowerCase().includes(q)) : all;
  }, [data, query]);

  const filterCounts = useMemo(() => fillFilterCounts(rows), [rows]);
  const shown = useMemo(
    () => sortByScore(rows.filter((p) => matchesFillFilter(p, filter)), (p) => p.fillRate, (p) => p.name, sort),
    [rows, filter, sort],
  );

  // Stats follow what is on screen: the period, department and store come from the server, and
  // search and the Show filter narrow `shown` here.
  const summary = useMemo(() => {
    const people = shown;
    const due = people.reduce((n, p) => n + p.due, 0);
    const missed = people.reduce((n, p) => n + p.missed, 0);
    return {
      fill: due > 0 ? ((due - missed) / due) * 100 : null,
      repeat: people.filter((p) => p.missedStreak >= 2).length,
      perfect: people.filter((p) => p.due > 0 && p.missed === 0).length,
      people: people.length,
    };
  }, [shown]);

  const summaryItems = useMemo<StatusFigureItem<SummaryKey>[]>(() => [
    { key: 'fill', kind: fillKind(summary.fill), label: 'Days filled', short: 'Filled', help: 'Days with every checklist filled, out of days due, for everyone shown' },
    { key: 'people', kind: 'total', label: 'People', help: 'People with a daily checklist in this month' },
    { key: 'perfect', kind: 'completed', label: 'Never missed', short: 'Perfect', help: 'People who filled every day that was due' },
    { key: 'repeat', kind: 'late', label: 'People missing 2+ days', short: '2+ days', help: 'People who missed two or more days in a row' },
  ], [summary.fill]);

  // Year and All: each person's totals for the whole range, from the scores explorer (no two-month cap).
  const canOversee = useCanOversee();
  const periodParams = isDayScope || !canOversee
    ? null
    : { from: win.from, to: win.to, view: 'person' as const, departmentId: departmentId || undefined, storeId: storeId || undefined };
  const periodExplorer = useScoreExplorer(periodParams, !!periodParams);
  const periodRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = (periodExplorer.data?.rows ?? []).filter((r) => r.kind === 'person');
    const matched = q ? all.filter((r) => r.name.toLowerCase().includes(q) || r.departmentName?.toLowerCase().includes(q)) : all;
    return sortRows(matched, 'checklist.completion', true);
  }, [periodExplorer.data, query]);

  const periodSummary = useMemo(() => {
    const withDue = periodRows.filter((r) => r.checklist.due > 0);
    const due = withDue.reduce((n, r) => n + r.checklist.due, 0);
    const done = withDue.reduce((n, r) => n + r.checklist.done, 0);
    return {
      completion: due > 0 ? (done / due) * 100 : null,
      people: withDue.length,
      perfect: withDue.filter((r) => r.checklist.notDone === 0).length,
      notFilled: withDue.reduce((n, r) => n + r.checklist.notDone, 0),
    };
  }, [periodRows]);

  const periodItems = useMemo<StatusFigureItem<PeriodKey>[]>(() => [
    { key: 'completion', kind: fillKind(periodSummary.completion), label: 'Completion', help: 'Checklists filled out of checklists due, for everyone shown in this period' },
    { key: 'people', kind: 'total', label: 'People', help: 'People with a checklist due in this period' },
    { key: 'perfect', kind: 'completed', label: 'Never missed', short: 'Perfect', help: 'People who filled every checklist due in this period' },
    { key: 'notFilled', kind: 'late', label: 'Not filled', help: 'Checklists due in this period that were not filled' },
  ], [periodSummary.completion]);

  const exportPeriodRows = (): TableRows => [
    ['Person', 'Department', 'Checklists due', 'Checklists filled', 'Completion %', 'Not filled', 'Answers right %'],
    ...periodRows.map((r) => [
      r.name,
      r.departmentName ?? '',
      r.checklist.due,
      r.checklist.done,
      exportPct(r.checklist.completion),
      r.checklist.notDone,
      exportPct(r.checklist.compliance),
    ]),
  ];

  const scrollerRef = useRef<HTMLDivElement>(null);
  const hasRows = rows.length > 0;
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const th = el.querySelector<HTMLElement>('[data-today="true"]');
    el.scrollLeft = th ? Math.max(0, th.offsetLeft + th.offsetWidth + 72 - el.clientWidth) : 0;
  }, [data?.today, data?.from, hasRows]);

  const forbidden = heatmap.error instanceof ApiError && heatmap.error.status === 403;

  const exportRows = (): TableRows => [
    [
      'Person', 'Department', 'Store', ...(data?.days ?? []),
      'Days filled', 'Completion %', 'Questions done', 'Questions due', 'Questions done %',
      'Met deadline (days)', 'Met deadline %', 'Answers right (good/checked)', 'Compliance %',
    ],
    ...rows.map((p) => [
      p.name,
      p.departmentName ?? '',
      p.storeName ?? '',
      ...p.cells.map((c) => (c.total ? `${DAY_LOOK[c.state].label} (${c.done}/${c.total})` : DAY_LOOK[c.state].label)),
      countText(p.due - p.missed, p.due),
      exportPct(p.fillRate),
      p.questionsDone ?? null,
      p.questionsDue ?? null,
      exportPct(p.questionsPct),
      countText(p.runsOnTime, p.runsDue),
      exportPct(p.metDeadlinePct),
      countText(p.answersGood, p.answersChecked),
      exportPct(p.compliancePct),
    ]),
  ];

  const exportTitleLines = exportTitle({
    what: 'Checklist fill by person',
    from: win.from,
    to: win.to,
    period: win.label,
    filters: {
      Department: departments.data?.find((d) => d.id === departmentId)?.name,
      Store: stores.data?.find((st) => st.id === storeId)?.name,
      Search: query.trim() || null,
    },
  });
  const activeFilterCount = (departmentId ? 1 : 0) + (storeId ? 1 : 0) + (filter !== 'all' ? 1 : 0);
  const resetFilters = () => patch({ dept: '', store: '', show: 'all' });
  const chips: FilterChipItem[] = [
    ...(departmentId ? [{ key: 'department', label: departments.data?.find((d) => d.id === departmentId)?.name ?? 'Department', onClear: () => setDepartmentId('') }] : []),
    ...(storeId ? [{ key: 'store', label: stores.data?.find((st) => st.id === storeId)?.name ?? 'Store', onClear: () => setStoreId('') }] : []),
    ...(isDayScope && filter !== 'all' ? [{ key: 'show', label: fillFilterOptions(filterCounts).find((o) => o.value === filter)?.label ?? 'Filtered', onClear: () => setFilter('all') }] : []),
  ];

  const statsNode = !isDayScope ? (
    <StatusFigureStats
      label="Fill summary"
      items={periodItems}
      counts={{ completion: Math.round(periodSummary.completion ?? 0), people: periodSummary.people, perfect: periodSummary.perfect, notFilled: periodSummary.notFilled }}
      display={{ completion: pctText(periodSummary.completion) }}
      isLoading={periodExplorer.isPending}
    />
  ) : forbidden || (heatmap.isError && !data) ? null : (
    <StatusFigureStats
      label="Fill summary"
      items={summaryItems}
      counts={{ fill: Math.round(summary.fill ?? 0), people: summary.people, perfect: summary.perfect, repeat: summary.repeat }}
      display={{ fill: pctText(summary.fill) }}
      isLoading={heatmap.isPending}
    />
  );

  const periodBody = (
    <>
      <section aria-label="People" className="flex flex-col gap-3">
        <h2 className="t-section font-display font-bold text-text">People</h2>
        {periodExplorer.isError && !periodExplorer.data ? (
          <InlineError message="Couldn't load this period." onRetry={() => void periodExplorer.refetch()} />
        ) : !periodExplorer.isPending && periodRows.length === 0 ? (
          <EmptyState size="compact" icon={Grid3x3} title={query ? 'Nobody matches' : 'Nobody has a checklist due here'} description={query ? 'Try another name.' : 'Pick another period, department or store.'} />
        ) : (
          <FillPeriodTable rows={periodRows} loading={periodExplorer.isPending} onOpen={setOpenPerson} />
        )}
      </section>
    </>
  );

  return (
    <div className="flex w-full flex-col gap-4 pt-2.5 sm:gap-6">
      {/* The stats lead the page, as in By checklist, so the two views read the same. */}
      {statsNode}

      <section aria-label="Filters" className="flex flex-wrap items-center gap-2">
        {/* The period is the main choice on this page, so it stays visible instead of hiding inside Filters. */}
        <PeriodTabControl value={scope} options={FILL_SCOPES} labels={FILL_SCOPE_LABEL} onChange={setScope} className="min-w-0 flex-1 sm:flex-none" fill />
        {/* On phones the stepper and Filters share one full-width row. From sm up, contents keeps them in the main row. */}
        <div className="flex w-full items-center gap-2 sm:contents">
          {scope !== 'all' && (
            <div className="min-w-0 flex-1 sm:hidden">
              <PeriodStepper
                label={win.label}
                onPrev={() => setOffset((o) => o - 1)}
                onNext={() => setOffset((o) => Math.min(0, o + 1))}
                nextDisabled={offset >= 0}
                prevLabel={`Previous ${FILL_SCOPE_LABEL[scope].toLowerCase()}`}
                nextLabel={`Next ${FILL_SCOPE_LABEL[scope].toLowerCase()}`}
                todayLabel={offset !== 0 ? `This ${FILL_SCOPE_LABEL[scope].toLowerCase()}` : undefined}
                onToday={offset !== 0 ? () => setOffset(0) : undefined}
              />
            </div>
          )}
          <FilterPanel
            label={win.label}
            count={activeFilterCount}
            onReset={resetFilters}
            step={scope === 'all' ? undefined : {
              onPrev: () => setOffset((o) => o - 1),
              onNext: () => setOffset((o) => Math.min(0, o + 1)),
              nextDisabled: offset >= 0,
              prevLabel: `Previous ${FILL_SCOPE_LABEL[scope].toLowerCase()}`,
              nextLabel: `Next ${FILL_SCOPE_LABEL[scope].toLowerCase()}`,
            }}
          >
            {leading && <FilterSection title="View">{leading}</FilterSection>}
            {orgWide && (
              <FilterSection title="Where">
                <Combobox
                  id="fill-department"
                  label="Department"
                  value={departmentId}
                  onChange={setDepartmentId}
                  isLoading={departments.isPending}
                  placeholder="All departments"
                  emptyOptionLabel="All departments"
                  options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
                />
                <Combobox
                  id="fill-store"
                  label="Store"
                  value={storeId}
                  onChange={setStoreId}
                  isLoading={stores.isPending}
                  placeholder="All stores"
                  emptyOptionLabel="All stores"
                  options={(stores.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
                />
              </FilterSection>
            )}
            {isDayScope && (
              <FilterSection title="Show">
                <ChoiceWrap>
                  {fillFilterOptions(filterCounts).map((o) => (
                    <ChoiceChip key={o.value} active={filter === o.value} onClick={() => setFilter(o.value)}>
                      {o.label}
                      <span className={cn('tabular-nums', o.badgeTone === 'danger' && filter !== o.value && 'text-danger')}>{o.badge}</span>
                    </ChoiceChip>
                  ))}
                </ChoiceWrap>
                <SelectDropdown aria-label="Sort" label="Sort" value={sort} options={FILL_SORT_OPTIONS} onChange={setSort} />
              </FilterSection>
            )}
          </FilterPanel>
        </div>
        <FilterChips chips={chips} />
        {scope !== 'all' && offset !== 0 && (
          <button type="button" onClick={() => setOffset(0)} className="hidden h-11 cursor-pointer items-center rounded-lg px-2 t-meta font-display font-semibold text-primary-700 outline-none hover:text-primary-900 focus-visible:ring-2 focus-visible:ring-primary-500/40 sm:inline-flex dark:text-primary-300">
            This {FILL_SCOPE_LABEL[scope].toLowerCase()}
          </button>
        )}
        <span className="hidden sm:block sm:flex-1" aria-hidden />
        <div className="flex w-full items-center gap-2 sm:w-auto">
          {!searchShown && (
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search people"
              aria-expanded={false}
              aria-controls="fill-search"
              className="ml-auto inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/60 bg-surface text-text-muted outline-none transition-colors duration-150 hover:bg-surface-hover hover:text-text focus-visible:ring-2 focus-visible:ring-primary-500/40 active:scale-[0.985] sm:hidden"
            >
              <Search size={16} aria-hidden="true" />
            </button>
          )}
          <div className={cn('flex-1 sm:w-64 sm:flex-none', !searchShown && 'hidden sm:block')}>
            <Input
              id="fill-search"
              icon={Search}
              placeholder="Search a name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onBlur={() => { if (!query.trim()) setSearchOpen(false); }}
              autoComplete="off"
              aria-label="Search people"
            />
          </div>
          <ExportMenu
            disabled={isDayScope ? !rows.length : !periodRows.length}
            aria-label="Export the fill chart"
            filename="fill-by-person"
            sheetName="Fill"
            title={exportTitleLines}
            getRows={isDayScope ? exportRows : exportPeriodRows}
            className="h-11 rounded-lg shrink-0"
          />
        </div>
      </section>

      {!isDayScope ? periodBody : forbidden ? (
        <NoticeBanner tone="neutral" icon={AlertTriangle}>The fill chart is for department heads, PC and Admin.</NoticeBanner>
      ) : heatmap.isError && !data ? (
        <InlineError message="Couldn't load the fill chart." onRetry={() => void heatmap.refetch()} />
      ) : (
        <>
          <section aria-label="People" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="t-section font-display font-bold text-text">Day by day</h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <ul className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-label="Legend">
                {LEGEND.map((s) => (
                  <li key={s} className="flex items-center gap-1.5 whitespace-nowrap t-meta font-medium text-text-muted">
                    <span className={cn('size-3 rounded', DAY_LOOK[s].cell)} aria-hidden />
                    {DAY_LOOK[s].label}
                  </li>
                ))}
              </ul>
            </div>

            {heatmap.isPending ? (
              <div className="flex flex-col gap-2" role="status" aria-label="Loading">
                {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full rounded-lg" />)}
              </div>
            ) : rows.length === 0 ? (
              <EmptyState size="compact" icon={Grid3x3} title={query ? 'Nobody matches' : `No daily checklists this ${FILL_SCOPE_LABEL[scope].toLowerCase()}`} description={query ? 'Try another name.' : `Pick another ${FILL_SCOPE_LABEL[scope].toLowerCase()} or check who the daily checklists are assigned to.`} />
            ) : shown.length === 0 ? (
              <EmptyState size="compact" icon={Trophy} title="Nobody here" description="Try another filter." action={{ label: 'Show everyone', onClick: () => setFilter('all') }} />
            ) : (
              <div ref={scrollerRef} className={cn('relative max-h-[min(72svh,56rem)] overflow-auto overscroll-x-contain rounded-2xl border border-border/60 bg-surface custom-scrollbar transition-opacity duration-200', heatmap.isFetching && 'opacity-80')}>
                <table className="w-max min-w-full border-collapse">
                  <caption className="sr-only">Checklist fill by person, {win.label}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="sticky left-0 top-0 z-30 border-b border-border/60 bg-surface px-3 py-2 text-left t-meta font-display font-semibold text-text-secondary">Person</th>
                      {data!.days.map((d) => (
                        <th key={d} scope="col" data-today={d === data!.today} className={cn('sticky top-0 z-20 w-6 min-w-6 border-b border-border/60 bg-surface px-0 py-2 text-center', d === data!.today && 'bg-[color-mix(in_oklab,var(--color-primary-500)_10%,var(--color-surface))]')}>
                          <span className="flex flex-col items-center leading-tight">
                            <span className="t-meta font-semibold tabular-nums text-text-secondary">{Number(d.slice(8))}</span>
                            <span className="t-meta text-text-muted">{weekdayOf(d).slice(0, 1)}</span>
                          </span>
                        </th>
                      ))}
                      <th scope="col" className={cn(COUNT_HEAD_CLASS, 'w-28 min-w-28 sticky top-0 z-20 border-b border-border/60 bg-surface')} title="Days with every checklist filled out of days due">Completion</th>
                      <th scope="col" className={cn(COUNT_HEAD_CLASS, 'w-28 min-w-28 sticky top-0 z-20 border-l border-b border-border/60 bg-surface')} title="Good answers out of checked answers they gave. Critical questions count twice. Separated out: it measures accuracy, not fill">Compliance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {shown.map((p) => (
                      <tr key={p.userId} className="group transition-colors duration-150 hover:bg-surface-hover/40">
                        <th scope="row" className="sticky left-0 z-10 bg-surface px-2 py-1.5 text-left font-normal transition-colors duration-150 group-hover:bg-surface-hover">
                          <button
                            type="button"
                            onClick={() => setOpenPerson(p.userId)}
                            className="flex min-h-11 w-40 sm:w-56 items-center gap-2 rounded-lg px-1 text-left outline-none transition-colors duration-150 hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-primary-500/40 cursor-pointer"
                          >
                            <LevelAvatar name={p.name} src={p.avatarUrl} level={p.missedStreak >= 2 ? 'red' : null} size="sm" />
                            <span className="flex min-w-0 flex-col">
                              <span className="line-clamp-2 leading-snug break-words t-card font-display font-semibold text-text">{p.name}</span>
                              {p.missedStreak >= 2 ? (
                                <span className="line-clamp-1 t-meta font-medium text-danger">Missed {p.missedStreak} days running</span>
                              ) : (p.departmentName || p.storeName) ? (
                                <span className="line-clamp-1 t-meta text-text-muted">{[p.departmentName, p.storeName].filter(Boolean).join(', ')}</span>
                              ) : null}
                            </span>
                          </button>
                        </th>
                        {p.cells.map((c) => (
                          <td key={c.date} className={cn('px-0 py-1.5 text-center', c.date === data!.today && 'bg-primary-500/10')}>
                            <FillDayCell userId={p.userId} personName={p.name} cell={c} />
                          </td>
                        ))}
                        <td className={cn(COUNT_CELL_CLASS, 'w-28 min-w-28')}>
                            <FillCountCell done={p.due - p.missed} due={p.due} pct={p.fillRate} unit={p.due === 1 ? 'day' : 'days'} />
                        </td>
                        <td className={cn(COUNT_CELL_CLASS, 'w-28 min-w-28 border-l border-border/60')}>
                          <FillCountCell done={p.answersGood} due={p.answersChecked} pct={p.compliancePct} emptyTitle="No answers of theirs were checked in this month" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <PersonAttentionSheet userId={openPerson} onClose={() => setOpenPerson(null)} />
    </div>
  );
};
