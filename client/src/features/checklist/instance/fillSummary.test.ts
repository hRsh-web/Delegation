import { describe, expect, it } from 'vitest';
import type { WeeklyReport } from '../../../api/checklistInstances';
import { matchesShow, summarizeRows } from './fillSummary';

type Row = WeeklyReport['rows'][number];

const row = (o: Partial<Row>): Row => ({
  definitionId: 'd', scopeKey: '', name: 'Checklist', storeId: 's', storeName: 'Store', cells: [],
  due: 0, completed: 0, onTime: 0, late: 0, missed: 0, open: 0,
  rate: null, completion: null, compliance: null, onTimeOfFinishedPct: null, metDeadlinePct: null, rankable: true,
  answersGood: 0, answersChecked: 0,
  ...o,
});

describe('summarizeRows', () => {
  it('adds the rows up and works the percentages out of the totals', () => {
    const s = summarizeRows([
      row({ completed: 6, onTime: 5, missed: 2, open: 1, answersGood: 90, answersChecked: 100 }),
      row({ completed: 2, onTime: 2, missed: 0, open: 0, answersGood: 10, answersChecked: 10 }),
    ]);
    expect(s).toMatchObject({ due: 10, completed: 8, onTime: 7, late: 1, missed: 2, open: 1 });
    expect(s.completion).toBe(80);
    expect(s.metDeadlinePct).toBe(70);
    expect(s.onTimeOfFinishedPct).toBe(87.5);
    expect(s.compliance).toBe(90.9);
  });

  it('keeps open runs out of due and out of every percentage', () => {
    const s = summarizeRows([row({ completed: 0, missed: 0, open: 4 })]);
    expect(s.due).toBe(0);
    expect(s.open).toBe(4);
    expect(s.completion).toBeNull();
    expect(s.metDeadlinePct).toBeNull();
  });

  it('has no percentages for nothing', () => {
    const s = summarizeRows([]);
    expect(s).toMatchObject({ due: 0, completed: 0, completion: null, compliance: null, onTimeOfFinishedPct: null });
  });

  it('has no compliance when no answers were checked', () => {
    expect(summarizeRows([row({ completed: 3, answersChecked: 0 })]).compliance).toBeNull();
  });
});

describe('matchesShow', () => {
  it('shows everything for All', () => {
    expect(matchesShow(row({}), 'all')).toBe(true);
  });

  it('shows only misses for Has misses', () => {
    expect(matchesShow(row({ missed: 1 }), 'missed')).toBe(true);
    expect(matchesShow(row({ missed: 0 }), 'missed')).toBe(false);
  });

  it('keeps a row with no completion out of Behind', () => {
    expect(matchesShow(row({ completion: null }), 'behind')).toBe(false);
    expect(matchesShow(row({ completion: 10 }), 'behind')).toBe(true);
    expect(matchesShow(row({ completion: 100 }), 'behind')).toBe(false);
  });
});
