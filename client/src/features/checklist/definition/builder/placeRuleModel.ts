import type { PlaceRule, PlaceRuleSource } from '../../../../api/checklistDefinitions';
import type { ItemDraft } from '../ChecklistDefinitionItemDraftRow';

export type RuleFilter = 'checklistIds' | 'storeIds' | 'departmentIds';

export const newRule = (): PlaceRule => ({ sources: ['LIVE'], checklistIds: [], storeIds: [], departmentIds: [] });

/**
 * Tolerates rules saved before multi-select shipped: those rows have a single `source` string
 * instead of a `sources` array. Called once, when a question's rules are read out of the API
 * response (`toItemDraft`), so every other helper here can assume `sources` is always set.
 */
export const normalizeRule = (rule: PlaceRule): PlaceRule => {
  if (rule.sources) return rule;
  const legacySource = (rule as PlaceRule & { source?: PlaceRuleSource }).source;
  return { ...rule, sources: legacySource ? [legacySource] : ['LIVE'] };
};

/** Stable key for comparing two rules: filter and source order do not matter. O(F log F) per rule. */
export const ruleKey = (rule: PlaceRule): string =>
  JSON.stringify([
    [...rule.sources].sort(),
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

/** One sentence naming every answer option a rule allows, e.g. "Gallery upload + Not applicable". */
export const sourcesLabel = (sources: readonly PlaceRuleSource[]): string => sources.map(sourceLabel).join(' + ');

/** A rule always picks exactly one photo method; N/A is the separate, optional addition to it. */
export const photoSourceOf = (sources: readonly PlaceRuleSource[]): PlaceRuleSource => (sources.includes('LIVE') ? 'LIVE' : 'GALLERY');
export const naAllowedOf = (sources: readonly PlaceRuleSource[]): boolean => sources.includes('NA');

/** Swaps the rule's photo method, keeping its N/A setting. */
export const withPhotoSource = (sources: readonly PlaceRuleSource[], next: 'GALLERY' | 'LIVE'): PlaceRuleSource[] =>
  naAllowedOf(sources) ? [next, 'NA'] : [next];

/** Turns N/A on or off, keeping the rule's photo method. */
export const withNaAllowed = (sources: readonly PlaceRuleSource[], on: boolean): PlaceRuleSource[] =>
  on ? [photoSourceOf(sources), 'NA'] : [photoSourceOf(sources)];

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

/** Headcount of today's assignees per department. One pass, shared by every rule on the question. */
export type DepartmentCounts = ReadonlyMap<string, number>;

export const countAssigneesByDepartment = (assignees: readonly { departmentId: string | null }[]): DepartmentCounts => {
  const counts = new Map<string, number>();
  for (const a of assignees) {
    if (!a.departmentId) continue;
    counts.set(a.departmentId, (counts.get(a.departmentId) ?? 0) + 1);
  }
  return counts;
};

export interface RuleReach {
  /** People currently assigned to this checklist that this rule would reach, right now. */
  matches: number;
  /** Everyone currently assigned to this checklist. */
  total: number;
  /** Set when the rule's own checklist or store filter rules out this checklist before departments matter. */
  skipped: 'checklist' | 'store' | null;
}

/**
 * How many of today's assignees a rule would reach, from a department headcount built once for every
 * rule on the question (`countAssigneesByDepartment`, O(a) for a assignees). Checking one rule is then
 * O(1) when it covers every department, else O(k) for its k chosen departments: it never re-scans the
 * assignee list, so pricing stays flat as more rules are added. c and s below are the rule's own
 * checklist/store filter sizes, independent of assignee count.
 */
export const ruleReach = (
  rule: Pick<PlaceRule, 'checklistIds' | 'storeIds' | 'departmentIds'>,
  departmentCounts: DepartmentCounts,
  total: number,
  ctx: { definitionId?: string; checklistStoreIds: ReadonlySet<string> },
): RuleReach => {
  if (ctx.definitionId && rule.checklistIds.length > 0 && !rule.checklistIds.includes(ctx.definitionId)) {
    return { matches: 0, total, skipped: 'checklist' };
  }
  if (rule.storeIds.length > 0 && ctx.checklistStoreIds.size > 0 && !rule.storeIds.some((id) => ctx.checklistStoreIds.has(id))) {
    return { matches: 0, total, skipped: 'store' };
  }
  if (rule.departmentIds.length === 0) return { matches: total, total, skipped: null };
  let matches = 0;
  for (const id of rule.departmentIds) matches += departmentCounts.get(id) ?? 0;
  return { matches, total, skipped: null };
};

/** One line for the rule card: how many of today's assignees it reaches, or why it structurally can't. */
export const describeReach = (reach: RuleReach, loading: boolean): { text: string; tone: 'muted' | 'warning' } => {
  if (loading) return { text: 'Checking who this reaches…', tone: 'muted' };
  if (reach.skipped === 'checklist') return { text: 'Its checklists don’t include this one, so it never applies here.', tone: 'warning' };
  if (reach.skipped === 'store') return { text: 'Its stores don’t overlap this checklist’s, so it never applies here.', tone: 'warning' };
  if (reach.total === 0) return { text: 'Add people in the Assign step to see who this reaches.', tone: 'muted' };
  const plural = reach.total === 1 ? 'person' : 'people';
  return { text: `Reaches ${reach.matches} of ${reach.total} ${plural} assigned to this checklist.`, tone: reach.matches === 0 ? 'warning' : 'muted' };
};
