import { describe, expect, it } from 'vitest';
import { patchFilters, readFilters } from './urlFilters';

const DEFAULTS = { scope: 'month', store: '', q: '' };

describe('readFilters', () => {
  it('falls back to the defaults when the URL has nothing', () => {
    expect(readFilters(new URLSearchParams(''), DEFAULTS)).toEqual(DEFAULTS);
  });

  it('reads what the URL carries and ignores keys it does not know', () => {
    const got = readFilters(new URLSearchParams('scope=week&store=s1&utm=x'), DEFAULTS);
    expect(got).toEqual({ scope: 'week', store: 's1', q: '' });
  });
});

describe('patchFilters', () => {
  it('writes a changed value', () => {
    const next = patchFilters(new URLSearchParams(''), { store: 's2' }, DEFAULTS);
    expect(next.get('store')).toBe('s2');
  });

  it('leaves a value out when it equals its default', () => {
    const next = patchFilters(new URLSearchParams('scope=week'), { scope: 'month' }, DEFAULTS);
    expect(next.has('scope')).toBe(false);
  });

  it('changes several keys at once and keeps unrelated ones', () => {
    const next = patchFilters(new URLSearchParams('by=checklist&store=s1&q=ab'), { store: '', q: '' }, DEFAULTS);
    expect(next.toString()).toBe('by=checklist');
  });

  it('does not touch the params it was given', () => {
    const before = new URLSearchParams('store=s1');
    patchFilters(before, { store: '' }, DEFAULTS);
    expect(before.get('store')).toBe('s1');
  });
});
