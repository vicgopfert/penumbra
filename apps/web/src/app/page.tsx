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
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-8">
      <JsonLd data={WEBSITE} />
      <HomeHero signedIn={signedIn} />
      {signedIn ? <RecommendationsPreview /> : <ExamplePreview />}
      <section aria-labelledby="explore-by-culture" className="space-y-4">
        <h2 id="explore-by-culture" className="text-xl font-semibold">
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
