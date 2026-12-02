import { Telescope } from 'lucide-react';
import Link from 'next/link';
import { ServerWaking } from '@/components/server-waking';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';
import { ClearFilters } from './active-filters';

export function NoGamesFound({ firstPageHref }: { firstPageHref: string | undefined }) {
  if (firstPageHref) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-lg bg-umbra-850 p-6 md:p-8">
        <p className="text-mist">Esta página não existe para esses filtros.</p>
        <Link href={firstPageHref} className={buttonVariants({ variant: 'outline' })}>
          Voltar para a primeira página
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg bg-umbra-850 p-6 md:p-8">
      <Telescope aria-hidden className="size-8 text-ash" strokeWidth={1.5} />
      <p className="text-mist">Nenhum jogo com esses filtros.</p>
      <ClearFilters />
    </div>
  );
}

export function InvalidFilters({ errors }: { errors: string[] }) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Não foi possível usar esses filtros</AlertTitle>
      <AlertDescription>
        <ul className="list-disc pl-4">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
        <div className="pt-3">
          <ClearFilters />
        </div>
      </AlertDescription>
    </Alert>
  );
}

export function CatalogUnavailable({ retryHref }: { retryHref: string }) {
  return <ServerWaking title="Não foi possível carregar o catálogo" retryHref={retryHref} />;
}
