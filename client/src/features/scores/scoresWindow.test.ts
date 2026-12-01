import { describe, expect, it } from 'vitest';
import { scopeOf, stepWindow } from './scoresDisplay';

const TODAY = '2026-11-30';

describe('scopeOf', () => {
  it('knows a whole month, and a month counted up to today', () => {
    expect(scopeOf('2026-10-01', '2026-10-31', TODAY)).toBe('month');
    expect(scopeOf('2026-11-01', '2026-11-30', TODAY)).toBe('month');
  });

  it('knows a week', () => {
    expect(scopeOf('2026-11-23', '2026-11-29', TODAY)).toBe('week');
  });

  it('calls any other dates Custom', () => {
    expect(scopeOf('2026-11-10', '2026-11-14', TODAY)).toBe('custom');
  });
});

describe('stepWindow', () => {
  it('steps a month back to the whole previous month', () => {
    expect(stepWindow('2026-11-01', '2026-11-30', -1, TODAY)).toEqual({ from: '2026-10-01', to: '2026-10-31' });
  });

  it('steps a past month forward', () => {
    expect(stepWindow('2026-10-01', '2026-10-31', 1, TODAY)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });

  it('steps a week back to the previous Monday to Sunday', () => {
    expect(stepWindow('2026-11-23', '2026-11-29', -1, TODAY)).toEqual({ from: '2026-11-16', to: '2026-11-22' });
  });

  it('steps a quarter and a year as wholes', () => {
    expect(stepWindow('2026-07-01', '2026-09-30', -1, TODAY)).toEqual({ from: '2026-04-01', to: '2026-06-30' });
    expect(stepWindow('2025-01-01', '2025-12-31', 1, TODAY)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('moves custom dates by their own length', () => {
    expect(stepWindow('2026-11-10', '2026-11-14', -1, TODAY)).toEqual({ from: '2026-11-05', to: '2026-11-09' });
    expect(stepWindow('2026-11-10', '2026-11-14', 1, TODAY)).toEqual({ from: '2026-11-15', to: '2026-11-19' });
  });
});
