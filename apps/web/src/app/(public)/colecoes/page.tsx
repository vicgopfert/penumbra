import type { Metadata } from 'next';
import { Suspense } from 'react';
import { listCollectionsOrNull } from '@/features/collections/api';
import { CollectionShowcase } from '@/features/collections/collection-showcase';
import { COLLECTIONS_LOADING } from '@/features/collections/collection-states';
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

export default function CollectionsPage() {
  return (
    <main className="shell space-y-6 py-8 md:py-12">
      <h1 className="title-1">Explore por cultura</h1>
      <p className="measure text-mist">
        Coleções curadas de jogos em que a cultura está no centro: mitologia, folclore, história e
        cotidiano.
      </p>
      <Suspense fallback={<p>{COLLECTIONS_LOADING}</p>}>
        <CollectionShowcase
          collections={listCollectionsOrNull()}
          titleAs="h2"
          retryHref={COLLECTIONS_PATH}
          noindexWhenUnavailable
        />
      </Suspense>
    </main>
  );
}
