'use client';

import dynamic from 'next/dynamic';
import { type ReactNode, useRef } from 'react';
import { cn } from '@/lib/utils';
import { usePointerMotion } from './use-pointer-motion';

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
  const enabled = usePointerMotion();

  return (
    <div ref={ref} className={cn('group/light relative isolate', className)}>
      {children}
      {enabled && <CursorLightLayers area={ref} />}
    </div>
  );
}
