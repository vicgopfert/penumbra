import type { CollectionSummary } from '@indie/contracts';
import { Earth } from 'lucide-react';
import { use } from 'react';
import { PortalTilt } from '@/components/motion/portal-tilt';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { CollectionPortalCard, WideCardSkeleton } from './collection-portal-card';
import { COLLECTIONS_LOADING, CollectionsUnavailable } from './collection-states';

type Collections = Promise<CollectionSummary[] | null>;

// A grade da vitrine e do esqueleto. A 3 colunas só a partir de 1600 px, onde o card tem 474 px ou
// mais (581 px a 1920 px) e fica na versão larga, com capas de 86 a 104 px; abaixo disso, 3 colunas
// dariam cards na versão do celular.
const GRID = 'grid gap-3.5 sm:gap-6 lg:grid-cols-2 min-[100rem]:grid-cols-3';

// A vitrine "Explore por cultura", na ordem do arquivo de curadoria (Brasil primeiro), em cards de
// portal largos: 2 colunas a partir de 1024 px e 3 a partir de 1600 px. A lista começa sempre na tela, então a entrada
// escalonada é a da primeira pintura, com 60 ms entre os cards. Recebe a promessa da página, para
// aparecer dentro de um Suspense sem segurar o resto dela.
export function CollectionShowcase({
  collections,
  titleAs,
  retryHref,
  noindexWhenUnavailable = false,
}: {
  collections: Collections;
  titleAs: 'h2' | 'h3';
  retryHref: string;
  noindexWhenUnavailable?: boolean;
}) {
  const list = use(collections);
  if (!list) {
    return <CollectionsUnavailable retryHref={retryHref} noindex={noindexWhenUnavailable} />;
  }

  return (
    <PortalTilt>
      <ul className={cn(GRID, 'enter-stagger [--enter-step:60ms]')}>
        {list.map((collection) => (
          <li key={collection.slug}>
            <CollectionPortalCard collection={collection} titleAs={titleAs} variant="wide" />
          </li>
        ))}
      </ul>
    </PortalTilt>
  );
}

// Enquanto a lista não chega: a grade com os 10 cards da curadoria em esqueleto, na altura dos cards
// prontos, para o rodapé não pular quando eles chegam. O aviso fica só para o leitor de tela.
const SKELETON_CARDS = 10;

export function CollectionShowcaseSkeleton() {
  return (
    <div>
      <p role="status" className="sr-only">
        {COLLECTIONS_LOADING}
      </p>
      <div aria-hidden="true" className={GRID}>
        {Array.from({ length: SKELETON_CARDS }, (_, i) => (
          <WideCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

// Quantas coleções há, contadas pela lista (não soma os jogos: um jogo pode estar em mais de uma).
// Se a lista falhar, não mostra nada: o aviso fica com a vitrine.
export function CollectionCount({ collections }: { collections: Collections }) {
  const list = use(collections);
  if (!list) return null;

  return (
    <p className="flex items-center gap-2 text-[0.8125rem] text-ash tabular-nums md:gap-2.5 md:text-[0.9375rem] md:text-mist">
      <Earth aria-hidden strokeWidth={1.5} className="size-[15px] shrink-0 md:size-4.5" />
      <span>
        <strong className="font-normal md:font-semibold md:text-light">{list.length}</strong>{' '}
        {list.length === 1 ? 'coleção' : 'coleções'}
      </span>
    </p>
  );
}

// O lugar da contagem enquanto a lista não chega, na altura da linha pronta (19,5 e 22,5 px).
export function CollectionCountSkeleton() {
  return <Skeleton className="h-[1.21875rem] w-28 rounded-full md:h-[1.40625rem] md:w-36" />;
}

// O eclipse em anel do topo da vitrine (o da marca, em moon a baixa opacidade), cortado pela borda.
export function CollectionsRing() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      className="pointer-events-none absolute -top-37.5 -right-30 hidden size-130 opacity-50 md:block"
    >
      <defs>
        <radialGradient id="collections-ring" cx="50%" cy="50%" r="50%">
          <stop offset="60%" stopColor="var(--color-moon)" stopOpacity="0" />
          <stop offset="78%" stopColor="var(--color-moon)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--color-moon)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#collections-ring)" />
      <circle cx="32" cy="32" r="21" fill="var(--color-umbra-900)" />
    </svg>
  );
}
