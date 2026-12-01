import { Skeleton } from '@/components/ui/skeleton';

// Esqueleto da lista enquanto o servidor monta o catálogo; o texto anuncia o carregamento.
export default function CatalogLoading() {
  return (
    <main className="shell space-y-6 py-8 md:py-12">
      <h1 className="title-1">Catálogo</h1>
      <p role="status" className="text-sm text-mist">
        Carregando jogos…
      </p>
      <ul aria-hidden="true" className="space-y-6">
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="flex gap-4">
            <Skeleton className="h-32 w-[90px] shrink-0" />
            <div className="flex-1 space-y-2 pt-1">
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-40" />
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
