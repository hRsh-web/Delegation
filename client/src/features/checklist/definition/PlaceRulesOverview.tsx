import { useNavigate } from 'react-router';
import { ArrowRight, MapPin } from 'lucide-react';
import { Button, EmptyState, InlineError, PageHeader, Skeleton } from '../../../components';
import { useChecklistDefinitionsQuery } from '../hook';

const STEPS_TEXT = [
  'Place rules are set per question, in the Questions step of each recurring checklist.',
  'Each rule picks the checklists, stores and departments it covers, and the answer setting for them: Gallery upload, Live photo or Not applicable.',
  'Rules are checked top to bottom and the first match wins. Places no rule covers use the question’s own setting, or a department switch if one is on.',
];

/** Lists every recurring checklist, with a direct link to its Questions step where place rules are edited. */
export const PlaceRulesOverview = () => {
  const navigate = useNavigate();
  const { data, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useChecklistDefinitionsQuery({});
  const definitions = data?.pages.flatMap((p) => p.data) ?? [];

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

      <section aria-labelledby="place-rules-checklists" className="flex flex-col gap-3">
        <h2 id="place-rules-checklists" className="t-section font-display font-bold text-text">Recurring checklists</h2>

        {isPending && (
          <div className="flex flex-col gap-3" aria-busy="true">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
          </div>
        )}

        {isError && <InlineError message="Could not load recurring checklists." onRetry={() => refetch()} />}

        {!isPending && !isError && definitions.length === 0 && (
          <EmptyState icon={MapPin} title="No recurring checklists yet" description="Create a recurring checklist first, then add place rules to its questions." />
        )}

        {!isPending && !isError && definitions.length > 0 && (
          <ul className="flex flex-col gap-3">
            {definitions.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-surface p-4 transition-colors duration-200 hover:border-primary-400/60"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="t-card font-display font-semibold text-text break-words">{d.name}</p>
                  <p className="t-meta text-text-muted">
                    {d.isActive ? 'Live' : 'Not live'} · {d.storeIds.length} store{d.storeIds.length === 1 ? '' : 's'}
                  </p>
                </div>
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
