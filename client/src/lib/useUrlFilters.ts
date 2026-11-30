import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { patchFilters, readFilters } from './urlFilters';

// Filter state kept in the URL. `defaults` must be a module-level constant. `patch` changes any
// number of keys in one navigation, so a Reset never loses updates, and it replaces the history
// entry, so Back leaves the page instead of stepping through every tap.
export const useUrlFilters = <S extends Record<string, string>>(defaults: S) => {
  const [params, setParams] = useSearchParams();
  const values = useMemo(() => readFilters(params, defaults), [params, defaults]);
  const patch = useCallback(
    (next: Partial<S>) => setParams((prev) => patchFilters(prev, next, defaults), { replace: true }),
    [setParams, defaults],
  );
  return [values, patch] as const;
};
