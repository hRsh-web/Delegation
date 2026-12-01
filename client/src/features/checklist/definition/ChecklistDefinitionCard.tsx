import { memo, useCallback, useMemo, type ReactNode } from 'react';
import { AlertCircle, Calendar, Camera, Check, ListChecks, MapPin, PenLine, ScanLine, Store, Wallet, type LucideIcon } from 'lucide-react';
import { definitionState } from './definitionState';
import { ChecklistProgressBar, DepartmentChip } from '../../../components';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip';
import { cn } from '@/lib/utils';
import { smallRateToneClass, smallInverseRateToneClass, rateBarClass, formatDate, orgDayKey, plural } from '../checklistDisplay';
import { DefinitionActions } from './DefinitionActions';
import { useDefinitionDelete } from './useDefinitionDelete';
import { scheduleDetail, scheduleLabel } from './scheduleLabel';
import { RECURRENCE_REGISTRY } from '../recurrenceRegistry';
import { CHECKLIST_ICON_MAP } from './checklistIconMap';
import { ChecklistIconTile } from './ChecklistIconTile';
import { RESPONSE_MODE_ICON, RESPONSE_MODE_LABEL } from './form/formConstants';
import type { ChecklistDefinition, ChecklistItemType } from '../../../api/checklistDefinitions';

interface ChecklistDefinitionCardProps {
  definition: ChecklistDefinition;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelected?: (id: string) => void;
  /** Opens the quick view with scores and the editor. */
  onOpen?: (id: string) => void;
}

const TAG_BY_ITEM_TYPE: Partial<Record<ChecklistItemType, string>> = {
  GPS: 'GPS',
  SIGNATURE: 'Signature',
  DUAL_SIGNATURE: 'Dual signature',
  CASH_TALLY: 'Cash tally',
  RATING: 'Rating',
  QR_SCAN: 'QR scan',
};

const TAG_ICON_BY_LABEL: Record<string, LucideIcon> = {
  'Photo proof': Camera,
  GPS: MapPin,
  Signature: PenLine,
  'Dual signature': PenLine,
  'Cash tally': Wallet,
  'QR scan': ScanLine,
};

const startsAfterToday = (startDate: string) => orgDayKey(new Date(startDate).getTime()) > orgDayKey(Date.now());

const cardTags = (definition: ChecklistDefinition) => {
  const tags: string[] = [];
  if (definition.items.some(i => i.requiredImageCount > 0)) tags.push('Photo proof');
  for (const [itemType, label] of Object.entries(TAG_BY_ITEM_TYPE)) {
    if (definition.items.some(i => i.itemType === itemType)) tags.push(label);
  }
  return tags;
};

const TITLE_CLASS = 'font-display text-base font-bold text-text leading-snug line-clamp-2 min-h-[2.5rem]';

// The title link covers the whole card, so a tap anywhere opens it. Actions sit above it (relative z-10).
const STRETCH_CLASS =
  'text-left outline-none cursor-pointer after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-primary-500/40';

/** A figure with a hover tooltip, so the abbreviation on the card still says what it means. */
const Hint = ({ tip, children }: { tip: string; children: ReactNode }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <span className="inline-flex min-w-0 cursor-default items-center gap-1">{children}</span>
    </TooltipTrigger>
    <TooltipContent side="top">{tip}</TooltipContent>
  </Tooltip>
);

/** One footer figure. Three cells are always drawn, so the figures line up across cards. */
const Figure = ({ label, tip, value, tone }: { label: string; tip: string; value: number | null; tone?: string }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <div className="flex min-w-0 cursor-default flex-col gap-0.5">
        <span className="t-meta font-semibold text-text-light">{label}</span>
        <span className={cn('t-card font-display font-bold tabular-nums', value === null ? 'text-text-light' : tone ?? 'text-text')}>
          {value === null ? '—' : `${value}%`}
        </span>
      </div>
    </TooltipTrigger>
    <TooltipContent side="top">{tip}</TooltipContent>
  </Tooltip>
);

// Short schedule for the card: "Daily · Mon–Sat". The full wording lives in the tooltip.
const shortSchedule = (d: ChecklistDefinition): string => {
  const detail = scheduleDetail(d);
  return [RECURRENCE_REGISTRY[d.recurrence].label, detail?.replace(/ – /g, '–')].filter(Boolean).join(' · ');
};

export const ChecklistDefinitionCard = memo(function ChecklistDefinitionCard({
  definition,
  selectionMode = false,
  selected = false,
  onToggleSelected,
  onOpen,
}: ChecklistDefinitionCardProps) {
  const { remove, isDeleting } = useDefinitionDelete(definition);

  const Icon = CHECKLIST_ICON_MAP[definition.icon];
  const tags = useMemo(() => cardTags(definition), [definition]);
  const { id, name, completionRate, issueRate } = definition;
  const state = definitionState(definition);
  const startsLater = startsAfterToday(definition.startDate);
  const ResponseIcon = RESPONSE_MODE_ICON[definition.responseMode];

  const handleToggleSelected = useCallback(() => onToggleSelected?.(id), [onToggleSelected, id]);
  const handleOpen = useCallback(() => onOpen?.(id), [onOpen, id]);

  const firstDepartment = definition.departmentNames[0];
  const moreDepartments = definition.departmentNames.length - 1;
  const hasRuns = completionRate !== null;
  const today = definition.currentRate ?? null;
  const todayLabel = definition.currentRate !== null ? (definition.recurrence === 'DAILY' ? 'Today' : 'Run') : 'Today';
  const headline = today ?? completionRate;

  return (
    <article
      className={cn(
        'relative flex h-full flex-col gap-2.5 rounded-xl border bg-surface p-3.5 transition-colors duration-150',
        selected ? 'border-primary-500 bg-primary-500/5' : 'border-border hover:border-border-hover',
        isDeleting && 'pointer-events-none opacity-50',
      )}
    >
      {/* Header: icon, a two-line title that never reaches the toggle, then the toggle and menu. */}
      <div className="flex items-center gap-2.5">
        {selectionMode ? (
          <span
            aria-hidden
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150',
              selected ? 'border-primary-600 bg-primary-600 text-white' : 'border-border-hover text-transparent',
            )}
          >
            <Check size={14} strokeWidth={3} />
          </span>
        ) : (
          <ChecklistIconTile icon={Icon} name={name} size="dot" />
        )}
        <h3 className="min-w-0 flex-1">
          {selectionMode ? (
            <button type="button" aria-pressed={selected} onClick={handleToggleSelected} className={cn(TITLE_CLASS, STRETCH_CLASS)}>
              {name}
            </button>
          ) : (
            <button type="button" onClick={handleOpen} title={name} className={cn(TITLE_CLASS, STRETCH_CLASS, 'block w-full')}>
              {name}
            </button>
          )}
        </h3>
        {selectionMode ? null : <DefinitionActions definition={definition} onDelete={() => { void remove(); }} deleting={isDeleting} compact />}
      </div>

      {/* Meta: schedule, stores and questions as icon-and-number pairs, with alerts only when they apply. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-9 t-meta text-text-muted">
        <Hint tip={scheduleLabel(definition)}>
          <Calendar className="size-3.5 shrink-0" aria-hidden />
          <span className="whitespace-nowrap">{shortSchedule(definition)}</span>
        </Hint>
        <Hint tip={plural(definition.storeIds.length, 'store')}>
          <Store className="size-3.5 shrink-0" aria-hidden />
          <span className="tabular-nums">{definition.storeIds.length}</span>
        </Hint>
        <Hint tip={plural(definition.items.length, 'question')}>
          <ListChecks className="size-3.5 shrink-0" aria-hidden />
          <span className="tabular-nums">{definition.items.length}Q</span>
        </Hint>
        {definition.assigneeIds.length === 0 && (
          <Hint tip={state === 'draft' ? 'Draft, nobody assigned. Add people and it goes live.' : 'Nobody assigned'}>
            <AlertCircle className="size-3.5 shrink-0 text-warning" aria-hidden />
            <span className="text-warning">None</span>
          </Hint>
        )}
        {definition.responseMode !== 'SHARED' && (
          <Hint tip={RESPONSE_MODE_LABEL[definition.responseMode]}>
            <ResponseIcon className="size-3.5 shrink-0" aria-hidden />
          </Hint>
        )}
      </div>

      {/* Chips: one fixed row, so a card with no chips is the same height as one with several. */}
      <div className="flex h-7 items-center gap-1.5 pl-9">
        {firstDepartment && (
          <span className="min-w-0" title={definition.departmentNames.join(', ')}>
            <DepartmentChip name={firstDepartment} />
          </span>
        )}
        {moreDepartments > 0 && <span className="t-meta tabular-nums text-text-muted">+{moreDepartments}</span>}
        {tags.map((tag) => {
          const TagIcon = TAG_ICON_BY_LABEL[tag] ?? ListChecks;
          return (
            <Tooltip key={tag}>
              <TooltipTrigger asChild>
                <span className="inline-flex size-6 shrink-0 cursor-default items-center justify-center rounded-full bg-surface-hover text-text-muted">
                  <TagIcon className="size-3" aria-hidden />
                </span>
              </TooltipTrigger>
              <TooltipContent side="top">{tag}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>

      {/* Footer: three fixed figures, then a thin bar. Abbreviations are explained by their tooltips. */}
      <div className="mt-auto flex flex-col gap-2 border-t border-border/60 pt-2.5">
        <div className="grid grid-cols-3 gap-2">
          <Figure
            label={todayLabel}
            tip={definition.currentRate !== null ? 'Done on the current run' : 'Done today'}
            value={hasRuns ? headline : null}
            tone={headline === 100 ? 'text-success' : undefined}
          />
          <Figure label="All" tip="Done across every run so far" value={completionRate} tone={completionRate === null ? undefined : smallRateToneClass(completionRate)} />
          <Figure label="Flag" tip="Answers that were flagged, as a share of all answers" value={issueRate} tone={issueRate ? smallInverseRateToneClass(issueRate) : undefined} />
        </div>
        {hasRuns && definition.currentRate !== null ? (
          <ChecklistProgressBar done={definition.currentRate} total={100} bare thin />
        ) : (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
            {completionRate !== null ? (
              <div
                className={cn('h-full w-full origin-left rounded-full transition-transform duration-500 ease-out', rateBarClass(completionRate))}
                style={{ transform: `scaleX(${completionRate / 100})` }}
              />
            ) : null}
          </div>
        )}
        {!hasRuns && (
          <span className="t-meta text-text-muted">{startsLater ? `Starts ${formatDate(definition.startDate)}` : 'No runs yet'}</span>
        )}
      </div>
    </article>
  );
});
