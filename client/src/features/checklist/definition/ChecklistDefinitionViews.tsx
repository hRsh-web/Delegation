import { memo, type ReactNode } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, DepartmentChip } from '../../../components';
import { TABLE_FRAME_CLASS, TH_CLASS, TH_CORNER_CLASS, TD_CLASS, TR_CLASS, TD_STICKY_CLASS, NUM_CLASS, FIRST_COL_WIDTH_CLASS } from '../../../components/dataTable';
import type { ChecklistDefinition } from '../../../api/checklistDefinitions';
import { smallRateToneClass } from '../checklistDisplay';
import { DefinitionActions } from './DefinitionActions';
import { useDefinitionDelete } from './useDefinitionDelete';
import { longScheduleLabel } from './scheduleLabel';
import { definitionState, STATE_LABEL } from './definitionState';

export interface DefinitionViewProps {
  definitions: readonly ChecklistDefinition[];
  selectionMode: boolean;
  selection: ReadonlySet<string>;
  onToggleSelected: (id: string) => void;
  /** Opens the checklist's editor. Called with the id of the row that was clicked. */
  onOpen: (id: string) => void;
}

const SelectBox = ({ selected, label }: { selected: boolean; label: string }) => (
  <span
    role="checkbox"
    aria-checked={selected}
    aria-label={label}
    className={cn(
      'flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors duration-150',
      selected ? 'border-primary-600 bg-primary-600 text-white' : 'border-border-hover text-transparent',
    )}
  >
    <Check size={14} strokeWidth={3} aria-hidden />
  </span>
);

const rateOf = (d: ChecklistDefinition): number | null => d.currentRate ?? d.completionRate;

const RateText = ({ value }: { value: number | null }) =>
  value === null
    ? <span className="text-text-muted">No runs</span>
    : <span className={cn('font-bold tabular-nums', value === 100 ? 'text-success' : smallRateToneClass(value))}>{value}%</span>;

/** A green dot for active, a red dot for anything switched off. The word is kept for screen readers and tooltips. */
export const StatusDot = ({ definition }: { definition: ChecklistDefinition }) => {
  const state = definitionState(definition);
  const label = STATE_LABEL[state];
  return (
    <span className="inline-flex items-center" title={label}>
      <span aria-hidden className={cn('size-2.5 rounded-full', state === 'live' ? 'bg-success' : 'bg-danger')} />
      <span className="sr-only">{label}</span>
    </span>
  );
};

const NameCell = ({ definition, selectionMode, selected, onToggle, onOpen, stretch = false }: {
  definition: ChecklistDefinition;
  selectionMode: boolean;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  /** Cards stretch the name over the whole card, so any part of it opens the checklist. */
  stretch?: boolean;
}) => (
  <div className="flex min-w-0 items-start gap-3">
    {selectionMode && <SelectBox selected={selected} label={`Select ${definition.name}`} />}
    <button
      type="button"
      onClick={selectionMode ? onToggle : onOpen}
      aria-pressed={selectionMode ? selected : undefined}
      title={definition.name}
      className={cn(
        'min-w-0 break-words text-sm font-display font-bold leading-snug text-text line-clamp-2',
        'cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40',
        stretch && 'after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-primary-500/40',
      )}
    >
      {definition.name}
    </button>
  </div>
);

const TableRow = memo(({ definition, selectionMode, selected, onToggle, onOpen }: { definition: ChecklistDefinition; selectionMode: boolean; selected: boolean; onToggle: (id: string) => void; onOpen: (id: string) => void }) => {
  const { remove, isDeleting } = useDefinitionDelete(definition);
  const firstDepartment = definition.departmentNames[0];
  const moreDepartments = definition.departmentNames.length - 1;
  return (
    <tr className={cn(TR_CLASS, 'cursor-default transition-colors duration-150 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 even:bg-slate-50/40 dark:even:bg-slate-800/20', selected && 'bg-primary-500/5 hover:bg-primary-500/8', isDeleting && 'pointer-events-none opacity-50')}>
      <td className={cn(TD_CLASS, TD_STICKY_CLASS, FIRST_COL_WIDTH_CLASS)}>
        <NameCell definition={definition} selectionMode={selectionMode} selected={selected} onToggle={() => onToggle(definition.id)} onOpen={() => onOpen(definition.id)} />
      </td>
      <td className={cn(TD_CLASS, 'whitespace-nowrap')}>{longScheduleLabel(definition)}</td>
      <td className={cn(TD_CLASS, NUM_CLASS)}>{definition.storeIds.length}</td>
      <td className={cn(TD_CLASS, NUM_CLASS)}>{definition.items.length}</td>
      <td className={TD_CLASS}>
        {firstDepartment ? (
          <span className="flex items-center gap-1.5">
            <DepartmentChip name={firstDepartment} />
            {moreDepartments > 0 && <span className="t-meta tabular-nums text-text-muted">+{moreDepartments}</span>}
          </span>
        ) : (
          <span className="text-text-muted">{definition.assigneeIds.length === 0 ? 'Nobody assigned' : 'None'}</span>
        )}
      </td>
      <td className={TD_CLASS}><StatusDot definition={definition} /></td>
      <td className={cn(TD_CLASS, NUM_CLASS)}><RateText value={rateOf(definition)} /></td>
      <td className={TD_CLASS}>{selectionMode ? null : <DefinitionActions definition={definition} onDelete={() => { void remove(); }} deleting={isDeleting} compact />}</td>
    </tr>
  );
});
TableRow.displayName = 'DefinitionTableRow';

export const ChecklistDefinitionTable = memo(({ definitions, selectionMode, selection, onToggleSelected, onOpen }: DefinitionViewProps) => (
  <div className={TABLE_FRAME_CLASS}>
    <table className="w-full min-w-[52rem] border-collapse">
      <caption className="sr-only">Recurring checklists</caption>
      <thead>
        <tr>
          <th scope="col" className={cn(TH_CLASS, TH_CORNER_CLASS)}>Checklist</th>
          <th scope="col" className={TH_CLASS}>Repeats</th>
          <th scope="col" className={cn(TH_CLASS, 'text-right')}>Stores</th>
          <th scope="col" className={cn(TH_CLASS, 'text-right')}>Questions</th>
          <th scope="col" className={TH_CLASS}>Department</th>
          <th scope="col" className={TH_CLASS}>Status</th>
          <th scope="col" className={cn(TH_CLASS, 'text-right')}>Completion</th>
          <th scope="col" className={TH_CLASS}><span className="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {definitions.map((d) => (
          <TableRow key={d.id} definition={d} selectionMode={selectionMode} selected={selection.has(d.id)} onToggle={onToggleSelected} onOpen={onOpen} />
        ))}
      </tbody>
    </table>
  </div>
));
ChecklistDefinitionTable.displayName = 'ChecklistDefinitionTable';

const STATE_PILL: Record<ReturnType<typeof definitionState>, string> = {
  live: 'bg-success/12 text-success-strong dark:text-success',
  paused: 'bg-surface-hover text-text-secondary',
  draft: 'bg-warning/10 text-warning',
};

const Figure = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex min-w-0 flex-col items-center gap-0.5 px-2">
    <dd className="t-card font-display font-bold tabular-nums text-text">{children}</dd>
    <dt className="t-meta font-display text-text-muted">{label}</dt>
  </div>
);

const ListRow = memo(({ definition, selectionMode, selected, onToggle, onOpen }: { definition: ChecklistDefinition; selectionMode: boolean; selected: boolean; onToggle: (id: string) => void; onOpen: (id: string) => void }) => {
  const { remove, isDeleting } = useDefinitionDelete(definition);
  const state = definitionState(definition);
  const schedule = longScheduleLabel(definition);
  return (
    <li className={cn(
      'relative flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3 sm:p-4',
      'transition-[border-color,background-color,transform] duration-200 ease-out hover:border-border-hover active:scale-[0.99]',
      selected && 'border-primary-500 bg-primary-500/5',
      isDeleting && 'pointer-events-none opacity-50',
    )}>
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <NameCell
            definition={definition}
            selectionMode={selectionMode}
            selected={selected}
            onToggle={() => onToggle(definition.id)}
            onOpen={() => onOpen(definition.id)}
            stretch
          />
          {/* Wraps instead of cutting off, so "Monday to Saturday" is always readable. */}
          <p className="line-clamp-2 break-words t-meta font-display text-text-muted" title={schedule}>{schedule}</p>
        </div>
        {selectionMode ? null : <DefinitionActions definition={definition} onDelete={() => { void remove(); }} deleting={isDeleting} compact />}
      </div>

      <dl className="grid grid-cols-3 divide-x divide-border/60 rounded-xl bg-surface-hover/50 py-2">
        <Figure label={definition.storeIds.length === 1 ? 'Store' : 'Stores'}>{definition.storeIds.length}</Figure>
        <Figure label={definition.items.length === 1 ? 'Question' : 'Questions'}>{definition.items.length}</Figure>
        <Figure label="Completion"><RateText value={rateOf(definition)} /></Figure>
      </dl>

      <div className="flex items-center justify-between gap-2">
        <span className={cn('inline-flex h-6 items-center rounded-full px-2.5 t-meta font-display font-bold leading-none', STATE_PILL[state])}>
          {STATE_LABEL[state]}
        </span>
        {!selectionMode && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpen(definition.id)}
            className="group/edit relative z-10 rounded-full px-4 font-display font-semibold hover:border-primary-400 hover:bg-primary-500/5 hover:text-text"
          >
            Edit
            <ArrowRight size={13} aria-hidden className="transition-transform duration-200 ease-out group-hover/edit:translate-x-0.5" />
          </Button>
        )}
      </div>
    </li>
  );
});
ListRow.displayName = 'DefinitionListRow';

export const ChecklistDefinitionRows = memo(({ definitions, selectionMode, selection, onToggleSelected, onOpen }: DefinitionViewProps) => (
  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {definitions.map((d) => (
      <ListRow key={d.id} definition={d} selectionMode={selectionMode} selected={selection.has(d.id)} onToggle={onToggleSelected} onOpen={onOpen} />
    ))}
  </ul>
));
ChecklistDefinitionRows.displayName = 'ChecklistDefinitionRows';
