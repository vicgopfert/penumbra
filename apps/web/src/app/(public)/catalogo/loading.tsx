import { Skeleton } from '@/components/ui/skeleton';
import { CoverGridSkeleton } from '@/features/games/cover-grid';

// Esqueleto da página enquanto o servidor monta o catálogo, com o topo, a coluna de filtros e a
// grade de capas nos lugares da página pronta; o texto anuncia o carregamento.
export default function CatalogLoading() {
  return (
    <main className="shell py-6 md:py-12">
      <div className="space-y-4 pb-4 md:space-y-5 md:pb-8">
        <h1 className="title-1 max-md:text-[2.25rem]">Catálogo</h1>
        <Skeleton className="h-12 max-w-160 rounded-full md:h-13" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:gap-10">
        <div aria-hidden="true" className="hidden space-y-2 rounded-lg bg-umbra-850 p-3 lg:block">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-md" />
          ))}
        </div>
        <div className="space-y-6">
          <p role="status" className="text-sm text-mist">
            Carregando jogos…
          </p>
          <CoverGridSkeleton count={20} />
        </div>
      </div>
    </main>
  );
}
