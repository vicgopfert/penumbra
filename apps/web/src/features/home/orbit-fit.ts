'use client';

import { type RefObject, useEffect, useState } from 'react';

// A órbita começa em 1536 px (2xl).
export const WIDE = '(min-width: 96rem)';

// Mede a caixa quando ela muda de tamanho e quando as fontes terminam de carregar (o nome pode
// mudar de altura). measure recebe a caixa e diz se está na órbita.
export function useOrbitMeasure<T>(
  ref: RefObject<HTMLDivElement | null>,
  measure: (box: HTMLElement, wide: boolean) => T,
) {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const update = () => setValue(measure(box, matchMedia(WIDE).matches));
    const observer = new ResizeObserver(update);
    observer.observe(box);
    void document.fonts?.ready.then(update);
    return () => observer.disconnect();
  }, [ref, measure]);
  return value;
}
