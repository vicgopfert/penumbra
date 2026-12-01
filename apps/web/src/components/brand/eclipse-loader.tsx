'use client';

import { useId } from 'react';
import { cn } from '@/lib/utils';

// Carregamento da marca: o disco de sombra passa sobre o de luz, em ciclo de 2,4 s. Decorativo; quem
// o usa anuncia o estado em texto. Com "reduzir movimento", fica parado, a meio eclipse.
export function EclipseLoader({ className }: { className?: string }) {
  const clip = useId();
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      data-slot="eclipse-loader"
      className={cn('size-5 shrink-0', className)}
    >
      <clipPath id={clip}>
        <circle cx="32" cy="32" r="20" />
      </clipPath>
      <circle cx="32" cy="32" r="20" fill="url(#penumbra-light) #ffb547" />
      <g clipPath={`url(#${clip})`}>
        <circle
          cx="32"
          cy="32"
          r="21"
          className="animate-eclipse-pass fill-umbra-950 [transform-box:fill-box] motion-reduce:translate-x-1/3"
        />
      </g>
    </svg>
  );
}
