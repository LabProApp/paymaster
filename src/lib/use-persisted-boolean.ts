"use client";

import { useCallback, useSyncExternalStore } from "react";

// A tiny external store so same-tab toggles (storage events only fire for
// *other* tabs) update every subscribed component immediately, synced
// through useSyncExternalStore so SSR/hydration never mismatches (the
// server always sees `false`, the client reads localStorage on its first
// real render — the pattern React's own docs recommend for this).
const listeners = new Map<string, Set<() => void>>();

function subscribe(key: string, callback: () => void) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  const set = listeners.get(key)!;
  set.add(callback);
  return () => set.delete(callback);
}

function emit(key: string) {
  listeners.get(key)?.forEach((cb) => cb());
}

function getServerSnapshot() {
  return false;
}

export function usePersistedBoolean(key: string): [boolean, (value: boolean) => void] {
  const getSnapshot = useCallback(() => window.localStorage.getItem(key) === "1", [key]);
  const value = useSyncExternalStore((cb) => subscribe(key, cb), getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (next: boolean) => {
      window.localStorage.setItem(key, next ? "1" : "0");
      emit(key);
    },
    [key],
  );

  return [value, setValue];
}
