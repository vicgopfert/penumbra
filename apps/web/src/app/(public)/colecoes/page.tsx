import type { Metadata } from 'next';
import { Suspense } from 'react';
import { listCollectionsOrNull } from '@/features/collections/api';
import {
  CollectionCount,
  CollectionCountSkeleton,
  CollectionShowcase,
  CollectionShowcaseSkeleton,
  CollectionsRing,
} from '@/features/collections/collection-showcase';
import { COLLECTIONS_PATH } from '@/features/collections/paths';

export const metadata: Metadata = {
  title: 'Explore por cultura',
  description:
    'Coleções curadas de jogos independentes em que a cultura está no centro: mitologia, folclore, história e cotidiano.',
  alternates: { canonical: COLLECTIONS_PATH },
};

// Renderizada a cada pedido, sem ir à API quando as coleções estão no cache de dados (B-102).
// Gerada no build, guardaria a resposta da API daquele momento; e force-dynamic desligaria o cache.
export const revalidate = 0;

// O topo da prancha: sobretítulo, título e texto à esquerda, a contagem à direita (embaixo, no
// celular), com a luz âmbar e o eclipse em anel ao fundo. A contagem e a vitrine usam a mesma
// promessa, cada uma no seu Suspense, e os dois esqueletos reservam o lugar delas.
export default function CollectionsPage() {
  const collections = listCollectionsOrNull();

  return (
    <main className="shell relative overflow-x-clip pb-16 md:pb-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(500px_300px_at_20%_-120px,rgb(255_181_71/0.1),transparent_70%)] md:bg-[radial-gradient(1000px_460px_at_18%_-160px,rgb(255_181_71/0.09),transparent_70%)]"
      />
      <section
        aria-labelledby="collections-title"
        className="relative flex flex-col gap-2.5 pt-7 pb-5 md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-x-16 md:gap-y-6 md:pt-16 md:pb-12"
      >
        <CollectionsRing />
        <div className="relative flex max-w-180 flex-col gap-2.5 md:gap-4">
          <p className="eyebrow text-mist">Coleções curadas</p>
          <h1
            id="collections-title"
            className="font-display text-[clamp(2.5rem,1.879rem+2.652vw,4rem)] leading-[1.05] font-semibold tracking-[-0.02em] text-balance md:leading-[1.02]"
          >
            Explore por cultura
          </h1>
          <p className="max-w-[62ch] text-[0.9375rem] leading-[1.55] text-mist md:text-lg md:leading-[1.6]">
            Coleções curadas de jogos em que a cultura está no centro: mitologia, folclore, história
            e cotidiano.
          </p>
        </div>
        <div className="relative mt-0.5 md:mt-0">
          <Suspense fallback={<CollectionCountSkeleton />}>
            <CollectionCount collections={collections} />
          </Suspense>
        </div>
      </section>
      <Suspense fallback={<CollectionShowcaseSkeleton />}>
        <CollectionShowcase
          collections={collections}
          titleAs="h2"
          retryHref={COLLECTIONS_PATH}
          noindexWhenUnavailable
        />
      </Suspense>
    </main>
  );
}
