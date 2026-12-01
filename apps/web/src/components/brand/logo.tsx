import { cn } from '@/lib/utils';
import { Eclipse } from './eclipse';

// Logotipo horizontal: o eclipse e "penumbra" em Fraunces, em minúsculas. Decorativo; o nome
// acessível ("Penumbra") fica no link que o envolve.
export function Logo({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex items-center gap-2.5', className)}>
      <Eclipse coverage="mark" className="size-7" />
      <span className="font-display text-2xl leading-none font-semibold tracking-[-0.01em] text-light">
        penumbra
      </span>
    </span>
  );
}
