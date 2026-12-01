import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';

// Sem o link da anterior ou da próxima quando não há para onde ir.
export function Pagination({
  label,
  previousHref,
  nextHref,
}: {
  label: string;
  previousHref: string | undefined;
  nextHref: string | undefined;
}) {
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-4 text-sm">
      {previousHref ? (
        <Link href={previousHref} rel="prev" className={buttonVariants({ variant: 'outline' })}>
          <ChevronLeft aria-hidden />
          Anterior
        </Link>
      ) : (
        <span />
      )}
      <span aria-current="page" className="text-mist tabular-nums">
        {label}
      </span>
      {nextHref ? (
        <Link href={nextHref} rel="next" className={buttonVariants({ variant: 'outline' })}>
          Próxima
          <ChevronRight aria-hidden />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
