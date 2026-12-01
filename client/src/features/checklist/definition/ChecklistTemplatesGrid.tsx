import { useCallback, useMemo, useState } from 'react';
import { CreateButton } from '../../../components/createButton';
import { useNavigate, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateScoreCaches } from '../../../lib/queryHelpers';
import { useDebouncedValue } from '../../../lib/useDebouncedValue';
import { toast } from 'sonner';
import { DraftsDialog } from '../../drafts/DraftsDialog';
import { useDraftsQuery } from '../../drafts/hook';
import { Plus, ClipboardList, FileClock, FileDown, Upload, UserPlus, ListChecks as SelectIcon, X, Trash2, Repeat, Search, Settings2, Store, Building2, User, Layers } from 'lucide-react';
import { Button, Skeleton, EmptyState, InlineError, PageHeader, ViewToggle, ENTITY_CARD_CLASS, SearchField, AppliedFilters, SlidingTabs, type AppliedFilter, type SlidingTabOption, type ViewTab } from '../../../components';
import { ChoiceChip, ChoiceClear, ChoiceIcon, ChoiceWrap, OptionSection, OptionsSheet } from '../../../components/optionsSheet';
import { StatusFigureStats, type StatusFigureItem } from '../../dashboard/StatusFigureStats';
import { SelectDropdown } from '../../../components/dropdown/SelectDropdown';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip';
import { ChecklistQuickView } from './ChecklistQuickView';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useConfirm } from '@/components/confirmDialog';
import { cn } from '@/lib/utils';
import { useAuth } from '../../../context/AuthContext';
import { useChecklistDefinitionsQuery, useChecklistDefinitionsSummaryQuery, useStoresQuery, useDepartmentsQuery, useAssignableUsersQuery } from '../hook';
import { ChecklistDefinitionCard } from './ChecklistDefinitionCard';
import { ChecklistBulkImportModal } from './bulkImport/ChecklistBulkImportModal';
import { ChecklistCreateImportModal } from './bulkImport/ChecklistCreateImportModal';
import { ExportDialog } from '../../reports';
import { plural } from '../checklistDisplay';
import { RECURRENCE_LABEL, RECURRENCE_ORDER } from '../recurrenceRegistry';
import { ChecklistDefinitionRows, ChecklistDefinitionTable } from './ChecklistDefinitionViews';
import { checklistDefinitionApi, type ChecklistRecurrence, type DefinitionSort } from '../../../api/checklistDefinitions';

interface ChecklistTemplatesGridProps {
  className?: string;
}

const RECURRENCE_TABS: Array<ChecklistRecurrence | 'all'> = ['all', ...RECURRENCE_ORDER];

const RECURRENCE_SHORT: Partial<Record<ChecklistRecurrence, string>> = {
  QUARTERLY: 'Qtr',
  TWICE_WEEKLY: '2×/wk',
  TWICE_MONTHLY: '2×/mo',
  ONE_TIME: 'Once',
};

const SORT_OPTIONS: { value: DefinitionSort; label: string }[] = [
  { value: 'name', label: 'A–Z' },
  { value: 'name-desc', label: 'Z–A' },
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
];

type DefinitionView = 'cards' | 'list' | 'table';
const VIEW_TABS: ViewTab<DefinitionView>[] = [
  { key: 'cards', label: 'Cards' },
  { key: 'list', label: 'List' },
  { key: 'table', label: 'Table', mobileHidden: true },
];
const VIEW_KEYS: readonly string[] = VIEW_TABS.map((t) => t.key);

type StatusFilter = 'all' | 'active' | 'draft' | 'paused';

// Same four-card look as the Team checklists page: colour sits only in the icon square.
const STATUS_ITEMS: readonly StatusFigureItem<StatusFilter>[] = [
  { key: 'all', kind: 'total', label: 'All', help: 'Every checklist' },
  { key: 'active', kind: 'completed', label: 'Active', help: 'Running on its schedule' },
  { key: 'draft', kind: 'total', label: 'Draft', help: 'Saved, nobody assigned yet' },
  { key: 'paused', kind: 'total', label: 'Paused', help: 'Switched off for now' },
];

type Period = 'all' | 'week' | 'month' | 'year';
const PERIOD_OPTIONS: readonly SlidingTabOption<Period>[] = [
  { value: 'all', label: 'All', shortLabel: 'All' },
  { value: 'week', label: 'Week', shortLabel: 'Week' },
  { value: 'month', label: 'Month', shortLabel: 'Month' },
  { value: 'year', label: 'Year', shortLabel: 'Year' },
];

const periodStartIso = (period: Period): string | undefined => {
  if (period === 'all') return undefined;
  const now = new Date();
  if (period === 'week') {
    const mondayOffset = (now.getDay() + 6) % 7;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset).toISOString();
  }
  if (period === 'month') return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  return new Date(now.getFullYear(), 0, 1).toISOString();
};

const BUILDER_PATH = '/admin/scheduled-checklists/builder';

const ChecklistCardSkeleton = () => (
  <div className={cn(ENTITY_CARD_CLASS, 'gap-3 sm:gap-4 justify-start')}>
    <div className="flex items-start justify-between gap-3">
      <Skeleton className="size-10 rounded-xl shrink-0" />
      <Skeleton className="h-6 w-20 rounded-full" />
    </div>
    <Skeleton className="h-5 w-3/4" />
    <div className="flex flex-wrap gap-1.5">
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="h-6 w-16 rounded-full" />
      <Skeleton className="h-6 w-24 rounded-full" />
    </div>
    <div className="flex flex-col gap-1.5">
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-1.5 w-full rounded-full" />
    </div>
  </div>
);

export const ChecklistTemplatesGrid = ({ className = '' }: ChecklistTemplatesGridProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManage = user?.role === 'ADMIN' || user?.role === 'PC';
  const [showExport, setShowExport] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showCreateImport, setShowCreateImport] = useState(false);
  const [showDrafts, setShowDrafts] = useState(false);
  const { data: checklistDrafts } = useDraftsQuery('CHECKLIST', canManage);
  const recurrenceParam = searchParams.get('recurrence')?.toLowerCase();
  const recurrence = RECURRENCE_TABS.find((r) => r.toLowerCase() === recurrenceParam) ?? 'all';
  const statusParam = searchParams.get('status');
  const status: StatusFilter = statusParam === 'active' || statusParam === 'draft' || statusParam === 'paused' ? statusParam : 'all';
  const storeId = searchParams.get('store') ?? '';
  const departmentId = searchParams.get('department') ?? '';
  const assigneeId = searchParams.get('user') ?? '';
  const viewParam = searchParams.get('view');
  const view: DefinitionView = VIEW_KEYS.includes(viewParam ?? '') ? (viewParam as DefinitionView) : 'cards';
  const periodParam = searchParams.get('period');
  const period: Period = periodParam === 'week' || periodParam === 'month' || periodParam === 'year' ? periodParam : 'all';
  const groupByStore = searchParams.get('group') === 'store';
  const sortParam = searchParams.get('sort');
  const sort: DefinitionSort = SORT_OPTIONS.find((o) => o.value === sortParam)?.value ?? 'name';

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);
  const [sheetQuery, setSheetQuery] = useState('');
  const isFiltered = recurrence !== 'all' || status !== 'all' || period !== 'all' || !!storeId || !!departmentId || !!assigneeId || !!search.trim();
  const [showFilters, setShowFilters] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const { data: stores } = useStoresQuery();
  const { data: departments } = useDepartmentsQuery();
  const { data: people } = useAssignableUsersQuery();
  const storeOptions = useMemo(() => (stores ?? []).filter((s) => s.isActive).map((s) => ({ value: s.id, label: s.name })), [stores]);
  const departmentOptions = useMemo(() => (departments ?? []).filter((d) => d.isActive).map((d) => ({ value: d.id, label: d.name })), [departments]);
  const peopleOptions = useMemo(() => (people ?? []).map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName ?? ''}`.trim() })), [people]);
  const storeNames = useMemo(() => new Map(storeOptions.map((o) => [o.value, o.label])), [storeOptions]);
  const departmentNames = useMemo(() => new Map(departmentOptions.map((o) => [o.value, o.label])), [departmentOptions]);
  const peopleNames = useMemo(() => new Map(peopleOptions.map((o) => [o.value, o.label])), [peopleOptions]);

  // The sheet's own search narrows the option lists in memory: no request, so it answers on each keystroke.
  const sheetNeedle = sheetQuery.trim().toLowerCase();
  const shownStores = useMemo(() => (sheetNeedle ? storeOptions.filter((o) => o.label.toLowerCase().includes(sheetNeedle)) : storeOptions), [storeOptions, sheetNeedle]);
  const shownDepartments = useMemo(() => (sheetNeedle ? departmentOptions.filter((o) => o.label.toLowerCase().includes(sheetNeedle)) : departmentOptions), [departmentOptions, sheetNeedle]);
  const shownPeople = useMemo(() => (sheetNeedle ? peopleOptions.filter((o) => o.label.toLowerCase().includes(sheetNeedle)) : peopleOptions), [peopleOptions, sheetNeedle]);
  const noSheetMatch = sheetNeedle !== '' && shownStores.length + shownDepartments.length + shownPeople.length === 0;

  const createdFrom = useMemo(() => periodStartIso(period), [period]);

  const { data, isPending, isError, isPlaceholderData, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useChecklistDefinitionsQuery({
    ...(recurrence === 'all' ? {} : { recurrence }),
    ...(status === 'all' ? {} : status === 'active' ? { isActive: true } : { isActive: false, draft: status === 'draft' }),
    ...(storeId ? { storeId } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(assigneeId ? { assigneeId } : {}),
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(createdFrom ? { createdFrom } : {}),
    ...(sort === 'name' ? {} : { sort }),
  });
  const definitions = useMemo(() => data?.pages.flatMap((p) => p.data) ?? [], [data]);
  const total = data?.pages[0]?.meta?.total ?? definitions.length;
  const isRefreshing = isPlaceholderData;
  const [quickId, setQuickId] = useState<string | null>(null);
  const openQuick = useCallback((id: string) => setQuickId(id), []);
  const quickDefinition = useMemo(() => definitions.find((d) => d.id === quickId) ?? null, [definitions, quickId]);
  const [searchOpen, setSearchOpen] = useState(false);
  const activeFilterCount = (recurrence !== 'all' ? 1 : 0) + (storeId ? 1 : 0) + (departmentId ? 1 : 0) + (assigneeId ? 1 : 0);

  const { data: statusSummary } = useChecklistDefinitionsSummaryQuery({
    ...(recurrence === 'all' ? {} : { recurrence }),
    ...(storeId ? { storeId } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(assigneeId ? { assigneeId } : {}),
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(createdFrom ? { createdFrom } : {}),
  });

  const statusCounts = useMemo<Record<StatusFilter, number>>(() => ({
    all: statusSummary?.total ?? 0,
    active: statusSummary?.active ?? 0,
    draft: statusSummary?.draft ?? 0,
    paused: statusSummary?.paused ?? 0,
  }), [statusSummary]);

  const storeSections = useMemo(() => {
    if (!groupByStore) return null;
    const byStore = new Map<string, typeof definitions>();
    const noStore: typeof definitions = [];
    for (const d of definitions) {
      if (!d.storeIds.length) { noStore.push(d); continue; }
      for (const sid of d.storeIds) byStore.set(sid, [...(byStore.get(sid) ?? []), d]);
    }
    const sections = [...byStore.entries()]
      .map(([id, defs]) => ({ id, name: storeNames.get(id) ?? 'Unknown store', defs }))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (noStore.length) sections.push({ id: 'none', name: 'No store yet', defs: noStore });
    return sections;
  }, [groupByStore, definitions, storeNames]);

  const selection = useMemo(() => {
    const loaded = new Set(definitions.map((d) => d.id));
    return new Set([...selectedIds].filter((id) => loaded.has(id)));
  }, [definitions, selectedIds]);

  const setFilter = (key: 'recurrence' | 'status' | 'view' | 'store' | 'department' | 'user' | 'period' | 'group' | 'sort', value: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      const isDefault = value === 'all' || value === '' || (key === 'view' && value === 'cards') || (key === 'sort' && value === 'name');
      if (isDefault) next.delete(key); else next.set(key, value);
      return next;
    }, { replace: true });
    if (key !== 'view' && key !== 'group') setSelectedIds(new Set());
  };
  const clearFilters = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('recurrence');
      next.delete('status');
      next.delete('store');
      next.delete('department');
      next.delete('user');
      next.delete('period');
      return next;
    }, { replace: true });
    setSearch('');
    setSelectedIds(new Set());
  };

  const appliedFilters: AppliedFilter[] = [];
  if (storeId) appliedFilters.push({ key: 'store', label: storeNames.get(storeId) ?? 'One store', onRemove: () => setFilter('store', '') });
  if (departmentId) appliedFilters.push({ key: 'department', label: departmentNames.get(departmentId) ?? 'One department', onRemove: () => setFilter('department', '') });
  if (assigneeId) appliedFilters.push({ key: 'user', label: peopleNames.get(assigneeId) ?? 'One person', onRemove: () => setFilter('user', '') });

  const exitSelectMode = useCallback(() => { setSelectMode(false); setSelectedIds(new Set()); }, []);
  const toggleSelected = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);
  const allLoadedSelected = definitions.length > 0 && definitions.every((d) => selection.has(d.id));
  const toggleSelectAll = () => setSelectedIds(allLoadedSelected ? new Set() : new Set(definitions.map((d) => d.id)));

  const handleBulkDelete = async () => {
    const ids = [...selection];
    if (!ids.length) return;
    const ok = await confirm({
      title: `Delete ${plural(ids.length, 'checklist')}?`,
      description: `${ids.length === 1 ? 'This checklist and every run tied to it' : 'These checklists and every run tied to them'} will disappear from the app: My Checklists, Compliance, the Dashboard, everywhere.`,
      confirmLabel: `Yes, delete ${ids.length === 1 ? 'it' : 'all'}`,
      cancelLabel: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    setIsBulkDeleting(true);
    const results = await Promise.allSettled(ids.map((id) => checklistDefinitionApi.remove(id)));
    setIsBulkDeleting(false);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['checklist-definitions'] }),
      queryClient.invalidateQueries({ queryKey: ['checklist-instances'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      invalidateScoreCaches(queryClient),
    ]);

    const failedIds = ids.filter((_, i) => results[i].status === 'rejected');
    const succeeded = ids.length - failedIds.length;
    if (succeeded) toast.success(`Deleted ${plural(succeeded, 'checklist')}`);
    if (failedIds.length) {
      toast.error(`Couldn't delete ${plural(failedIds.length, 'checklist')}. They stay selected so you can try again.`);
      setSelectedIds(new Set(failedIds));
    } else {
      exitSelectMode();
    }
  };

  const actions = selectMode ? (
    <>
      <Button size="sm" variant="secondary" onClick={toggleSelectAll}>
        {allLoadedSelected ? 'Clear all' : hasNextPage ? 'Select loaded' : 'Select all'}
      </Button>
      <Button
        size="sm"
        variant="danger"
        onClick={handleBulkDelete}
        isLoading={isBulkDeleting}
        disabled={!selection.size}
      >
        {!isBulkDeleting && <Trash2 size={14} />}
        <span>Delete{selection.size > 0 ? ` (${selection.size})` : ''}</span>
      </Button>
      <Button size="sm" variant="secondary" className="min-w-11 sm:min-w-0" onClick={exitSelectMode} aria-label="Cancel selection">
        <X size={14} />
        <span className="hidden sm:inline">Cancel</span>
      </Button>
    </>
  ) : (
    canManage && (
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="secondary" className="h-8 min-w-8 sm:min-w-0" aria-label="Checklist tools">
              <Settings2 size={14} className="text-text-muted" />
              <span className="hidden sm:inline">Tools</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem onClick={() => setShowExport(true)}>
              <FileDown size={14} className="shrink-0 text-text-muted" />
              <span className="font-display font-semibold text-text">Export</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowBulkImport(true)}>
              <Upload size={14} className="shrink-0 text-text-muted" />
              <span className="font-display font-semibold text-text">Assign an existing checklist</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowCreateImport(true)}>
              <UserPlus size={14} className="shrink-0 text-text-muted" />
              <span className="font-display font-semibold text-text">Create new checklists from a sheet</span>
            </DropdownMenuItem>
            {definitions.length > 0 && (
              <DropdownMenuItem onClick={() => setSelectMode(true)}>
                <SelectIcon size={14} className="shrink-0 text-text-muted" />
                <span className="font-display font-semibold text-text">Select to delete</span>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setShowDrafts(true)}>
              <FileClock size={14} className="shrink-0 text-text-muted" />
              <span className="font-display font-semibold text-text">Drafts{checklistDrafts?.length ? ` (${checklistDrafts.length})` : ''}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <CreateButton label="New checklist" onClick={() => navigate(BUILDER_PATH)} />
      </div>
    )
  );

  return (
    <div className={cn('flex flex-col gap-4 w-full', className)}>
      <PageHeader
        icon={Repeat}
        title="Recurring Checklists"
        actions={actions}
      />

      {/* One compact toolbar: search and filters, period and view on top; status and frequency below. */}
      <div className="flex flex-col gap-3 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-xs p-3.5 sm:p-4">
        <StatusFigureStats items={STATUS_ITEMS} counts={statusCounts} active={status} onToggle={(key) => setFilter('status', key)} label="Checklists by status" />
        {/* Tier 1: Search, Store/People Filters, Period Sliding Tabs, Grouping & View Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            {searchOpen || search ? (
              <div className="relative h-10 w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onBlur={() => { if (!search.trim()) setSearchOpen(false); }}
                  placeholder="Search checklists, stores, people"
                  aria-label="Search checklists, stores or people"
                  className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-3 t-meta font-display text-text outline-none transition-colors placeholder:text-text-light focus:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-500/30"
                />
              </div>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setSearchOpen(true)}
                    aria-label="Search checklists, stores or people"
                    className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-text-secondary outline-none transition-colors duration-150 hover:border-border-hover hover:text-text focus-visible:ring-2 focus-visible:ring-primary-500/40"
                  >
                    <Search className="size-4" aria-hidden />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Search checklists, stores or people</TooltipContent>
              </Tooltip>
            )}
            <OptionsSheet
              isOpen={showFilters}
              setIsOpen={setShowFilters}
              activeCount={activeFilterCount}
              subtitle={plural(total, 'checklist')}
              onReset={clearFilters}
              canReset={activeFilterCount > 0}
              triggerLabel="Filter by store, department, person or frequency"
              iconOnly
              showLabel={`Show ${plural(total, 'checklist')}`}
            >
              <OptionSection
                icon={Repeat}
                label="How often"
                aside={recurrence !== 'all' && <ChoiceClear onClick={() => setFilter('recurrence', 'all')} />}
              >
                <ChoiceWrap>
                  {RECURRENCE_TABS.map((r) => (
                    <ChoiceChip
                      key={r}
                      active={recurrence === r}
                      onClick={() => setFilter('recurrence', r === 'all' ? 'all' : r.toLowerCase())}
                    >
                      {r === 'all' ? 'All' : RECURRENCE_SHORT[r] ?? RECURRENCE_LABEL[r]}
                    </ChoiceChip>
                  ))}
                </ChoiceWrap>
              </OptionSection>
              <SearchField
                value={sheetQuery}
                onChange={setSheetQuery}
                label="Search stores, departments and people"
                placeholder="Find a store, department or person"
                className="w-full"
              />
              {shownStores.length > 0 && (
                <OptionSection icon={Store} label="Store" aside={!!storeId && <ChoiceClear onClick={() => setFilter('store', '')} />}>
                  <ChoiceWrap>
                    {shownStores.map((o) => (
                      <ChoiceChip
                        key={o.value}
                        active={storeId === o.value}
                        onClick={() => setFilter('store', storeId === o.value ? '' : o.value)}
                        lead={<ChoiceIcon icon={Store} tone="bg-primary-600" />}
                      >
                        {o.label}
                      </ChoiceChip>
                    ))}
                  </ChoiceWrap>
                </OptionSection>
              )}
              {shownDepartments.length > 0 && (
                <OptionSection icon={Building2} label="Department" aside={!!departmentId && <ChoiceClear onClick={() => setFilter('department', '')} />}>
                  <ChoiceWrap>
                    {shownDepartments.map((o) => (
                      <ChoiceChip
                        key={o.value}
                        active={departmentId === o.value}
                        onClick={() => setFilter('department', departmentId === o.value ? '' : o.value)}
                        lead={<ChoiceIcon icon={Building2} tone="bg-coral-400" />}
                      >
                        {o.label}
                      </ChoiceChip>
                    ))}
                  </ChoiceWrap>
                </OptionSection>
              )}
              {shownPeople.length > 0 && (
                <OptionSection icon={User} label="Person" aside={!!assigneeId && <ChoiceClear onClick={() => setFilter('user', '')} />}>
                  <ChoiceWrap>
                    {shownPeople.map((o) => (
                      <ChoiceChip
                        key={o.value}
                        active={assigneeId === o.value}
                        onClick={() => setFilter('user', assigneeId === o.value ? '' : o.value)}
                        lead={<ChoiceIcon icon={User} tone="bg-success" />}
                      >
                        {o.label}
                      </ChoiceChip>
                    ))}
                  </ChoiceWrap>
                </OptionSection>
              )}
              {noSheetMatch && <p className="t-meta text-text-muted">No store, department or person matches “{sheetQuery.trim()}”.</p>}
            </OptionsSheet>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end lg:self-auto shrink-0">
            <SlidingTabs
              label="Period"
              value={period}
              options={PERIOD_OPTIONS}
              onChange={(next) => setFilter('period', next)}
              size="sm"
              fill="phone"
              className="min-w-0"
            />
            <div className="w-32">
              <SelectDropdown<DefinitionSort>
                label="Sort checklists"
                triggerClassName="h-10"
                aria-label="Sort checklists"
                value={sort}
                onChange={(next) => setFilter('sort', next)}
                options={SORT_OPTIONS}
              />
            </div>
            {view !== 'table' && (
              <Button
                size="sm"
                variant={groupByStore ? 'secondary' : 'ghost'}
                aria-pressed={groupByStore}
                onClick={() => setFilter('group', groupByStore ? '' : 'store')}
                className="h-8"
              >
                <Layers size={14} className={groupByStore ? 'text-primary-600' : 'text-text-muted'} />
                <span className="hidden sm:inline">By store</span>
              </Button>
            )}
            <ViewToggle tabs={VIEW_TABS} value={view} onChange={(next) => setFilter('view', next)} storageKey="view:recurring-checklists" />
          </div>
        </div>

      </div>

      <AppliedFilters items={appliedFilters} onClearAll={clearFilters} />

      {isError && (
        <InlineError message="We couldn't load your checklists. Check your connection and try again." onRetry={() => refetch()} />
      )}

      {isPending && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <ChecklistCardSkeleton key={i} />
          ))}
        </div>
      )}

      {!isPending && !isError && definitions.length === 0 && (
        isFiltered ? (
          <EmptyState
            icon={ClipboardList}
            title={`No ${status === 'all' ? '' : `${status} `}${recurrence === 'all' ? '' : `${RECURRENCE_LABEL[recurrence].toLowerCase()} `}checklists`}
            description="Nothing matches these filters yet. Try another tab, or clear the filters."
            action={{ label: 'Clear filters', onClick: clearFilters }}
          />
        ) : (
          <EmptyState
            icon={ClipboardList}
            title="No checklists yet"
            description={
              canManage
                ? 'Set up your first recurring checklist for opening routines, safety walkthroughs, audits, or anything your stores repeat.'
                : 'Nothing here yet. Check back once an admin sets one up.'
            }
            action={canManage ? { label: 'Create new checklist', icon: Plus, onClick: () => navigate(BUILDER_PATH) } : undefined}
          />
        )
      )}

      {definitions.length > 0 && view === 'table' && (
        <div className={cn('transition-opacity', isRefreshing && 'opacity-60')}>
          <ChecklistDefinitionTable definitions={definitions} selectionMode={selectMode} selection={selection} onToggleSelected={toggleSelected} />
        </div>
      )}

      {definitions.length > 0 && view === 'list' && (
        <div className={cn('flex flex-col gap-5 transition-opacity', isRefreshing && 'opacity-60')}>
          {storeSections ? (
            storeSections.map((section) => (
              <div key={section.id} className="flex flex-col gap-2">
                <div className="flex items-center gap-2 px-1">
                  <Store size={14} className="text-text-muted shrink-0" aria-hidden />
                  <h3 className="t-card font-display font-bold text-text">{section.name}</h3>
                  <span className="t-meta font-display text-text-muted">{plural(section.defs.length, 'checklist')}</span>
                </div>
                <ChecklistDefinitionRows definitions={section.defs} selectionMode={selectMode} selection={selection} onToggleSelected={toggleSelected} />
              </div>
            ))
          ) : (
            <ChecklistDefinitionRows definitions={definitions} selectionMode={selectMode} selection={selection} onToggleSelected={toggleSelected} />
          )}
        </div>
      )}

      {definitions.length > 0 && view === 'cards' && (
        <div className={cn('flex flex-col gap-6 transition-opacity', isRefreshing && 'opacity-60')}>
          {storeSections ? (
            storeSections.map((section) => (
              <div key={section.id} className="flex flex-col gap-3">
                <div className="flex items-center gap-2 px-1">
                  <Store size={14} className="text-text-muted shrink-0" aria-hidden />
                  <h3 className="t-card font-display font-bold text-text">{section.name}</h3>
                  <span className="t-meta font-display text-text-muted">{plural(section.defs.length, 'checklist')}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {section.defs.map((d) => (
                    <ChecklistDefinitionCard
                      key={d.id}
                      definition={d}
                      selectionMode={selectMode}
                      selected={selection.has(d.id)}
                      onToggleSelected={toggleSelected}
                      onOpen={openQuick}
                    />
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {definitions.map((d) => (
                <ChecklistDefinitionCard
                  key={d.id}
                  definition={d}
                  selectionMode={selectMode}
                  selected={selection.has(d.id)}
                  onToggleSelected={toggleSelected}
                  onOpen={openQuick}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {!isPending && !isError && hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          className="self-center px-6 py-2.5 font-display font-semibold border-2 border-primary-500/40 text-primary-600 dark:text-primary-400 hover:border-primary-500 hover:bg-primary-50/60 dark:hover:bg-primary-900/20 transition-all duration-200 shadow-sm hover:shadow-md"
          onClick={() => fetchNextPage()}
          isLoading={isFetchingNextPage}
        >
          {isFetchingNextPage ? 'Loading' : `Load more (${total - definitions.length} remaining)`}
        </Button>
      )}

      <ChecklistQuickView definition={quickDefinition} onClose={() => setQuickId(null)} />

      {showExport && (
        <ExportDialog
          reportModule="checklists"
          title="Export Checklists"
          description="Every recurring checklist instance generated in the selected period, with completion progress per instance."
          onClose={() => setShowExport(false)}
        />
      )}

      <ChecklistBulkImportModal open={showBulkImport} onClose={() => setShowBulkImport(false)} />
      <ChecklistCreateImportModal open={showCreateImport} onClose={() => setShowCreateImport(false)} />
      <DraftsDialog kind="CHECKLIST" open={showDrafts} onClose={() => setShowDrafts(false)} onOpenDraft={(d) => { setShowDrafts(false); navigate(`${BUILDER_PATH}?draft=${d.id}`); }} />
    </div>
  );
};
