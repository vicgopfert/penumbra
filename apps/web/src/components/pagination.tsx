import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const PILL = cn(buttonVariants({ variant: 'outline' }), 'max-sm:px-3.5');
const DISABLED = cn(PILL, 'opacity-45 hover:bg-umbra-800');

// Pílulas centralizadas com a página no meio (identidade, "Catálogo"). Sem ter para onde ir, a anterior
// ou a próxima aparece apagada e não é link.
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
    <nav
      aria-label="Paginação"
      className="flex items-center justify-center gap-2 pt-6 text-sm sm:gap-4"
    >
      {previousHref ? (
        <Link href={previousHref} rel="prev" className={PILL}>
          <ChevronLeft aria-hidden />
          Anterior
        </Link>
      ) : (
        <span aria-disabled="true" className={DISABLED}>
          <ChevronLeft aria-hidden />
          Anterior
        </span>
      )}
      <span aria-current="page" className="text-mist tabular-nums">
        {label}
      </span>
      {nextHref ? (
        <Link href={nextHref} rel="next" className={PILL}>
          Próxima
          <ChevronRight aria-hidden />
        </Link>
      ) : (
        <span aria-disabled="true" className={DISABLED}>
          Próxima
          <ChevronRight aria-hidden />
        </span>
      )}
    </nav>
  );
}
