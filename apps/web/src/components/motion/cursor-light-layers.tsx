'use client';

import { type ReactNode, type RefObject, useEffect } from 'react';
import { cn } from '@/lib/utils';

// As camadas da luz no cursor, carregadas à parte (cursor-light.tsx): um holofote âmbar largo atrás do
// conteúdo e um foco menor por cima, que clareia as capas por onde passa (soft-light). Um só
// pointermove na área, limitado a um por quadro, grava --mx e --my; as camadas andam por translate,
// sem redesenhar o degradê. Vão até a borda da página (a margem do shell) e somem em cima e embaixo.
export function CursorLightLayers({ area }: { area: RefObject<HTMLDivElement | null> }) {
  useEffect(() => {
    const box = area.current;
    if (!box) return;
    let frame = 0;
    let point = { x: 0, y: 0 };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      point = { x: event.clientX, y: event.clientY };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const { left, top } = box.getBoundingClientRect();
        box.style.setProperty('--mx', `${point.x - left}px`);
        box.style.setProperty('--my', `${point.y - top}px`);
        box.dataset.lit = '';
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      delete box.dataset.lit;
    };

    box.addEventListener('pointermove', onMove);
    box.addEventListener('pointerleave', onLeave);
    return () => {
      onLeave();
      box.removeEventListener('pointermove', onMove);
      box.removeEventListener('pointerleave', onLeave);
    };
  }, [area]);

  return (
    <>
      <LightLayer className="-z-10 [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]">
        <span className="size-180 bg-[radial-gradient(closest-side,rgb(255_181_71/0.1),transparent)]" />
      </LightLayer>
      <LightLayer className="z-10 mix-blend-soft-light">
        <span className="size-70 bg-[radial-gradient(closest-side,rgb(255_214_150/0.6),transparent)]" />
      </LightLayer>
    </>
  );
}

function LightLayer({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-y-0 -inset-x-gutter overflow-hidden opacity-0 transition-opacity duration-280 ease-out-soft group-data-lit/light:opacity-100 [&>span]:absolute [&>span]:top-0 [&>span]:left-0 [&>span]:translate-x-[calc(var(--mx,0px)_+_var(--spacing-gutter)_-_50%)] [&>span]:translate-y-[calc(var(--my,0px)_-_50%)] [&>span]:rounded-full',
        className,
      )}
    >
      {children}
    </div>
  );
}
