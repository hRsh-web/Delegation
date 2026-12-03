import { describe, expect, it } from 'vitest';
import { copyRuleToDrafts, countRules, describeFilter, describeRule, moveRule, nextDepartmentSelection, ownSettingSummary, ruleKey } from './placeRuleModel';
import type { PlaceRule } from '../../../../api/checklistDefinitions';
import type { ItemDraft } from '../ChecklistDefinitionItemDraftRow';

// Only the fields the model reads; avoids importing the component module (and its token store).
const emptyItemDraft = (patch: Partial<ItemDraft> = {}): ItemDraft =>
  ({ key: 'k', requiresLivePhoto: false, allowNotApplicable: false, placeRules: [], ...patch }) as ItemDraft;

const rule = (patch: Partial<PlaceRule> = {}): PlaceRule => ({ source: 'NA', checklistIds: [], storeIds: [], departmentIds: [], ...patch });
const names = (entries: [string, string][]) => new Map(entries);
const lookup = { checklists: names([['c1', 'Daily Checklist']]), stores: names([['s1', 'Jatin'], ['s2', 'Ludhiana'], ['s3', 'Patiala']]), departments: new Map<string, string>(), loading: false };

describe('ruleKey', () => {
  it('ignores the order of filter ids', () => {
    expect(ruleKey(rule({ storeIds: ['s1', 's2'] }))).toBe(ruleKey(rule({ storeIds: ['s2', 's1'] })));
  });
  it('differs when the source differs', () => {
    expect(ruleKey(rule({ source: 'LIVE' }))).not.toBe(ruleKey(rule({ source: 'NA' })));
  });
});

describe('moveRule', () => {
  const rules = [rule({ storeIds: ['s1'] }), rule({ storeIds: ['s2'] }), rule({ storeIds: ['s3'] })];
  it('swaps a rule with its neighbour and keeps the others in place', () => {
    const moved = moveRule(rules, 1, -1);
    expect(moved.map((r) => r.storeIds[0])).toEqual(['s2', 's1', 's3']);
  });
  it('returns a copy unchanged at the edges', () => {
    expect(moveRule(rules, 0, -1).map((r) => r.storeIds[0])).toEqual(['s1', 's2', 's3']);
    expect(moveRule(rules, 2, 1).map((r) => r.storeIds[0])).toEqual(['s1', 's2', 's3']);
  });
  it('does not mutate its input', () => {
    moveRule(rules, 0, 1);
    expect(rules[0].storeIds).toEqual(['s1']);
  });
});

describe('copyRuleToDrafts', () => {
  it('appends the rule only to the chosen drafts and skips duplicates', () => {
    const a = emptyItemDraft({ key: 'a' });
    const b = emptyItemDraft({ key: 'b', placeRules: [rule({ storeIds: ['s1'] })] });
    const c = emptyItemDraft({ key: 'c' });
    const out = copyRuleToDrafts([a, b, c], rule({ storeIds: ['s1'] }), new Set(['a', 'b']));
    expect(out[0].placeRules).toHaveLength(1);
    expect(out[1].placeRules).toHaveLength(1);
    expect(out[2]).toBe(c);
  });
  it('gives each copy its own arrays', () => {
    const source = rule({ storeIds: ['s1'] });
    const [copied] = copyRuleToDrafts([emptyItemDraft({ key: 'a' })], source, new Set(['a']));
    copied.placeRules[0].storeIds.push('s2');
    expect(source.storeIds).toEqual(['s1']);
  });
});

describe('describeFilter and describeRule', () => {
  it('shows All when the filter is empty', () => {
    expect(describeFilter([], new Map(), 'every store', false)).toBe('every store');
  });
  it('names up to two items and counts the rest', () => {
    expect(describeFilter(['s1', 's2', 's3'], lookup.stores, 'every store', false)).toBe('Jatin, Ludhiana +1 more');
  });
  it('marks unknown ids as removed, or loading while the lists load', () => {
    expect(describeFilter(['gone'], new Map(), 'every store', false)).toBe('Removed item');
    expect(describeFilter(['gone'], new Map(), 'every store', true)).toBe('Loading…');
  });
  it('builds the sentence from checklist, store and department parts', () => {
    expect(describeRule(rule({ checklistIds: ['c1'], storeIds: ['s1'] }), lookup))
      .toBe('Daily Checklist · Jatin · every department');
  });
});

describe('summaries', () => {
  it('describes the question on its own', () => {
    expect(ownSettingSummary({ requiresLivePhoto: true, allowNotApplicable: false })).toEqual(['Live photo required', 'No N/A button']);
  });
  it('counts questions with rules and total rules', () => {
    const drafts = [
      emptyItemDraft({ placeRules: [rule(), rule()] }),
      emptyItemDraft(),
      emptyItemDraft({ placeRules: [rule()] }),
    ];
    expect(countRules(drafts)).toEqual({ questions: 2, rules: 3 });
  });
});

describe('nextDepartmentSelection', () => {
  const all = ['d1', 'd2', 'd3'];
  it('switching one off from "all" stores the remaining departments', () => {
    expect(nextDepartmentSelection(all, [], 'd2', false)).toEqual(['d1', 'd3']);
  });
  it('switching the last missing one on stores empty, meaning every department', () => {
    expect(nextDepartmentSelection(all, ['d1', 'd2'], 'd3', true)).toEqual([]);
  });
  it('keeps the stored order of the departments', () => {
    expect(nextDepartmentSelection(all, ['d3'], 'd1', true)).toEqual(['d1', 'd3']);
  });
  it('refuses to turn off the last department that is on', () => {
    expect(nextDepartmentSelection(all, ['d2'], 'd2', false)).toBeNull();
  });
  it('drops ids of departments that no longer exist', () => {
    expect(nextDepartmentSelection(all, ['gone', 'd1'], 'd2', true)).toEqual(['d1', 'd2']);
  });
});
