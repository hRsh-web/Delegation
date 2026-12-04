import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { taskApi, type RecurrenceRule } from '../../../api/task';
import { useDebouncedValue } from '../../../lib/useDebouncedValue';

/**
 * Server-side preview of the dates a repeat will create. `rule` must be referentially stable (memoised by the
 * caller): the debounce re-arms whenever its identity changes.
 */
export const useRecurrencePreview = (rule: RecurrenceRule | null, dueDate: string | undefined) => {
  const debouncedRule = useDebouncedValue(rule, 250);
  return useQuery({
    queryKey: ['tasks', 'recurrence-preview', debouncedRule, dueDate ?? null],
    queryFn: async () => {
      if (!debouncedRule) throw new Error('There is no repeat to preview.');
      return taskApi.previewRecurrence(debouncedRule, dueDate);
    },
    enabled: debouncedRule !== null,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
};
