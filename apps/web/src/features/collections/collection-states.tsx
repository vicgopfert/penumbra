import Link from 'next/link';
import { ServerWaking } from '@/components/server-waking';
import { buttonVariants } from '@/components/ui/button';

export const COLLECTIONS_LOADING = 'Carregando coleções…';

export function CollectionsUnavailable({
  retryHref,
  noindex,
}: {
  retryHref: string;
  noindex: boolean;
}) {
  return (
    <ServerWaking
      title="Não foi possível carregar as coleções"
      retryHref={retryHref}
      noindex={noindex}
    />
  );
}

export function CollectionUnavailable({ retryHref }: { retryHref: string }) {
  return <ServerWaking title="Não foi possível carregar a coleção" retryHref={retryHref} />;
}

export function PageBeyondCollection({ firstPageHref }: { firstPageHref: string }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-mist">Esta página não existe nesta coleção.</p>
      <Link href={firstPageHref} className={buttonVariants({ variant: 'outline' })}>
        Voltar para a primeira página
      </Link>
    </div>
  );
}
