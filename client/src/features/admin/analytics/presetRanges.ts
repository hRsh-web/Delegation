import type { DateRangeValue } from '../../../components';
import { toDateParam } from './analyticsDisplay';

export type PresetKey = 'week' | 'month' | 'lastMonth' | 'last30' | 'quarter' | 'year';

export type PeriodTab = PresetKey | 'all' | 'custom';
export const PERIOD_TABS: readonly PeriodTab[] = ['week', 'month', 'lastMonth', 'last30', 'quarter', 'year', 'all'];
export const PERIOD_TAB_LABEL: Record<PeriodTab, string> = {
  week: 'This week', month: 'This month', lastMonth: 'Last month', last30: 'Last 30 days', quarter: 'This quarter', year: 'This year', all: 'Longer view', custom: 'Custom dates',
};

const PRESETS: PresetKey[] = ['week', 'month', 'lastMonth', 'last30', 'quarter', 'year'];

export const presetRange = (key: PresetKey, now: Date): { from: Date; to: Date } => {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const to = new Date(y, m, d);
  if (key === 'week') return { from: new Date(y, m, d - ((now.getDay() + 6) % 7)), to };
  if (key === 'month') return { from: new Date(y, m, 1), to };
  if (key === 'lastMonth') return { from: new Date(y, m - 1, 1), to: new Date(y, m, 0) };
  if (key === 'quarter') return { from: new Date(y, Math.floor(m / 3) * 3, 1), to };
  if (key === 'year') return { from: new Date(y, 0, 1), to };
  return { from: new Date(y, m, d - 29), to };
};

export const activePreset = (range: DateRangeValue, now: Date): PresetKey | null => {
  if (!range.from || !range.to) return null;
  const from = toDateParam(range.from);
  const to = toDateParam(range.to);
  return PRESETS.find((key) => {
    const p = presetRange(key, now);
    return toDateParam(p.from) === from && toDateParam(p.to) === to;
  }) ?? null;
};
