import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Suspense } from 'react';
import { JsonLd } from '@/components/json-ld';
import { CursorLight } from '@/components/motion/cursor-light';
import { siteConfig } from '@/config/site';
import { SESSION_COOKIE } from '@/features/auth/session-cookie';
import { listCollectionsOrNull } from '@/features/collections/api';
import { COLLECTIONS_LOADING } from '@/features/collections/collection-states';
import { CollectionsPreview } from '@/features/home/collections-preview';
import { ExamplePreview } from '@/features/home/example-preview';
import { HomeClosing } from '@/features/home/home-closing';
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
      {/* A mesma moldura com e sem sessão: o texto com largura para o título caber em duas linhas e a
          prévia ao lado, alinhados pelo topo, para entrar ou sair da conta não mudar o lugar do título.
          Com mouse, a luz acompanha o cursor neste bloco. */}
      <CursorLight className="grid grid-cols-[minmax(0,1fr)] items-start gap-12 md:gap-16 xl:max-[1399px]:grid-cols-[48rem_minmax(20rem,1fr)] min-[1400px]:max-[1535px]:grid-cols-[52rem_minmax(20rem,1fr)] xl:gap-x-12 xl:pt-8 2xl:grid-cols-[minmax(52rem,1fr)_minmax(0,1fr)] 2xl:items-center min-[2000px]:mx-auto min-[2000px]:max-w-[1840px]">
        <HomeHero signedIn={signedIn} />
        {/* A prévia ocupa o resto da largura e sobe um pouco, para não deixar vazio embaixo do texto. A
            partir de 1536 px, as duas colunas dividem a largura e ficam centralizadas na vertical, e de
            2000 px em diante o topo fica num grupo de até 1840 px, centralizado. */}
        <div className="@container xl:-mt-8 2xl:mt-0">
          {signedIn ? <RecommendationsPreview /> : <ExamplePreview />}
        </div>
      </CursorLight>
      <HomeProofs />
      <section
        aria-labelledby="explore-by-culture"
        className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1fr)_auto]"
      >
        <div className="space-y-2">
          <h2 id="explore-by-culture" className="title-2">
            Explore por cultura
          </h2>
          <p className="text-mist">Coleções curadas em que a cultura está no centro.</p>
        </div>
        <Suspense fallback={<p className="md:col-span-2">{COLLECTIONS_LOADING}</p>}>
          <CollectionsPreview collections={listCollectionsOrNull()} />
        </Suspense>
      </section>
      <HomeClosing signedIn={signedIn} />
    </main>
  );
}
