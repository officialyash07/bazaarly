import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Throttles a value so updates propagate at most once every `intervalMs`.
 */
export function useThrottle<T>(value: T, intervalMs = 150): T {
  const [throttledValue, setThrottledValue] = useState<T>(value);
  const lastExecutedRef = useRef<number>(0);

  useEffect(() => {
    const now = Date.now();
    const elapsed = now - lastExecutedRef.current;
    const delay = elapsed >= intervalMs ? 0 : intervalMs - elapsed;

    const timer = window.setTimeout(() => {
      lastExecutedRef.current = Date.now();
      setThrottledValue(value);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [value, intervalMs]);

  return throttledValue;
}

/**
 * Returns a throttled callback wrapper for rapid-click protection (e.g. checkout/payment).
 */
export function useThrottledCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  cooldownMs = 1000,
): (...args: Args) => void {
  const lastRunRef = useRef<number>(0);
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  return useCallback(
    (...args: Args) => {
      const now = Date.now();
      if (now - lastRunRef.current < cooldownMs) {
        return;
      }
      lastRunRef.current = now;
      callbackRef.current(...args);
    },
    [cooldownMs],
  );
}
