import { useSyncExternalStore } from 'react';

export interface HeaderBack {
  label: string;
  onBack: () => void;
}

let current: HeaderBack | null = null;
const listeners = new Set<() => void>();

/** A page sets the back action shown in the app header on phones (null clears it). */
export const setHeaderBack = (next: HeaderBack | null) => {
  current = next;
  listeners.forEach((notify) => notify());
};

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
};

export const useHeaderBack = () => useSyncExternalStore(subscribe, () => current, () => null);
