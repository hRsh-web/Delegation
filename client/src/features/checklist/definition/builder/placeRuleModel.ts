import type { PlaceRule, PlaceRuleSource } from '../../../../api/checklistDefinitions';
import type { ItemDraft } from '../ChecklistDefinitionItemDraftRow';

export type RuleFilter = 'checklistIds' | 'storeIds' | 'departmentIds';

export const newRule = (): PlaceRule => ({ source: 'LIVE', checklistIds: [], storeIds: [], departmentIds: [] });

/** Stable key for comparing two rules: filter order does not matter. O(F log F) per rule. */
export const ruleKey = (rule: PlaceRule): string =>
  JSON.stringify([
    rule.source,
    [...rule.checklistIds].sort(),
    [...rule.storeIds].sort(),
    [...rule.departmentIds].sort(),
  ]);

/** Moves the rule at `index` one step up (-1) or down (+1). Returns the same array when it cannot move. O(n). */
export const moveRule = (rules: readonly PlaceRule[], index: number, step: -1 | 1): PlaceRule[] => {
  const target = index + step;
  if (index < 0 || index >= rules.length || target < 0 || target >= rules.length) return [...rules];
  const next = [...rules];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/**
 * Appends a copy of `rule` to every draft in `targetKeys` that does not already hold an
 * identical rule. Builds a Set of target keys first, so the pass is O(drafts + targets).
 */
export const copyRuleToDrafts = (drafts: readonly ItemDraft[], rule: PlaceRule, targetKeys: ReadonlySet<string>): ItemDraft[] => {
  const copyKey = ruleKey(rule);
  return drafts.map((draft) => {
    if (!targetKeys.has(draft.key)) return draft;
    if (draft.placeRules.some((existing) => ruleKey(existing) === copyKey)) return draft;
    return { ...draft, placeRules: [...draft.placeRules, { ...rule, checklistIds: [...rule.checklistIds], storeIds: [...rule.storeIds], departmentIds: [...rule.departmentIds] }] };
  });
};

export interface NameLookup {
  checklists: ReadonlyMap<string, string>;
  stores: ReadonlyMap<string, string>;
  departments: ReadonlyMap<string, string>;
  loading: boolean;
}

const SOURCE_TEXT: Record<PlaceRuleSource, string> = {
  GALLERY: 'Gallery upload',
  LIVE: 'Live photo',
  NA: 'Not applicable',
};

export const sourceLabel = (source: PlaceRuleSource): string => SOURCE_TEXT[source];

/** "All stores", or the names of the chosen ids. Ids missing from the lookup show as removed. */
export const describeFilter = (ids: readonly string[], names: ReadonlyMap<string, string>, allLabel: string, loading: boolean): string => {
  if (ids.length === 0) return allLabel;
  const shown = ids.slice(0, 2).map((id) => names.get(id) ?? (loading ? 'Loading…' : 'Removed item'));
  const rest = ids.length - shown.length;
  return rest > 0 ? `${shown.join(', ')} +${rest} more` : shown.join(', ');
};

/** One plain sentence for a rule: what it allows and where it applies. */
export const describeRule = (rule: PlaceRule, lookup: NameLookup): string => {
  const where = [
    describeFilter(rule.checklistIds, lookup.checklists, 'every checklist', lookup.loading),
    describeFilter(rule.storeIds, lookup.stores, 'every store', lookup.loading),
    describeFilter(rule.departmentIds, lookup.departments, 'every department', lookup.loading),
  ];
  return `${where[0]} · ${where[1]} · ${where[2]}`;
};

/** How the question itself behaves when no rule matches. */
export const ownSettingSummary = (draft: Pick<ItemDraft, 'requiresLivePhoto' | 'allowNotApplicable'>): string[] => [
  draft.requiresLivePhoto ? 'Live photo required' : 'Gallery or live photo',
  draft.allowNotApplicable ? 'N/A allowed' : 'No N/A button',
];

export const countRules = (drafts: readonly ItemDraft[]): { questions: number; rules: number } =>
  drafts.reduce(
    (acc, d) => (d.placeRules.length > 0 ? { questions: acc.questions + 1, rules: acc.rules + d.placeRules.length } : acc),
    { questions: 0, rules: 0 },
  );

/**
 * The stored department list after one department's switch changes. An empty list means every
 * department, so "all on" is stored as empty. Returns null when the change would leave none on,
 * because a rule with no department would match nothing. O(D) for D departments.
 */
export const nextDepartmentSelection = (allIds: readonly string[], selected: readonly string[], id: string, on: boolean): string[] | null => {
  const known = new Set(allIds);
  const current = new Set(selected.length === 0 ? allIds : selected.filter((x) => known.has(x)));
  if (on) current.add(id); else current.delete(id);
  if (current.size === 0) return null;
  return current.size === allIds.length ? [] : allIds.filter((x) => current.has(x));
};
