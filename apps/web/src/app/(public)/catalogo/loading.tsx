import { Skeleton } from '@/components/ui/skeleton';
import { CoverGridSkeleton } from '@/features/games/cover-grid';

// Esqueleto da página enquanto o servidor monta o catálogo, com a coluna de filtros e a grade de
// capas nos lugares da página pronta; o texto anuncia o carregamento.
export default function CatalogLoading() {
  return (
    <main className="shell space-y-6 py-8 md:py-12">
      <h1 className="title-1">Catálogo</h1>
      <div className="grid gap-8 md:grid-cols-[16rem_1fr]">
        <div aria-hidden="true" className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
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
