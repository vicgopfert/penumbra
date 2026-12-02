'use client';

import dynamic from 'next/dynamic';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const MOUSE = '(hover: hover) and (pointer: fine)';
const REDUCE = '(prefers-reduced-motion: reduce)';

// A luz em si fica fora do pacote inicial: no celular, com "reduzir movimento" ou sem mouse, o código
// dela nem é baixado.
const CursorLightLayers = dynamic(
  () => import('./cursor-light-layers').then(({ CursorLightLayers }) => CursorLightLayers),
  { ssr: false },
);

// A área da luz no cursor (identidade, "Movimento"): só com mouse e sem "reduzir movimento", e só
// depois que o navegador fica ocioso, para não disputar a carga da página.
export function CursorLight({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mouse = matchMedia(MOUSE);
    const reduce = matchMedia(REDUCE);
    let idle: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = () => {
      if (idle !== undefined) cancelIdleCallback(idle);
      clearTimeout(timer);
    };
    const update = () => {
      cancel();
      if (!mouse.matches || reduce.matches) {
        setEnabled(false);
        return;
      }
      if (typeof requestIdleCallback === 'function') {
        idle = requestIdleCallback(() => setEnabled(true), { timeout: 2000 });
      } else {
        timer = setTimeout(() => setEnabled(true), 300);
      }
    };
    update();
    mouse.addEventListener('change', update);
    reduce.addEventListener('change', update);
    return () => {
      cancel();
      mouse.removeEventListener('change', update);
      reduce.removeEventListener('change', update);
    };
  }, []);

  return (
    <div ref={ref} className={cn('group/light relative isolate', className)}>
      {children}
      {enabled && <CursorLightLayers area={ref} />}
    </div>
  );
}
