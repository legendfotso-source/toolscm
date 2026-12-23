"use client";

import { useSyncExternalStore } from "react";

/**
 * The footer's year. Pages are built ahead of time: without this, on 1 January the
 * browser would find 2027 where the page says 2026, and React would report an error.
 */
export function useAnnee(): number {
  return useSyncExternalStore(
    () => () => {},
    () => new Date().getFullYear(),
    () => 2026,
  );
}
