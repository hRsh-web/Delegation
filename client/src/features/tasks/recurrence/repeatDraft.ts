import type { RecurrenceRule } from '../../../api/task';

/** Longest gap between the first and last day of one repeat. The server allows the same. */
export const MAX_REPEAT_SPAN_DAYS = 365;
/** A new repeat runs this many months from its first day unless the user changes it. */
const DEFAULT_REPEAT_MONTHS = 3;
const MS_PER_DAY = 86_400_000;

export type RepeatPattern = RecurrenceRule['pattern'];
export type OrdinalChoice = 1 | 2 | 3 | 4 | -1;

/** The form's working copy of a repeat. Weekdays are ISO (1 = Mon … 7 = Sun). */
export type RepeatDraft = {
  pattern: RepeatPattern;
  startDate: string;
  endDate: string;
  weekdays: number[];
  monthDays: number[];
  lastDay: boolean;
  ordinal: OrdinalChoice;
  weekday: number;
  allWeeks: boolean;
  weeks: number[];
  allMonths: boolean;
  months: number[];
  dates: string[];
};

export type RepeatResult = { rule: RecurrenceRule } | { error: string };

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day as YYYY-MM-DD. Never goes through toISOString, which would shift the day across timezones. */
export const dateKeyOf = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Local midnight of a YYYY-MM-DD day. */
export const dateOfKey = (key: string): Date => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)));

const daysBetweenKeys = (from: string, to: string): number =>
  Math.round((dateOfKey(to).getTime() - dateOfKey(from).getTime()) / MS_PER_DAY);

/** ISO weekday of a local date: 1 = Mon … 7 = Sun. */
export const isoWeekdayOf = (date: Date): number => (date.getDay() === 0 ? 7 : date.getDay());

/** Nth weekday of its month, or -1 when it is the last one (no later day of that weekday in the month). */
export const ordinalOf = (date: Date): OrdinalChoice => {
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  if (date.getDate() + 7 > daysInMonth) return -1;
  return Math.ceil(date.getDate() / 7) as 1 | 2 | 3 | 4;
};

/** Adds whole months, clamping the day to the end of the target month (31 Jan + 1 month = 28 Feb). */
export const addMonthsKey = (key: string, months: number): string => {
  const base = dateOfKey(key);
  const target = new Date(base.getFullYear(), base.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(base.getDate(), lastDay));
  return dateKeyOf(target);
};

/** A fresh repeat anchored on `startDate`: weekly on the same weekday, and monthly on the same day, so one tap repeats it. */
export const createRepeatDraft = (startDate: string): RepeatDraft => {
  const start = dateOfKey(startDate);
  return {
    pattern: 'WEEKLY',
    startDate,
    endDate: addMonthsKey(startDate, DEFAULT_REPEAT_MONTHS),
    weekdays: [isoWeekdayOf(start)],
    monthDays: [start.getDate()],
    lastDay: false,
    ordinal: ordinalOf(start),
    weekday: isoWeekdayOf(start),
    allWeeks: true,
    weeks: [],
    allMonths: true,
    months: [],
    dates: [],
  };
};

const sortAscending = (values: number[]): number[] => [...values].sort((a, b) => a - b);

type Scope = { ok: true; value?: number[] } | { ok: false; error: string };

/** "All" means no filter, which the server reads as every week or month. */
const scopeOf = (all: boolean, picked: number[], noun: string): Scope => {
  if (all) return { ok: true };
  if (picked.length === 0) return { ok: false, error: `Pick at least one ${noun}, or choose all ${noun}s.` };
  return { ok: true, value: sortAscending(picked) };
};

/** Turns the form draft into the rule the server accepts, or the first thing the user still has to fix. */
export const draftToRule = (draft: RepeatDraft): RepeatResult => {
  if (draft.pattern === 'SPECIFIC_DATES') {
    if (draft.dates.length === 0) return { error: 'Add at least one date.' };
    return { rule: { pattern: 'SPECIFIC_DATES', dates: [...draft.dates].sort() } };
  }

  if (!draft.startDate || !draft.endDate) return { error: 'Pick the first and last day of the repeat.' };
  if (draft.endDate < draft.startDate) return { error: 'The last day is before the first day.' };
  if (daysBetweenKeys(draft.startDate, draft.endDate) > MAX_REPEAT_SPAN_DAYS) {
    return { error: 'A repeat can run for at most a year. Move the last day closer.' };
  }

  const weeks = scopeOf(draft.allWeeks, draft.weeks, 'week');
  if (!weeks.ok) return { error: weeks.error };
  const months = scopeOf(draft.allMonths, draft.months, 'month');
  if (!months.ok) return { error: months.error };

  const range = {
    startDate: draft.startDate,
    endDate: draft.endDate,
    ...(weeks.value ? { weeks: weeks.value } : {}),
    ...(months.value ? { months: months.value } : {}),
  };

  switch (draft.pattern) {
    case 'WEEKLY':
      if (draft.weekdays.length === 0) return { error: 'Pick at least one day of the week.' };
      return { rule: { pattern: 'WEEKLY', ...range, weekdays: sortAscending(draft.weekdays) } };
    case 'MONTHLY_DAYS':
      if (draft.monthDays.length === 0 && !draft.lastDay) return { error: 'Pick a day of the month, or the last day.' };
      return { rule: { pattern: 'MONTHLY_DAYS', ...range, monthDays: sortAscending(draft.monthDays), lastDay: draft.lastDay } };
    case 'MONTHLY_WEEKDAY':
      return { rule: { pattern: 'MONTHLY_WEEKDAY', ...range, ordinal: draft.ordinal, weekday: draft.weekday } };
  }
};

/** "Mon 7 Dec": a short label for a YYYY-MM-DD day. */
export const formatDayKey = (key: string): string =>
  dateOfKey(key).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
