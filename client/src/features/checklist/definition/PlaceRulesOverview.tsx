import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, MapPin, Users } from 'lucide-react';
import { Button, EmptyState, InlineError, PageHeader, Skeleton, ToggleChip } from '../../../components';
import { cn } from '@/lib/utils';
import { useChecklistDefinitionsQuery, useDepartmentsQuery } from '../hook';
import { UnderlineTabs, type UnderlineOption } from './UnderlineTabs';

type OverviewView = 'cards' | 'list';
const VIEW_TABS: readonly UnderlineOption<OverviewView>[] = [
  { value: 'cards', label: 'Cards' },
  { value: 'list', label: 'List' },
];

const STEPS_TEXT = [
  'Place rules are set per question, in the Questions step of each recurring checklist.',
  'Each rule picks the checklists, stores and departments it covers, and the answer setting for them: Gallery upload, Live photo or Not applicable.',
  'Rules are checked top to bottom and the first match wins. Places no rule covers use the question’s own setting, or a department switch if one is on.',
];

const CARD_SKELETON_COUNT = 6;

/**
 * Lists every recurring checklist as a card, with a department filter and a running total, and a
 * direct link into each one's Questions step where its place rules are edited.
 */
export const PlaceRulesOverview = () => {
  const navigate = useNavigate();
  const departmentsQ = useDepartmentsQuery();
  const departments = useMemo(() => departmentsQ.data ?? [], [departmentsQ.data]);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [view, setView] = useState<OverviewView>('cards');
  const selectedDepartment = departmentId ? departments.find((d) => d.id === departmentId) : undefined;

  const { data, isPending, isPlaceholderData, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useChecklistDefinitionsQuery(departmentId ? { departmentId } : {});
  const definitions = useMemo(() => data?.pages.flatMap((p) => p.data) ?? [], [data]);
  const totalPeople = useMemo(() => definitions.reduce((sum, d) => sum + d.assigneeIds.length, 0), [definitions]);
  // keepPreviousData means switching departments never clears the page to a bare skeleton; the old
  // list just dims in place (via isPlaceholderData) until the new one is ready, so it reads as one
  // smooth swap instead of a flash-then-jump.
  const isRefreshing = isPlaceholderData;

  return (
    <div className="flex w-full flex-col gap-6 pt-2.5">
      <div className="hidden sm:block">
        <PageHeader
          icon={MapPin}
          title="Place rules"
          subtitle="Pick which checklists, stores and departments get a different answer setting for each question."
        />
      </div>

      <section aria-label="How place rules work" className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-surface p-4 sm:p-5">
        <h2 className="t-card font-display font-semibold text-text">How it works</h2>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 t-meta text-text-muted">
          {STEPS_TEXT.map((text) => <li key={text}>{text}</li>)}
        </ol>
      </section>

      <section aria-labelledby="place-rules-checklists" className="flex flex-col gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 id="place-rules-checklists" className="t-section font-display font-bold text-text">Recurring checklists</h2>
          {!isPending && !isError && (
            <span className="t-meta text-text-muted tabular-nums">
              {definitions.length} checklist{definitions.length === 1 ? '' : 's'}
              {' · '}{totalPeople} {totalPeople === 1 ? 'person' : 'people'} assigned
              {selectedDepartment && ` in ${selectedDepartment.name}`}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          {departments.length > 0 && (
            <div role="group" aria-label="Filter by department" className="flex flex-wrap gap-1.5">
              <ToggleChip on={departmentId === null} onClick={() => setDepartmentId(null)}>All departments</ToggleChip>
              {departments.map((d) => (
                <ToggleChip key={d.id} on={departmentId === d.id} onClick={() => setDepartmentId((cur) => (cur === d.id ? null : d.id))}>
                  {d.name}
                </ToggleChip>
              ))}
            </div>
          )}
          {!isPending && !isError && definitions.length > 0 && (
            <UnderlineTabs label="View" value={view} options={VIEW_TABS} onChange={setView} />
          )}
        </div>

        {isPending && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
            {Array.from({ length: CARD_SKELETON_COUNT }, (_, i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
          </div>
        )}

        {isError && <InlineError message="Could not load recurring checklists." onRetry={() => refetch()} />}

        {!isPending && !isError && definitions.length === 0 && (
          <EmptyState
            icon={MapPin}
            title={selectedDepartment ? `No checklist has anyone from ${selectedDepartment.name}` : 'No recurring checklists yet'}
            description={selectedDepartment ? 'Pick another department, or assign someone from this one on a checklist first.' : 'Create a recurring checklist first, then add place rules to its questions.'}
          />
        )}

        {!isPending && !isError && definitions.length > 0 && view === 'cards' && (
          <div className={cn('grid grid-cols-1 gap-3 transition-opacity duration-150 sm:grid-cols-2 xl:grid-cols-3', isRefreshing && 'opacity-60')}>
            {definitions.map((d) => (
              <article
                key={d.id}
                className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border/60 bg-surface p-4 transition-colors duration-200 hover:border-primary-400/60"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="t-card font-display font-semibold text-text break-words">{d.name}</p>
                  <p className="t-meta text-text-muted">
                    {d.isActive ? 'Live' : 'Not live'} · {d.storeIds.length} store{d.storeIds.length === 1 ? '' : 's'}
                  </p>
                </div>

                {d.departmentNames.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {d.departmentNames.map((name) => (
                      <span
                        key={name}
                        className={name === selectedDepartment?.name
                          ? 'rounded-full border border-primary-500/40 bg-primary-500/10 px-2 py-0.5 t-meta font-medium text-primary-700 dark:text-primary-300'
                          : 'rounded-full border border-border/70 bg-surface-hover/60 px-2 py-0.5 t-meta text-text-secondary'}
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <span className="flex items-center gap-1 t-meta text-text-muted">
                    <Users size={12} className="shrink-0" aria-hidden /> {d.assigneeIds.length} assigned
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/admin/scheduled-checklists/builder/${d.id}?step=items`)}
                    className="font-display pointer-coarse:h-11"
                  >
                    <span>Edit place rules</span>
                    <ArrowRight size={13} />
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}

        {!isPending && !isError && definitions.length > 0 && view === 'list' && (
          <ul className={cn('flex flex-col gap-2 transition-opacity duration-150', isRefreshing && 'opacity-60')}>
            {definitions.map((d) => (
              <li
                key={d.id}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-border/60 bg-surface p-3 transition-colors duration-150 hover:border-primary-400/60 sm:px-4"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate t-card font-display font-semibold text-text">{d.name}</p>
                  <p className="flex flex-wrap items-center gap-1.5 t-meta text-text-muted">
                    <span className="shrink-0">{d.isActive ? 'Live' : 'Not live'} · {d.storeIds.length} store{d.storeIds.length === 1 ? '' : 's'}</span>
                    {d.departmentNames.map((name) => (
                      <span
                        key={name}
                        className={name === selectedDepartment?.name
                          ? 'rounded-full border border-primary-500/40 bg-primary-500/10 px-2 py-0.5 t-meta font-medium text-primary-700 dark:text-primary-300'
                          : 'rounded-full border border-border/70 bg-surface-hover/60 px-2 py-0.5 t-meta text-text-secondary'}
                      >
                        {name}
                      </span>
                    ))}
                  </p>
                </div>
                <span className="hidden shrink-0 items-center gap-1 t-meta text-text-muted sm:flex">
                  <Users size={12} className="shrink-0" aria-hidden /> {d.assigneeIds.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/admin/scheduled-checklists/builder/${d.id}?step=items`)}
                  className="shrink-0 font-display pointer-coarse:h-11"
                >
                  <span className="hidden sm:inline">Edit place rules</span>
                  <ArrowRight size={13} />
                </Button>
              </li>
            ))}
          </ul>
        )}

        {hasNextPage && (
          <div className="flex justify-center">
            <Button type="button" variant="outline" size="sm" onClick={() => fetchNextPage()} isLoading={isFetchingNextPage} className="font-display">
              Load more
            </Button>
          </div>
        )}
      </section>
    </div>
  );
};
