import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from './reducedMotion';

const DURATION_MS = 700;

/** Counts from the number on screen to the new value, starting at 0. */
export function useCountUp(value: number): number {
  const [reduced] = useState(prefersReducedMotion);
  const [shown, setShown] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    if (reduced) return;
    const from = current.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(Math.max((now - start) / DURATION_MS, 0), 1);
      const eased = 1 - (1 - progress) ** 3;
      current.current = Math.round(from + (value - from) * eased);
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return reduced ? value : shown;
}
