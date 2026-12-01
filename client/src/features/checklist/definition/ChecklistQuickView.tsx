import { useState } from 'react';
import { Pencil } from 'lucide-react';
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

/** The headline figures the card already carries, laid out for a dialog. */
const ScoresPanel = ({ definition }: { definition: ChecklistDefinition }) => {
  const figures: { label: string; tip: string; value: number | null; tone?: string }[] = [
    { label: 'Today', tip: 'Done on the current run', value: definition.currentRate, tone: definition.currentRate === 100 ? 'text-success' : undefined },
    { label: 'All time', tip: 'Done across every run so far', value: definition.completionRate, tone: definition.completionRate === null ? undefined : smallRateToneClass(definition.completionRate) },
    { label: 'Photo proof', tip: 'Photos that passed the check', value: definition.qualityRate },
    { label: 'Flagged', tip: 'Answers that were flagged', value: definition.issueRate, tone: definition.issueRate ? smallInverseRateToneClass(definition.issueRate) : undefined },
  ];
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {figures.map((f) => (
          <div key={f.label} title={f.tip} className="flex flex-col gap-1 rounded-xl border border-border bg-surface p-3.5">
            <dt className="t-meta font-semibold uppercase tracking-wider text-text-light">{f.label}</dt>
            <dd className={cn('t-stat font-display tabular-nums', f.value === null ? 'text-text-light' : f.tone ?? 'text-text')}>
              {f.value === null ? '—' : `${f.value}%`}
            </dd>
          </div>
        ))}
      </dl>
      {definition.completionRate !== null && (
        <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-surface-hover/40 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <span className="t-meta font-semibold uppercase tracking-wider text-text-light">All time</span>
            <span className="t-card font-display font-bold tabular-nums text-text">{definition.completionRate}%</span>
          </div>
          <ChecklistProgressBar done={definition.completionRate} total={100} bare thin />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-hover/40 p-3.5">
        <p className="t-meta text-text-muted">
          {scheduleLabel(definition)} · {plural(definition.storeIds.length, 'store')} · {plural(definition.items.length, 'question')}
        </p>
        <ChecklistScoreBreakdown definitionId={definition.id} title={definition.name} />
      </div>
    </div>
  );
};

/** Keyed by checklist, so opening another card starts on Scores again. */
const QuickBody = ({ definition, initialTab, onClose }: { definition: ChecklistDefinition; initialTab: QuickTab; onClose: () => void }) => {
  const [tab, setTab] = useState<QuickTab>(initialTab);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-5 py-4 pr-14">
        <ChecklistIconTile icon={CHECKLIST_ICON_MAP[definition.icon]} name={definition.name} size="dot" />
        <div className="min-w-0 flex-1">
          <DialogTitle className="truncate font-display text-base font-bold text-text" title={definition.name}>{definition.name}</DialogTitle>
          <DialogDescription className="sr-only">Scores and edit for {definition.name}</DialogDescription>
        </div>
        <SlidingTabs<QuickTab> label="Checklist view" value={tab} options={TABS} onChange={setTab} size="sm" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {tab === 'scores' ? (
          <ScoresPanel definition={definition} />
        ) : (
          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-1.5 t-meta font-semibold text-text-muted">
              <Pencil className="size-3.5" aria-hidden /> Editing saves straight to this checklist
            </span>
            <ChecklistBuilder definitionId={definition.id} onDone={onClose} />
          </div>
        )}
      </div>
    </>
  );
};

/** Opens from a card on the list page, so scores and edits happen without leaving it. */
export const ChecklistQuickView = ({ definition, initialTab = 'scores', onClose }: ChecklistQuickViewProps) => (
  <Dialog open={definition !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
      {definition && <QuickBody key={definition.id} definition={definition} initialTab={initialTab} onClose={onClose} />}
    </DialogContent>
  </Dialog>
);
