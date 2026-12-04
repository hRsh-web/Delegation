import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog';
import { ChecklistProgressBar, SlidingTabs, type SlidingTabOption } from '../../../components';
import { cn } from '@/lib/utils';
import { ChecklistIconTile } from './ChecklistIconTile';
import { CHECKLIST_ICON_MAP } from './checklistIconMap';
import { ChecklistBuilder } from './builder/ChecklistBuilder';
import { ChecklistScoreBreakdown } from '../instance/ChecklistScoreBreakdown';
import { smallInverseRateToneClass, smallRateToneClass, plural } from '../checklistDisplay';
import { scheduleLabel } from './scheduleLabel';
import type { ChecklistDefinition } from '../../../api/checklistDefinitions';

type QuickTab = 'scores' | 'edit';

const TABS: SlidingTabOption<QuickTab>[] = [
  { value: 'scores', label: 'Scores' },
  { value: 'edit', label: 'Edit' },
];

interface ChecklistQuickViewProps {
  definition: ChecklistDefinition | null;
  /** Which tab opens first: cards open on Scores, rows open on Edit. */
  initialTab?: QuickTab;
  onClose: () => void;
}

const StatTile = ({ label, tip, value, tone, bar }: { label: string; tip: string; value: number | null; tone?: string; bar?: number }) => (
  <div title={tip} className="flex min-w-0 flex-col justify-between gap-2 rounded-xl border border-border bg-surface p-2 md:p-4">
    <span className="line-clamp-2 t-meta font-semibold uppercase leading-tight tracking-wide text-text-light">{label}</span>
    <span className={cn('t-stat font-display tabular-nums', value === null ? 'text-text-light' : tone ?? 'text-text')}>
      {value === null ? '—' : `${value}%`}
    </span>
    {bar !== undefined && <ChecklistProgressBar done={bar} total={100} bare thin />}
  </div>
);

/** The four headline figures on one grid, then the schedule line and breakdown on one row. */
const ScoresPanel = ({ definition }: { definition: ChecklistDefinition }) => (
  <div className="flex min-w-0 flex-col gap-4">
    <div className="grid grid-cols-4 gap-2 md:gap-3">
      <StatTile
        label="Today"
        tip="Done on the current run"
        value={definition.currentRate}
        tone={definition.currentRate === 100 ? 'text-success' : undefined}
      />
      <StatTile
        label="All time"
        tip="Done across every run so far"
        value={definition.completionRate}
        tone={definition.completionRate === null ? undefined : smallRateToneClass(definition.completionRate)}
        bar={definition.completionRate ?? undefined}
      />
      <StatTile label="Photo proof" tip="Photos that passed the check" value={definition.qualityRate} />
      <StatTile
        label="Flagged"
        tip="Answers that were flagged"
        value={definition.issueRate}
        tone={definition.issueRate ? smallInverseRateToneClass(definition.issueRate) : undefined}
      />
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-hover/40 px-4 py-3">
      <p className="min-w-0 t-meta text-text-muted">
        {scheduleLabel(definition)} · {plural(definition.storeIds.length, 'store')} · {plural(definition.items.length, 'question')}
      </p>
      <ChecklistScoreBreakdown definitionId={definition.id} title={definition.name} />
    </div>
  </div>
);

/** Keyed by checklist, so opening another card starts on Scores again. */
const QuickBody = ({ definition, initialTab, onClose }: { definition: ChecklistDefinition; initialTab: QuickTab; onClose: () => void }) => {
  const [tab, setTab] = useState<QuickTab>(initialTab);
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-none flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-border/60 px-4 py-3.5 sm:px-5 sm:py-4 sm:pr-16">
        <ChecklistIconTile icon={CHECKLIST_ICON_MAP[definition.icon]} name={definition.name} size="dot" />
        {/* The close button sits on this row, so only the name keeps clear of it; the switch can use the full width below. */}
        <div className="min-w-0 flex-1 max-sm:pr-10">
          <DialogTitle className="line-clamp-2 font-display text-base font-bold leading-snug text-text" title={definition.name}>
            {definition.name}
          </DialogTitle>
          <DialogDescription className="sr-only">Scores and edit for {definition.name}</DialogDescription>
        </div>
        {/* Phones: the switch takes a full row under the name, so the name is never cut short beside it. */}
        <SlidingTabs<QuickTab> label="Checklist view" value={tab} options={TABS} onChange={setTab} size="sm" fill="phone" />
      </div>
      {/* The only scroll area. The header above stays put, and the editor's own header and save bar stick inside it. */}
      <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        {tab === 'scores' ? (
          <div className="p-4 sm:p-5">
            <ScoresPanel definition={definition} />
          </div>
        ) : (
          <ChecklistBuilder definitionId={definition.id} onDone={onClose} embedded />
        )}
      </div>
    </div>
  );
};

/** Opens from a card on the list page, so scores and edits happen without leaving it. */
export const ChecklistQuickView = ({ definition, initialTab = 'scores', onClose }: ChecklistQuickViewProps) => (
  <Dialog open={definition !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
    {/* One height for both tabs, so switching between Scores and Edit never resizes the dialog. */}
    <DialogContent className="flex h-[92dvh] w-[calc(100vw-1.5rem)] min-w-0 flex-col gap-0 overflow-hidden p-0 sm:h-[min(86dvh,48rem)] sm:max-w-4xl">
      {definition && <QuickBody key={definition.id} definition={definition} initialTab={initialTab} onClose={onClose} />}
    </DialogContent>
  </Dialog>
);
