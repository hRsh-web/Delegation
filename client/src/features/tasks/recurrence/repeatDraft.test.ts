import { describe, expect, it } from 'vitest';
import { addMonthsKey, createRepeatDraft, dateKeyOf, draftToRule, ordinalOf, type RepeatDraft, type RepeatResult } from './repeatDraft';

const errorOf = (result: RepeatResult): string | undefined => ('error' in result ? result.error : undefined);

const base = (overrides: Partial<RepeatDraft> = {}): RepeatDraft => ({
  ...createRepeatDraft('2026-12-01'),
  ...overrides,
});

describe('createRepeatDraft', () => {
  it('repeats weekly on the start weekday for three months by default', () => {
    const draft = createRepeatDraft('2026-12-02'); // a Wednesday
    expect(draft.pattern).toBe('WEEKLY');
    expect(draft.weekdays).toEqual([3]);
    expect(draft.monthDays).toEqual([2]);
    expect(draft.endDate).toBe('2027-03-02');
    expect(draft.allWeeks && draft.allMonths).toBe(true);
  });

  it('maps Sunday to ISO 7', () => {
    expect(createRepeatDraft('2026-12-06').weekdays).toEqual([7]);
  });
});

describe('ordinalOf', () => {
  it('counts the nth weekday and flags the last one', () => {
    expect(ordinalOf(new Date(2026, 11, 8))).toBe(2); // 8 Dec 2026
    expect(ordinalOf(new Date(2026, 11, 29))).toBe(-1); // last Tuesday of Dec 2026 is the 29th
  });
});

describe('addMonthsKey', () => {
  it('clamps to the end of a shorter month', () => {
    expect(addMonthsKey('2026-01-31', 1)).toBe('2026-02-28');
  });
});

describe('draftToRule', () => {
  it('builds a weekly rule with sorted weekdays and no scope filter when all weeks and months are chosen', () => {
    const result = draftToRule(base({ weekdays: [5, 1] }));
    expect(result).toEqual({
      rule: { pattern: 'WEEKLY', startDate: '2026-12-01', endDate: '2027-03-01', weekdays: [1, 5] },
    });
  });

  it('keeps picked weeks and months sorted, and omits them when "all" is on', () => {
    const result = draftToRule(base({ allWeeks: false, weeks: [12, 3], allMonths: false, months: [6, 1] }));
    expect('rule' in result && result.rule.pattern === 'WEEKLY' && result.rule.weeks).toEqual([3, 12]);
    expect('rule' in result && result.rule.pattern === 'WEEKLY' && result.rule.months).toEqual([1, 6]);
  });

  it('asks for a week or month when the specific choice is empty', () => {
    expect(draftToRule(base({ allWeeks: false, weeks: [] }))).toEqual({ error: 'Pick at least one week, or choose all weeks.' });
    expect(draftToRule(base({ allMonths: false, months: [] }))).toEqual({ error: 'Pick at least one month, or choose all months.' });
  });

  it('requires a weekday, a monthly day or the last day', () => {
    expect(draftToRule(base({ weekdays: [] }))).toEqual({ error: 'Pick at least one day of the week.' });
    expect(draftToRule(base({ pattern: 'MONTHLY_DAYS', monthDays: [], lastDay: false }))).toEqual({
      error: 'Pick a day of the month, or the last day.',
    });
    expect(errorOf(draftToRule(base({ pattern: 'MONTHLY_DAYS', monthDays: [], lastDay: true })))).toBeUndefined();
  });

  it('rejects a last day before the first, and a span over a year', () => {
    expect(draftToRule(base({ endDate: '2026-11-30' }))).toEqual({ error: 'The last day is before the first day.' });
    expect(errorOf(draftToRule(base({ endDate: '2027-12-05' })))).toMatch(/at most a year/);
  });

  it('builds a nth-weekday rule', () => {
    const result = draftToRule(base({ pattern: 'MONTHLY_WEEKDAY', ordinal: 2, weekday: 2 }));
    expect(result).toEqual({
      rule: { pattern: 'MONTHLY_WEEKDAY', startDate: '2026-12-01', endDate: '2027-03-01', ordinal: 2, weekday: 2 },
    });
  });

  it('needs at least one date for specific dates, and sorts them', () => {
    expect(draftToRule(base({ pattern: 'SPECIFIC_DATES', dates: [] }))).toEqual({ error: 'Add at least one date.' });
    expect(draftToRule(base({ pattern: 'SPECIFIC_DATES', dates: ['2026-12-20', '2026-12-05'] }))).toEqual({
      rule: { pattern: 'SPECIFIC_DATES', dates: ['2026-12-05', '2026-12-20'] },
    });
  });
});

describe('dateKeyOf', () => {
  it('formats the local calendar day', () => {
    expect(dateKeyOf(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});
