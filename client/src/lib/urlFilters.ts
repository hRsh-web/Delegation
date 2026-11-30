// Filters that live in the address bar, so the browser's Back button brings them back.
// A value equal to its default is left out of the URL, which keeps shared links short.

export const readFilters = <S extends Record<string, string>>(params: URLSearchParams, defaults: S): S => {
  const out: Record<string, string> = {};
  for (const key of Object.keys(defaults)) out[key] = params.get(key) ?? defaults[key];
  return out as S;
};

export const patchFilters = <S extends Record<string, string>>(params: URLSearchParams, patch: Partial<S>, defaults: S): URLSearchParams => {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === defaults[key]) next.delete(key);
    else next.set(key, value);
  }
  return next;
};
