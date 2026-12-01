import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Suspense } from 'react';
import { JsonLd } from '@/components/json-ld';
import { siteConfig } from '@/config/site';
import { SESSION_COOKIE } from '@/features/auth/session-cookie';
import { listCollectionsOrNull } from '@/features/collections/api';
import { COLLECTIONS_LOADING } from '@/features/collections/collection-states';
import { CollectionsPreview } from '@/features/home/collections-preview';
import { ExamplePreview } from '@/features/home/example-preview';
import { HomeHero } from '@/features/home/home-hero';
import { HomeProofs } from '@/features/home/home-proofs';
import { RecommendationsPreview } from '@/features/home/recommendations-preview';
import { absoluteUrl } from '@/lib/site-url';

export const metadata: Metadata = {
  description:
    'Descubra jogos independentes parecidos com os que você gosta, com o motivo de cada recomendação e o quanto fugir do óbvio.',
  alternates: { canonical: '/' },
};

// O nome do site no resultado da busca vem deste WebSite, lido só na página inicial (B-114).
const WEBSITE = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: siteConfig.name,
  url: absoluteUrl('/'),
};

// Renderizada a cada pedido, sem ir à API quando as coleções estão no cache de dados (B-102).
// Gerada no build, guardaria a resposta da API daquele momento; e force-dynamic desligaria o cache.
export const revalidate = 0;

// Cada seção é uma prévia com link para a página completa (B-104). Sem o cookie da sessão, nada
// espera a API: o exemplo é fixo e as coleções vêm do cache, num Suspense. Com ele, a conta é
// perguntada pelo navegador, sem segurar o resto da página.
export default async function HomePage() {
  const signedIn = (await cookies()).has(SESSION_COOKIE);

  return (
    <main className="shell relative isolate space-y-12 py-8 md:space-y-16 md:py-12 lg:space-y-24">
      <JsonLd data={WEBSITE} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-16 -z-10 h-160 bg-[radial-gradient(1100px_520px_at_30%_-120px,rgb(255_181_71/0.11),transparent_70%)]"
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-12 md:gap-16 xl:grid-cols-[minmax(0,1fr)_minmax(0,37.5rem)] xl:pt-8">
        <HomeHero signedIn={signedIn} />
        {signedIn ? <RecommendationsPreview /> : <ExamplePreview />}
      </div>
      <HomeProofs />
      <section aria-labelledby="explore-by-culture" className="space-y-4">
        <h2 id="explore-by-culture" className="title-2">
          Explore por cultura
        </h2>
        <p>Coleções curadas em que a cultura está no centro.</p>
        <Suspense fallback={<p>{COLLECTIONS_LOADING}</p>}>
          <CollectionsPreview collections={listCollectionsOrNull()} />
        </Suspense>
      </section>
    </main>
  );
}
