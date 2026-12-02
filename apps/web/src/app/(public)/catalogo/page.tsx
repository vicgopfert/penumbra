import type { GameSearchQuery } from '@indie/contracts';
import { SlidersHorizontal } from 'lucide-react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { ActiveFilters, activeFilterChips } from '@/features/catalog/active-filters';
import {
  listCountries,
  listFeatures,
  listPlatformsOrEmpty,
  searchGames,
} from '@/features/catalog/api';
import { CATALOG_PANEL_ID, markedCount, markedLabel } from '@/features/catalog/catalog-choices';
import { CatalogFilters } from '@/features/catalog/catalog-filters';
import { CatalogPagination } from '@/features/catalog/catalog-pagination';
import { CatalogSearch } from '@/features/catalog/catalog-search';
import { CatalogSort } from '@/features/catalog/catalog-sort';
import {
  CatalogUnavailable,
  InvalidFilters,
  NoGamesFound,
} from '@/features/catalog/catalog-states';
import { CoverGrid } from '@/features/games/cover-grid';
import {
  CATALOG_PATH,
  type CatalogSearchParams,
  catalogHref,
  parseCatalogParams,
} from '@/features/catalog/search-params';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Catálogo',
  description:
    'Jogos independentes com filtros de plataforma, gênero, tema, etiqueta, situação, português e país.',
  // Os filtros ficam fora do rastreamento (robots.ts): o catálogo indexado é o sem parâmetros.
  alternates: { canonical: CATALOG_PATH },
};

// O catálogo (identidade, "Catálogo"; prancha do catálogo): o título com a contagem e a busca no
// topo; a partir de 1024 px, os filtros numa coluna ao lado dos resultados; abaixo disso, num painel
// aberto pelo botão "Filtros".
export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const params = parseCatalogParams(await searchParams);
  if (!params.ok) {
    return (
      <CatalogLayout total={undefined} search={<CatalogSearch value={undefined} standalone />}>
        <InvalidFilters errors={params.errors} />
      </CatalogLayout>
    );
  }
  return loadCatalog(params.query);
}

async function loadCatalog(query: GameSearchQuery) {
  const data = await Promise.all([
    searchGames(query),
    listFeatures('genre'),
    listFeatures('theme'),
    listFeatures('tag'),
    listCountries(),
    listPlatformsOrEmpty(),
  ]).catch(() => null);
  if (!data) {
    return (
      <CatalogLayout total={undefined} search={<CatalogSearch value={query.q} standalone />}>
        <CatalogUnavailable retryHref={catalogHref(query)} />
      </CatalogLayout>
    );
  }

  const [page, genres, themes, tags, countries, platforms] = data;
  const options = { platforms, genres, themes, tags, countries };
  const beyondLastPage = page.items.length === 0 && page.total > 0;
  const marked = markedCount(query);
  const urlKey = catalogHref(query);

  return (
    <CatalogLayout total={page.total} search={<CatalogSearch key={urlKey} value={query.q} />}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        <CatalogFilters query={query} options={options} />
        <section aria-label="Resultados" className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-4 lg:gap-x-4">
            <button
              type="button"
              popoverTarget={CATALOG_PANEL_ID}
              className={cn(buttonVariants({ variant: 'outline' }), 'flex-1 lg:hidden')}
            >
              <SlidersHorizontal aria-hidden />
              Filtros
              {marked > 0 && (
                <>
                  <span
                    aria-hidden
                    className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-lume px-1.5 text-xs font-bold text-on-lume tabular-nums"
                  >
                    {marked}
                  </span>
                  <span className="sr-only">, {markedLabel(marked)}</span>
                </>
              )}
            </button>
            <CatalogSort
              key={urlKey}
              sort={query.sort}
              className="flex-1 lg:order-3 lg:flex-none"
            />
            <ActiveFilters
              chips={activeFilterChips(query, options)}
              className="w-full lg:order-2 lg:w-auto lg:flex-1"
            />
          </div>
          {page.items.length > 0 ? (
            <>
              <CoverGrid games={page.items} />
              <CatalogPagination query={query} totalPages={page.totalPages} />
            </>
          ) : (
            <NoGamesFound firstPageHref={beyondLastPage ? catalogHref(query, 1) : undefined} />
          )}
        </section>
      </div>
    </CatalogLayout>
  );
}

const countLabel = (total: number) =>
  total === 1 ? '1 jogo' : `${total.toLocaleString('pt-BR')} jogos`;

function CatalogLayout({
  total,
  search,
  children,
}: {
  total: number | undefined;
  search: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="shell py-6 md:py-12">
      <div className="space-y-4 pb-4 md:space-y-5 md:pb-8">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 md:gap-x-4">
          <h1 className="title-1 max-md:text-[2.25rem]">Catálogo</h1>
          {total !== undefined && (
            <p className="text-sm text-mist tabular-nums md:text-base">{countLabel(total)}</p>
          )}
        </div>
        {search}
      </div>
      {children}
    </main>
  );
}
