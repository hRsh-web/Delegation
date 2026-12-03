import { memo } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DepartmentChip } from '../../../components';
import { TABLE_FRAME_CLASS, TH_CLASS, TH_CORNER_CLASS, TD_CLASS, TR_CLASS, TD_STICKY_CLASS, NUM_CLASS, FIRST_COL_WIDTH_CLASS } from '../../../components/dataTable';
import type { ChecklistDefinition } from '../../../api/checklistDefinitions';
import { smallRateToneClass } from '../checklistDisplay';
import { CHECKLIST_ICON_MAP } from './checklistIconMap';
import { ChecklistIconTile } from './ChecklistIconTile';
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
  /** Lists stretch the name over the whole row, so any part of the row opens the checklist. */
  stretch?: boolean;
}) => {
  const Icon = CHECKLIST_ICON_MAP[definition.icon];
  const title = 'min-w-0 break-words text-sm font-display font-bold leading-snug text-text line-clamp-2';
  return (
    <div className="flex min-w-0 items-center gap-3">
      {selectionMode ? <SelectBox selected={selected} label={`Select ${definition.name}`} /> : <ChecklistIconTile icon={Icon} name={definition.name} size="dot" />}
      <button
        type="button"
        onClick={selectionMode ? onToggle : onOpen}
        aria-pressed={selectionMode ? selected : undefined}
        title={definition.name}
        className={cn(
          title,
          'cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40',
          stretch && 'after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-primary-500/40',
        )}
      >
        {definition.name}
      </button>
    </div>
  );
};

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

const ListRow = memo(({ definition, selectionMode, selected, onToggle, onOpen }: { definition: ChecklistDefinition; selectionMode: boolean; selected: boolean; onToggle: (id: string) => void; onOpen: (id: string) => void }) => {
  const { remove, isDeleting } = useDefinitionDelete(definition);
  const stores = definition.storeIds.length;
  const questions = definition.items.length;
  const meta = [longScheduleLabel(definition), `${stores} ${stores === 1 ? 'Store' : 'Stores'}`, `${questions} Qs`].join(' · ');
  return (
    <li className={cn(
      // items-start, not items-center: a shorter meta line (e.g. "Monthly · 1 Store · 9 Qs")
      // would otherwise centre its row lower than a 2-line neighbour's, so titles in the same
      // grid row land at different heights. Top-aligning keeps every title flush across a row.
      'relative flex items-start gap-3 rounded-xl border border-border bg-surface p-3 sm:px-4',
      'transition-colors duration-150 hover:border-border-hover hover:bg-surface-hover/60',
      selected && 'border-primary-500 bg-primary-500/5 hover:bg-primary-500/8',
      isDeleting && 'pointer-events-none opacity-50',
    )}>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <NameCell
          definition={definition}
          selectionMode={selectionMode}
          selected={selected}
          onToggle={() => onToggle(definition.id)}
          onOpen={() => onOpen(definition.id)}
          stretch
        />
        {/* Wraps instead of cutting off, so "1 Store" never reads as "1 Sto...". */}
        <p className="line-clamp-2 break-words pl-9 t-meta font-display text-text-muted" title={meta}>{meta}</p>
      </div>
      <span className="hidden shrink-0 items-center gap-3 sm:flex">
        <StatusDot definition={definition} />
        <span className="t-meta font-display"><RateText value={rateOf(definition)} /></span>
      </span>
      {selectionMode ? null : <DefinitionActions definition={definition} onDelete={() => { void remove(); }} deleting={isDeleting} compact />}
    </li>
  );
});
ListRow.displayName = 'DefinitionListRow';

export const ChecklistDefinitionRows = memo(({ definitions, selectionMode, selection, onToggleSelected, onOpen }: DefinitionViewProps) => (
  <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
    {definitions.map((d) => (
      <ListRow key={d.id} definition={d} selectionMode={selectionMode} selected={selection.has(d.id)} onToggle={onToggleSelected} onOpen={onOpen} />
    ))}
  </ul>
));
ChecklistDefinitionRows.displayName = 'ChecklistDefinitionRows';
