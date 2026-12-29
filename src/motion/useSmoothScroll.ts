import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useEffect } from 'react';
import { prefersReducedMotion } from './reducedMotion';

/** Eases mouse wheel scrolling and jumps to #links. Touch scrolling stays native, and so does the
    wheel inside a popup, which would otherwise scroll the page behind it. */
export function useSmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.12,
      anchors: true,
      prevent: (node) => node instanceof HTMLDialogElement,
    });
    return () => lenis.destroy();
  }, []);
}
