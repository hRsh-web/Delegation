import { describe, expect, it } from 'vitest';
import {
  copyRuleToDrafts, countAssigneesByDepartment, countRules, describeFilter, describeReach, describeRule, moveRule,
  naAllowedOf, nextDepartmentSelection, normalizeRule, ownSettingSummary, photoSourceOf, ruleKey, ruleReach,
  sourcesLabel, withNaAllowed, withPhotoSource,
} from './placeRuleModel';
import type { PlaceRule } from '../../../../api/checklistDefinitions';
import type { ItemDraft } from '../ChecklistDefinitionItemDraftRow';

// Only the fields the model reads; avoids importing the component module (and its token store).
const emptyItemDraft = (patch: Partial<ItemDraft> = {}): ItemDraft =>
  ({ key: 'k', requiresLivePhoto: false, allowNotApplicable: false, placeRules: [], ...patch }) as ItemDraft;

const rule = (patch: Partial<PlaceRule> = {}): PlaceRule => ({ sources: ['NA'], checklistIds: [], storeIds: [], departmentIds: [], ...patch });
const names = (entries: [string, string][]) => new Map(entries);
const lookup = { checklists: names([['c1', 'Daily Checklist']]), stores: names([['s1', 'Jatin'], ['s2', 'Ludhiana'], ['s3', 'Patiala']]), departments: new Map<string, string>(), loading: false };

describe('ruleKey', () => {
  it('ignores the order of filter ids', () => {
    expect(ruleKey(rule({ storeIds: ['s1', 's2'] }))).toBe(ruleKey(rule({ storeIds: ['s2', 's1'] })));
  });
  it('differs when the sources differ', () => {
    expect(ruleKey(rule({ sources: ['LIVE'] }))).not.toBe(ruleKey(rule({ sources: ['NA'] })));
  });
  it('ignores the order of sources', () => {
    expect(ruleKey(rule({ sources: ['GALLERY', 'NA'] }))).toBe(ruleKey(rule({ sources: ['NA', 'GALLERY'] })));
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

describe('source helpers', () => {
  it('names every allowed option', () => {
    expect(sourcesLabel(['GALLERY', 'NA'])).toBe('Gallery upload + Not applicable');
  });
  it('reads the photo method, defaulting to Gallery', () => {
    expect(photoSourceOf(['LIVE', 'NA'])).toBe('LIVE');
    expect(photoSourceOf(['GALLERY'])).toBe('GALLERY');
    expect(photoSourceOf(['NA'])).toBe('GALLERY');
  });
  it('reads whether N/A is allowed', () => {
    expect(naAllowedOf(['GALLERY', 'NA'])).toBe(true);
    expect(naAllowedOf(['GALLERY'])).toBe(false);
  });
  it('swaps the photo method and keeps N/A', () => {
    expect(withPhotoSource(['GALLERY', 'NA'], 'LIVE')).toEqual(['LIVE', 'NA']);
    expect(withPhotoSource(['GALLERY'], 'LIVE')).toEqual(['LIVE']);
  });
  it('toggles N/A and keeps the photo method', () => {
    expect(withNaAllowed(['LIVE'], true)).toEqual(['LIVE', 'NA']);
    expect(withNaAllowed(['LIVE', 'NA'], false)).toEqual(['LIVE']);
  });
});

describe('normalizeRule', () => {
  it('leaves an already-normalized rule untouched', () => {
    const normalized = rule({ sources: ['GALLERY', 'NA'] });
    expect(normalizeRule(normalized)).toBe(normalized);
  });
  it('turns a legacy single-source row into a sources array', () => {
    const legacy = { checklistIds: [], storeIds: [], departmentIds: [], source: 'LIVE' } as unknown as PlaceRule;
    expect(normalizeRule(legacy).sources).toEqual(['LIVE']);
  });
  it('falls back to Live photo for a row with neither sources nor source', () => {
    const blank = { checklistIds: [], storeIds: [], departmentIds: [] } as unknown as PlaceRule;
    expect(normalizeRule(blank).sources).toEqual(['LIVE']);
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

describe('countAssigneesByDepartment', () => {
  it('counts each department once per assignee and skips those with none', () => {
    const counts = countAssigneesByDepartment([
      { departmentId: 'd1' }, { departmentId: 'd1' }, { departmentId: 'd2' }, { departmentId: null },
    ]);
    expect(counts.get('d1')).toBe(2);
    expect(counts.get('d2')).toBe(1);
    expect(counts.get('d3')).toBeUndefined();
  });
});

describe('ruleReach', () => {
  const counts = countAssigneesByDepartment([{ departmentId: 'd1' }, { departmentId: 'd1' }, { departmentId: 'd2' }, { departmentId: null }]);
  const noStoreFilter = { definitionId: 'this-def', checklistStoreIds: new Set(['s1', 's2']) };

  it('reaches everyone when every filter is empty', () => {
    expect(ruleReach(rule(), counts, 4, noStoreFilter)).toEqual({ matches: 4, total: 4, skipped: null });
  });

  it('sums only the chosen departments, without rescanning assignees', () => {
    expect(ruleReach(rule({ departmentIds: ['d1'] }), counts, 4, noStoreFilter)).toEqual({ matches: 2, total: 4, skipped: null });
    expect(ruleReach(rule({ departmentIds: ['d1', 'd2'] }), counts, 4, noStoreFilter)).toEqual({ matches: 3, total: 4, skipped: null });
  });

  it('counts zero for a department nobody assigned is in', () => {
    expect(ruleReach(rule({ departmentIds: ['d3'] }), counts, 4, noStoreFilter)).toEqual({ matches: 0, total: 4, skipped: null });
  });

  it('is skipped when the rule only covers other checklists', () => {
    expect(ruleReach(rule({ checklistIds: ['other-def'] }), counts, 4, noStoreFilter)).toEqual({ matches: 0, total: 4, skipped: 'checklist' });
  });

  it('is not skipped by checklist when there is no definitionId yet (a new checklist)', () => {
    expect(ruleReach(rule({ checklistIds: ['other-def'] }), counts, 4, { checklistStoreIds: new Set(['s1']) }).skipped).toBeNull();
  });

  it('is skipped when the rule only covers stores this checklist is not in', () => {
    expect(ruleReach(rule({ storeIds: ['s9'] }), counts, 4, noStoreFilter)).toEqual({ matches: 0, total: 4, skipped: 'store' });
  });

  it('is not skipped by store when the checklist has no stores picked yet', () => {
    expect(ruleReach(rule({ storeIds: ['s9'] }), counts, 4, { definitionId: 'this-def', checklistStoreIds: new Set() }).skipped).toBeNull();
  });
});

describe('describeReach', () => {
  it('reports progress while loading', () => {
    expect(describeReach({ matches: 0, total: 0, skipped: null }, true).tone).toBe('muted');
  });
  it('explains a structural skip as a warning', () => {
    expect(describeReach({ matches: 0, total: 5, skipped: 'checklist' }, false).tone).toBe('warning');
    expect(describeReach({ matches: 0, total: 5, skipped: 'store' }, false).tone).toBe('warning');
  });
  it('is muted, not a warning, when nobody is assigned yet', () => {
    expect(describeReach({ matches: 0, total: 0, skipped: null }, false)).toEqual({
      text: 'Add people in the Assign step to see who this reaches.', tone: 'muted',
    });
  });
  it('warns when people are assigned but none are reached', () => {
    expect(describeReach({ matches: 0, total: 3, skipped: null }, false).tone).toBe('warning');
  });
  it('is muted and names the count when some are reached', () => {
    expect(describeReach({ matches: 2, total: 3, skipped: null }, false)).toEqual({
      text: 'Reaches 2 of 3 people assigned to this checklist.', tone: 'muted',
    });
  });
});
