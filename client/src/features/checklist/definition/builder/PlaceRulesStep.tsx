import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { AlertTriangle, Ban, Building2, Camera, ChevronDown, ChevronUp, ClipboardList, Copy, ImageUp, MapPin, Plus, Store, Trash2 } from 'lucide-react';
import { Button, Switch, ToggleChip } from '../../../../components';
import { cn } from '@/lib/utils';
import { useAssignableUsersQuery, useDepartmentsQuery, useStoresQuery } from '../../../tickets/hook';
import { useChecklistDefinitionsQuery } from '../../hook';
import type { PlaceRule } from '../../../../api/checklistDefinitions';
import type { ItemDraft } from '../ChecklistDefinitionItemDraftRow';
import { questionTypeOf } from './questionTypes';
import { useEmbeddedBuilder } from './embeddedBuilder';
import {
  copyRuleToDrafts, countAssigneesByDepartment, countRules, describeReach, describeRule, moveRule, naAllowedOf, newRule,
  nextDepartmentSelection, ownSettingSummary, photoSourceOf, ruleReach, withNaAllowed, withPhotoSource,
  type DepartmentCounts, type NameLookup, type RuleFilter, type RuleReach,
} from './placeRuleModel';

interface PlaceRulesStepProps {
  itemDrafts: ItemDraft[];
  setItemDrafts: Dispatch<SetStateAction<ItemDraft[]>>;
  /** Who is on this checklist today, so each rule can show how many of them it reaches. */
  assigneeIds: string[];
  /** This checklist's own stores, so a rule whose stores don't overlap can say so. */
  checklistStoreIds: string[];
  /** Set when editing an existing checklist; lets a rule scoped to other checklists say so. */
  definitionId?: string;
}

const PHOTO_OPTIONS: { value: 'GALLERY' | 'LIVE'; label: string; icon: typeof Camera; help: string }[] = [
  { value: 'GALLERY', label: 'Gallery', icon: ImageUp, help: 'Upload a photo from the gallery.' },
  { value: 'LIVE', label: 'Live photo', icon: Camera, help: 'Take the photo now, with the camera.' },
];

/** Above this many options a filter gets a search box, so 20 checklists stay easy to scan. */
const SEARCH_AFTER = 8;

interface Option { id: string; name: string }

const FilterPicker = ({ label, icon: Icon, allLabel, options, selected, onChange, loading }: {
  label: string;
  icon: typeof ClipboardList;
  allLabel: string;
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
  loading: boolean;
}) => {
  const [query, setQuery] = useState('');
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.name.toLowerCase().includes(q)) : options;
  }, [options, query]);
  const toggle = (id: string) => onChange(selectedSet.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border/60 bg-surface-hover/20 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 t-meta font-display font-semibold text-text-secondary">
          <Icon size={13} className="shrink-0 text-text-muted" aria-hidden /> {label}
        </span>
        <span className="t-meta font-display text-text-muted tabular-nums">
          {selected.length === 0 ? allLabel : `${selected.length} chosen`}
        </span>
      </div>
      {options.length > SEARCH_AFTER && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${label.toLowerCase()}`}
          aria-label={`Search ${label.toLowerCase()}`}
          className="h-9 w-full rounded-lg border border-border bg-surface px-3 t-meta font-display text-text placeholder:text-text-light outline-none transition-colors duration-150 focus-visible:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-500/30"
        />
      )}
      <div role="group" aria-label={label} className="flex max-h-44 min-w-0 flex-wrap gap-1.5 overflow-y-auto overflow-x-hidden">
        <ToggleChip on={selected.length === 0} onClick={() => onChange([])}>{allLabel}</ToggleChip>
        {visible.map((o) => (
          <ToggleChip key={o.id} on={selectedSet.has(o.id)} onClick={() => toggle(o.id)}>{o.name}</ToggleChip>
        ))}
        {loading && options.length === 0 && <span className="t-meta text-text-muted">Loading…</span>}
        {!loading && options.length > 0 && visible.length === 0 && (
          <span className="t-meta text-text-muted">No matches</span>
        )}
      </div>
    </div>
  );
};

/**
 * Every department as an on/off switch. Empty in the data means "all departments", so when every
 * switch is on the rule is stored as empty again. At least one department must stay on.
 */
const DepartmentSwitches = ({ options, selected, loading, counts, countsLoading, onChange }: {
  options: Option[];
  selected: string[];
  loading: boolean;
  /** How many of today's assignees are in each department, so a switch's effect is visible before saving. */
  counts: DepartmentCounts;
  countsLoading: boolean;
  onChange: (next: string[]) => void;
}) => {
  const allIds = useMemo(() => options.map((o) => o.id), [options]);
  const known = useMemo(() => new Set(allIds), [allIds]);
  const on = useMemo(
    () => new Set(selected.length === 0 ? allIds : selected.filter((id) => known.has(id))),
    [selected, allIds, known],
  );

  const setOn = (id: string, next: boolean) => {
    const result = nextDepartmentSelection(allIds, selected, id, next);
    if (result) onChange(result);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border/60 bg-surface-hover/20 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 t-meta font-display font-semibold text-text-secondary">
          <Building2 size={13} className="shrink-0 text-text-muted" aria-hidden /> Departments
        </span>
        <span className="t-meta font-display text-text-muted tabular-nums">{on.size} of {allIds.length} get this</span>
      </div>
      {options.length === 0 ? (
        <span className="t-meta text-text-muted">{loading ? 'Loading…' : 'No departments yet, so every staff member gets this.'}</span>
      ) : (
        <ul className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
          {options.map((o) => {
            const checked = on.has(o.id);
            const lastOn = checked && on.size === 1;
            const count = counts.get(o.id) ?? 0;
            const empty = checked && !countsLoading && count === 0;
            return (
              <li key={o.id} className="min-w-0">
                <label className={cn(
                  'flex min-w-0 items-center justify-between gap-3 rounded-lg border px-3 py-2 transition-colors duration-150',
                  empty ? 'border-warning/40 bg-warning/8' : 'border-border/60 bg-surface hover:border-border-hover',
                  lastOn ? 'cursor-not-allowed' : 'cursor-pointer',
                )}>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="line-clamp-2 break-words t-meta font-display font-semibold text-text">{o.name}</span>
                    <span className={cn('flex items-center gap-1 t-meta', empty ? 'text-warning' : 'text-text-muted')}>
                      {empty && <AlertTriangle size={11} className="shrink-0" aria-hidden />}
                      {checked ? 'Gets this option' : 'Keeps the question’s own setting'}
                      {' · '}
                      {countsLoading ? 'Loading…' : `${count} assigned`}
                    </span>
                  </span>
                  <Switch
                    checked={checked}
                    disabled={lastOn}
                    onChange={(next) => setOn(o.id, next)}
                  />
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {on.size === 1 && (
        <span className="t-meta text-text-muted">Keep at least one department on. To cover every department, switch them all on.</span>
      )}
    </div>
  );
};

const RuleCard = ({
  rule, index, total, lookup, options, canCopy, copyOpen, onToggleCopy, onChange, onMove, onRemove, onCopy, otherQuestions,
  reach, reachLoading, departmentCounts,
}: {
  rule: PlaceRule;
  index: number;
  total: number;
  lookup: NameLookup;
  options: Record<RuleFilter, Option[]>;
  canCopy: boolean;
  copyOpen: boolean;
  onToggleCopy: () => void;
  onChange: (patch: Partial<PlaceRule>) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
  onCopy: (targetKeys: Set<string>) => void;
  otherQuestions: { key: string; label: string }[];
  /** How many of today's assignees this rule would reach, computed once for every rule (see PlaceRulesStep). */
  reach: RuleReach;
  reachLoading: boolean;
  departmentCounts: DepartmentCounts;
}) => {
  const [targets, setTargets] = useState<string[]>([]);
  const filters: { key: RuleFilter; label: string; icon: typeof ClipboardList; allLabel: string }[] = [
    { key: 'checklistIds', label: 'Checklists', icon: ClipboardList, allLabel: 'All checklists' },
    { key: 'storeIds', label: 'Stores', icon: Store, allLabel: 'All stores' },
  ];
  const photoSource = photoSourceOf(rule.sources);
  const naAllowed = naAllowedOf(rule.sources);
  const reachInfo = describeReach(reach, reachLoading);

  return (
    <article aria-label={`Rule ${index + 1}`} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-800 t-meta font-display font-bold text-white tabular-nums">
            {index + 1}
          </span>
          <span className="t-card font-display font-semibold text-text">
            {index === 0 ? 'Checked first' : `Checked after rule ${index}`}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="size-11 sm:size-8 px-0" aria-label={`Move rule ${index + 1} up`} disabled={index === 0} onClick={() => onMove(-1)}>
            <ChevronUp size={16} aria-hidden />
          </Button>
          <Button variant="ghost" size="sm" className="size-11 sm:size-8 px-0" aria-label={`Move rule ${index + 1} down`} disabled={index === total - 1} onClick={() => onMove(1)}>
            <ChevronDown size={16} aria-hidden />
          </Button>
          <Button variant="ghost" size="sm" className="h-11 sm:h-8 gap-1.5" aria-expanded={copyOpen} disabled={!canCopy} onClick={onToggleCopy}>
            <Copy size={14} aria-hidden /> Copy
          </Button>
          <Button variant="ghost" size="sm" className="size-11 sm:size-8 px-0 hover:text-danger hover:bg-danger/10" aria-label={`Remove rule ${index + 1}`} onClick={onRemove}>
            <Trash2 size={15} aria-hidden />
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 rounded-xl border border-border/60 bg-surface-hover/20 p-3.5">
        <span className="t-meta font-display font-semibold text-text-secondary">What staff must do</span>
        <div className="flex flex-wrap gap-2">
          {PHOTO_OPTIONS.map((o) => {
            const active = photoSource === o.value;
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ sources: withPhotoSource(rule.sources, o.value) })}
                className={cn(
                  'flex min-w-[9rem] flex-1 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary-500/40',
                  active ? 'border-primary-500 bg-primary-500/10' : 'border-border/70 bg-surface hover:border-border-hover hover:bg-surface-hover/60',
                )}
              >
                <o.icon size={16} className={cn('shrink-0', active ? 'text-primary-600 dark:text-primary-300' : 'text-text-muted')} aria-hidden />
                <span className="flex min-w-0 flex-col">
                  <span className={cn('t-meta font-display font-semibold', active ? 'text-text' : 'text-text-secondary')}>{o.label}</span>
                  <span className="line-clamp-1 t-meta text-text-muted">{o.help}</span>
                </span>
              </button>
            );
          })}
        </div>
        <label className={cn(
          'flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors duration-150',
          naAllowed ? 'border-primary-500/40 bg-primary-500/5' : 'border-border/70 bg-surface hover:border-border-hover',
        )}>
          <span className="flex min-w-0 items-center gap-2.5">
            <Ban size={16} className={cn('shrink-0', naAllowed ? 'text-primary-600 dark:text-primary-300' : 'text-text-muted')} aria-hidden />
            <span className="flex min-w-0 flex-col">
              <span className="t-meta font-display font-semibold text-text">Also allow Not applicable</span>
              <span className="t-meta text-text-muted">Staff can mark it N/A instead, with a reason.</span>
            </span>
          </span>
          <Switch checked={naAllowed} onChange={(next) => onChange({ sources: withNaAllowed(rule.sources, next) })} />
        </label>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
        {filters.map((f) => (
          <FilterPicker
            key={f.key}
            label={f.label}
            icon={f.icon}
            allLabel={f.allLabel}
            options={options[f.key]}
            selected={rule[f.key]}
            loading={lookup.loading}
            onChange={(next) => onChange({ [f.key]: next })}
          />
        ))}
      </div>

      <DepartmentSwitches
        options={options.departmentIds}
        selected={rule.departmentIds}
        loading={lookup.loading}
        counts={departmentCounts}
        countsLoading={reachLoading}
        onChange={(next) => onChange({ departmentIds: next })}
      />

      <div className={cn(
        'flex flex-col gap-1.5 rounded-lg px-3 py-2.5',
        reachInfo.tone === 'warning' ? 'border border-warning/30 bg-warning/8' : 'bg-surface-hover/60',
      )}>
        <p className="t-meta text-text-secondary">
          <span className="font-semibold text-text">Applies to:</span> {describeRule(rule, lookup)}
        </p>
        <p className={cn('flex items-center gap-1.5 t-meta font-display font-medium', reachInfo.tone === 'warning' ? 'text-warning' : 'text-text-muted')}>
          {reachInfo.tone === 'warning' && <AlertTriangle size={13} className="shrink-0" aria-hidden />}
          {reachInfo.text}
        </p>
      </div>

      {copyOpen && (
        <div className="flex flex-col gap-3 border-t border-border/60 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="t-meta font-display font-semibold text-text-secondary">Copy this rule to other questions</span>
            {otherQuestions.length > 1 && (
              <button
                type="button"
                onClick={() => setTargets((t) => (t.length === otherQuestions.length ? [] : otherQuestions.map((q) => q.key)))}
                className="cursor-pointer t-meta font-display font-semibold text-primary-600 outline-none transition-colors duration-150 hover:text-primary-700 focus-visible:underline dark:text-primary-400 dark:hover:text-primary-300"
              >
                {targets.length === otherQuestions.length ? 'Clear all' : `All ${otherQuestions.length} questions`}
              </button>
            )}
          </div>
          {otherQuestions.length === 0 ? (
            <span className="t-meta text-text-muted">There are no other questions yet.</span>
          ) : (
            <div role="group" aria-label="Questions to copy to" className="flex max-h-40 min-w-0 flex-wrap gap-1.5 overflow-y-auto">
              {otherQuestions.map((q) => {
                const on = targets.includes(q.key);
                return (
                  <ToggleChip key={q.key} on={on} onClick={() => setTargets((t) => (on ? t.filter((k) => k !== q.key) : [...t, q.key]))}>
                    {q.label}
                  </ToggleChip>
                );
              })}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => { setTargets([]); onToggleCopy(); }}>Cancel</Button>
            <Button
              size="sm"
              disabled={targets.length === 0}
              onClick={() => { onCopy(new Set(targets)); setTargets([]); onToggleCopy(); }}
            >
              Copy to {targets.length || ''} {targets.length === 1 ? 'question' : 'questions'}
            </Button>
          </div>
        </div>
      )}
    </article>
  );
};

export const PlaceRulesStep = ({ itemDrafts, setItemDrafts, assigneeIds, checklistStoreIds, definitionId }: PlaceRulesStepProps) => {
  const embedded = useEmbeddedBuilder();
  const storesQ = useStoresQuery();
  const departmentsQ = useDepartmentsQuery();
  const checklistsQ = useChecklistDefinitionsQuery({ isActive: true });
  const usersQ = useAssignableUsersQuery();

  // Built once per render and shared by every rule on every question, so showing the reach for
  // many rules costs O(assignees) total, not O(assignees) per rule (see ruleReach in placeRuleModel).
  const departmentCounts = useMemo(() => {
    const assigned = new Set(assigneeIds);
    return countAssigneesByDepartment((usersQ.data ?? []).filter((u) => assigned.has(u.id)));
  }, [usersQ.data, assigneeIds]);
  const checklistStoreIdSet = useMemo(() => new Set(checklistStoreIds), [checklistStoreIds]);
  const reachLoading = usersQ.isPending;

  const { lookup, options } = useMemo(() => {
    const checklistOptions = (checklistsQ.data?.pages.flatMap((p) => p.data) ?? []).map((c) => ({ id: c.id, name: c.name }));
    const storeOptions = (storesQ.data ?? []).map((s) => ({ id: s.id, name: s.name }));
    const departmentOptions = (departmentsQ.data ?? []).map((d) => ({ id: d.id, name: d.name }));
    const lookup: NameLookup = {
      checklists: new Map(checklistOptions.map((o) => [o.id, o.name])),
      stores: new Map(storeOptions.map((o) => [o.id, o.name])),
      departments: new Map(departmentOptions.map((o) => [o.id, o.name])),
      loading: storesQ.isPending || departmentsQ.isPending || checklistsQ.isPending,
    };
    return { lookup, options: { checklistIds: checklistOptions, storeIds: storeOptions, departmentIds: departmentOptions } };
  }, [checklistsQ.data, storesQ.data, departmentsQ.data, storesQ.isPending, departmentsQ.isPending, checklistsQ.isPending]);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [copyOpenIndex, setCopyOpenIndex] = useState<number | null>(null);
  const selected = itemDrafts.find((d) => d.key === selectedKey) ?? itemDrafts[0] ?? null;
  const totals = useMemo(() => countRules(itemDrafts), [itemDrafts]);
  const numbered = useMemo(() => itemDrafts.map((d, i) => ({ key: d.key, number: i + 1, label: d.label.trim() || `Untitled question ${i + 1}` })), [itemDrafts]);

  const patchRules = (key: string, update: (rules: PlaceRule[]) => PlaceRule[]) =>
    setItemDrafts((drafts) => drafts.map((d) => (d.key === key ? { ...d, placeRules: update(d.placeRules) } : d)));

  if (!selected) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-xl border border-border/60 bg-surface-hover/40 p-5">
        <span className="flex items-center gap-2 t-card font-display font-semibold text-text">
          <MapPin size={16} className="text-primary-700 dark:text-primary-300" aria-hidden /> Add questions first
        </span>
        <p className="t-meta text-text-muted">Place rules change how a question is answered, so they need questions to attach to.</p>
      </div>
    );
  }

  const rules = selected.placeRules;
  const ownSettings = ownSettingSummary(selected);
  const selectedNumber = itemDrafts.findIndex((d) => d.key === selected.key) + 1;
  const selectedType = questionTypeOf(selected);
  const SelectedIcon = selectedType.icon;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-hover/30 p-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="t-card font-display font-bold text-text">
            {totals.rules === 0 ? 'No place rules yet' : `${totals.rules} ${totals.rules === 1 ? 'rule' : 'rules'} on ${totals.questions} ${totals.questions === 1 ? 'question' : 'questions'}`}
          </span>
          <span className="t-meta text-text-muted">
            Rules are checked top to bottom and the first one that matches a place decides. Places no rule covers use the question&rsquo;s own setting, or a department switch if one is on.
          </span>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[17rem_minmax(0,1fr)]">
        <nav aria-label="Questions" className={cn('flex min-w-0 flex-col gap-1.5', !embedded && 'xl:sticky xl:top-4')}>
          <div className={cn('flex min-w-0 flex-col gap-1.5 overflow-x-hidden', !embedded && 'max-h-72 overflow-y-auto xl:max-h-[70dvh]')}>
            {numbered.map((q) => {
              const draft = itemDrafts[q.number - 1];
              const count = draft.placeRules.length;
              const active = q.key === selected.key;
              const Icon = questionTypeOf(draft).icon;
              return (
                <button
                  key={q.key}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => { setSelectedKey(q.key); setCopyOpenIndex(null); }}
                  className={cn(
                    'flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-lg border px-3 py-2 text-left outline-none transition-colors duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-primary-500/40',
                    active ? 'border-primary-500/50 bg-primary-500/10' : 'border-border/70 bg-surface hover:border-border-hover hover:bg-surface-hover/50',
                  )}
                >
                  <span className="t-meta font-display font-bold text-text-muted tabular-nums w-5 shrink-0">{q.number}</span>
                  <Icon size={14} className="shrink-0 text-text-muted" aria-hidden />
                  <span className="min-w-0 flex-1 line-clamp-2 t-meta font-display font-medium text-text">{q.label}</span>
                  {count > 0 && (
                    <span className="shrink-0 rounded-full bg-primary-800 px-2 py-0.5 t-meta font-display font-bold text-white tabular-nums">{count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <section aria-label={`Place rules for question ${selectedNumber}`} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border/60 bg-surface p-4 sm:p-5">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-hover text-text-secondary" aria-hidden>
                <SelectedIcon size={16} />
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="t-meta font-display text-text-muted">Question {selectedNumber}</span>
                <span className="line-clamp-2 t-card font-display font-bold text-text">
                  {selected.label.trim() || 'Untitled question'}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="t-meta font-display text-text-muted">Its own setting:</span>
              {ownSettings.map((s) => (
                <span key={s} className="inline-flex items-center rounded-full border border-border bg-surface-hover/50 px-2.5 py-1 t-meta font-display font-medium text-text-secondary">
                  {s}
                </span>
              ))}
            </div>
          </div>

          {rules.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-border/60 bg-surface-hover/30 p-4">
              <p className="t-meta text-text-muted">
                Every place uses this question&rsquo;s own setting. Add a rule to change it for some checklists, stores or departments.
              </p>
              <Button variant="outline" size="sm" onClick={() => patchRules(selected.key, (r) => [...r, newRule()])}>
                <Plus size={14} aria-hidden /> Add a rule
              </Button>
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-3">
              {rules.map((rule, index) => (
                <RuleCard
                  key={`${selected.key}-${index}`}
                  rule={rule}
                  index={index}
                  total={rules.length}
                  lookup={lookup}
                  options={options}
                  canCopy={itemDrafts.length > 1}
                  copyOpen={copyOpenIndex === index}
                  onToggleCopy={() => setCopyOpenIndex((cur) => (cur === index ? null : index))}
                  onChange={(patch) => patchRules(selected.key, (r) => r.map((x, i) => (i === index ? { ...x, ...patch } : x)))}
                  onMove={(step) => { patchRules(selected.key, (r) => moveRule(r, index, step)); }}
                  onRemove={() => { patchRules(selected.key, (r) => r.filter((_, i) => i !== index)); setCopyOpenIndex(null); }}
                  onCopy={(targetKeys) => setItemDrafts((drafts) => copyRuleToDrafts(drafts, rule, targetKeys))}
                  otherQuestions={numbered.filter((q) => q.key !== selected.key).map((q) => ({ key: q.key, label: `${q.number}. ${q.label}` }))}
                  reach={ruleReach(rule, departmentCounts, assigneeIds.length, { definitionId, checklistStoreIds: checklistStoreIdSet })}
                  reachLoading={reachLoading}
                  departmentCounts={departmentCounts}
                />
              ))}
              <div>
                <Button variant="outline" size="sm" onClick={() => patchRules(selected.key, (r) => [...r, newRule()])}>
                  <Plus size={14} aria-hidden /> Add another rule
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
