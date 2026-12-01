import * as React from 'react';
import { cn } from '@/lib/utils';

// Esqueleto no formato do conteúdo, com uma faixa de luz que o varre devagar (parada para quem pede
// menos movimento). Decorativo: o estado de carregamento é anunciado por quem o usa.
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      aria-hidden="true"
      data-slot="skeleton"
      className={cn(
        'relative overflow-hidden rounded-md bg-umbra-800',
        'after:absolute after:inset-0 after:animate-light-sweep after:bg-[linear-gradient(90deg,transparent,rgb(255_181_71/0.06),transparent)]',
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
