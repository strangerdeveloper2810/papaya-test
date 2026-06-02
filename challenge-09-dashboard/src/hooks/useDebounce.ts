import { useEffect, useState } from "react";

/**
 * Debounces a value by a given delay in milliseconds.
 * The input value updates immediately while the returned debounced value
 * lags behind — useful for reducing expensive operations during fast input.
 *
 * @param value — the raw value to debounce
 * @param delay — debounce delay in milliseconds (default 300)
 * @returns the debounced value, updated after `delay` ms of inactivity
 */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
