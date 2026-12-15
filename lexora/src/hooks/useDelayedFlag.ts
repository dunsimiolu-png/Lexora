import { useEffect, useState } from 'react';

/**
 * Becomes true only after `active` has held for `delayMs` — used to show
 * "still working" hints during AI generation without flashing them on
 * fast responses. Resets as soon as `active` goes false.
 */
export function useDelayedFlag(active: boolean, delayMs = 2500): boolean {
  const [delayed, setDelayed] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setDelayed(true), delayMs);
    return () => {
      clearTimeout(timer);
      setDelayed(false);
    };
  }, [active, delayMs]);

  // Gate on `active` directly so a stale `delayed` can never show while
  // inactive, even before cleanup runs.
  return active && delayed;
}
