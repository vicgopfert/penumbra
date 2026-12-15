import type { CollectionDetail, GamePage } from '@indie/contracts';
import { ArrowLeft, Earth } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Pagination } from '@/components/pagination';
import { getCollection, listCollectionsOrNull } from '@/features/collections/api';
import { CollectionMosaic } from '@/features/collections/collection-mosaic';
import {
  CollectionUnavailable,
  PageBeyondCollection,
} from '@/features/collections/collection-states';
import {
  OtherCollections,
  OtherCollectionsSkeleton,
} from '@/features/collections/other-collections';
import {
  COLLECTIONS_PATH,
  collectionHref,
  gameCountLabel,
  parseCollectionPage,
} from '@/features/collections/paths';
import { CoverGrid } from '@/features/games/cover-grid';
import { isNotFound } from '@/lib/api-client';

type CollectionPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function loadCollection({ params, searchParams }: CollectionPageProps) {
  const { slug } = await params;
  const page = parseCollectionPage((await searchParams).page);
  try {
    return { slug, page, collection: await getCollection(slug, page), missing: false };
  } catch (error) {
    return { slug, page, collection: null, missing: isNotFound(error) };
  }
}

export async function generateMetadata(props: CollectionPageProps): Promise<Metadata> {
  const { collection, missing } = await loadCollection(props);
  if (!collection) return { title: missing ? 'Coleção não encontrada' : 'Coleção' };
  return {
    title: collection.name,
    description: collection.description,
    alternates: { canonical: collectionHref(collection.slug, collection.games.page) },
  };
}

// Sem loading.tsx, como a ficha do jogo: com ele, o 404 sairia com status 200. A página chega
// inteira; só "Outras coleções", no fim, vem depois, num Suspense com o esqueleto no lugar.
export default async function CollectionPage(props: CollectionPageProps) {
  const others = listCollectionsOrNull();
  const { slug, page, collection, missing } = await loadCollection(props);
  if (missing) notFound();

  if (!collection) {
    return (
      <main className="shell space-y-6 pt-4 pb-16 md:pt-10 md:pb-24">
        <BackToCollections />
        <CollectionUnavailable retryHref={collectionHref(slug, page)} />
      </main>
    );
  }

  return (
    <main className="shell pb-16 md:pb-24">
      <CollectionHeader collection={collection} />
      <div className="space-y-8 pt-2">
        <CollectionGames slug={slug} games={collection.games} />
      </div>
      <Suspense fallback={<OtherCollectionsSkeleton />}>
        <OtherCollections collections={others} currentSlug={slug} />
      </Suspense>
    </main>
  );
}

// O topo da prancha: o mosaico ao fundo, a pílula de volta, o sobretítulo, o nome, a descrição e a
// meta com a contagem e, com mais de uma página, a página atual.
function CollectionHeader({ collection }: { collection: CollectionDetail }) {
  const { page, totalPages, total, items } = collection.games;

  return (
    <section
      aria-labelledby="collection-title"
      className="relative isolate -mx-gutter overflow-hidden px-gutter pt-4 pb-8 md:pt-10 md:pb-16"
    >
      <CollectionMosaic games={items} />
      <BackToCollections />
      <div className="mt-5 flex max-w-190 enter-item flex-col gap-2.5 md:mt-14 md:gap-4">
        <p className="eyebrow text-mist">Coleção</p>
        <h1
          id="collection-title"
          className="font-display text-[clamp(3rem,2.171rem+3.536vw,5rem)] leading-none font-semibold tracking-[-0.02em] text-balance md:tracking-[-0.025em]"
        >
          {collection.name}
        </h1>
        <p className="max-w-[65ch] text-base leading-[1.55] text-light/85 md:text-[1.1875rem]">
          {collection.description}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[0.8125rem] text-mist tabular-nums md:mt-1.5 md:gap-2.5 md:text-sm">
          <Earth aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
          <strong className="font-semibold text-light">{gameCountLabel(total)}</strong>
          {totalPages > 1 && items.length > 0 && (
            <>
              <span aria-hidden="true" className="text-line">
                •
              </span>
              Página {page} de {totalPages}
            </>
          )}
        </p>
      </div>
    </section>
  );
}

function BackToCollections() {
  return (
    <Link
      href={COLLECTIONS_PATH}
      className="-ml-1.5 inline-flex h-11 items-center gap-2 rounded-full pr-3 pl-1.5 text-sm font-semibold text-mist transition-colors duration-160 ease-standard hover:bg-umbra-850 hover:text-light md:-ml-2.5 md:h-10 md:pr-3.5 md:pl-2.5"
    >
      <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4.5" />
      Todas as coleções
    </Link>
  );
}

function CollectionGames({
  slug,
  games: { items, page, totalPages },
}: {
  slug: string;
  games: GamePage;
}) {
  if (items.length === 0) return <PageBeyondCollection firstPageHref={collectionHref(slug)} />;

  return (
    <>
      <CoverGrid games={items} density="roomy" />
      {totalPages > 1 && (
        <Pagination
          label={`Página ${page} de ${totalPages}`}
          previousHref={page > 1 ? collectionHref(slug, page - 1) : undefined}
          nextHref={page < totalPages ? collectionHref(slug, page + 1) : undefined}
        />
      )}
    </>
  );
}
