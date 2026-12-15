import type { CollectionSummary } from '@indie/contracts';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, use } from 'react';
import { PortalTilt } from '@/components/motion/portal-tilt';
import { Reveal } from '@/components/motion/reveal';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { CollectionPortalCard } from './collection-portal-card';
import { COLLECTIONS_LOADING } from './collection-states';
import { COLLECTIONS_PATH } from './paths';

export const OTHER_COLLECTIONS = 5;

// As coleções que vêm depois da atual na ordem da curadoria, voltando ao começo da lista.
export function nextCollections(list: CollectionSummary[], currentSlug: string) {
  const current = list.findIndex((collection) => collection.slug === currentSlug);
  const others = [...list.slice(current + 1), ...list.slice(0, Math.max(current, 0))];
  return others.slice(0, OTHER_COLLECTIONS);
}

// O fim da página da coleção: as seguintes (3 a 5, pela largura) em cards de portal breves (o largo sem a descrição,
// como na prancha), com a mesma lista em cache da vitrine. É complementar: se a lista falhar, a seção não aparece, sem aviso.
export function OtherCollections({
  collections,
  currentSlug,
}: {
  collections: Promise<CollectionSummary[] | null>;
  currentSlug: string;
}) {
  const list = use(collections);
  const others = list ? nextCollections(list, currentSlug) : [];
  if (others.length === 0) return null;

  return (
    <OtherCollectionsFrame>
      <PortalTilt>
        <Reveal as="ul" className={GRID}>
          {others.map((collection, index) => (
            <li key={collection.slug} className={itemClass(index)}>
              <CollectionPortalCard collection={collection} variant="brief" />
            </li>
          ))}
        </Reveal>
      </PortalTilt>
    </OtherCollectionsFrame>
  );
}

// Enquanto a lista não chega: a seção no lugar, com os cards em esqueleto na altura do card breve
// (144 px no celular, 292 px a partir de 352 px de card). O aviso fica só para o leitor de tela.
export function OtherCollectionsSkeleton() {
  return (
    <div className={SECTION}>
      <p role="status" className="sr-only">
        {COLLECTIONS_LOADING}
      </p>
      <div aria-hidden="true" className="contents">
        <div className={HEADER}>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-8.5 w-56 md:h-9" />
          </div>
          <Skeleton className="h-6 w-44" />
        </div>
        <div className={GRID}>
          {Array.from({ length: OTHER_COLLECTIONS }, (_, i) => (
            <div key={i} className={itemClass(i)}>
              <div className="@container">
                <Skeleton className="h-36 rounded-[20px] bg-umbra-850 @min-[22rem]:h-73 @min-[22rem]:rounded-3xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const SECTION = 'mt-12 flex flex-col gap-6 border-t border-umbra-800 pt-12';
const HEADER = 'flex flex-wrap items-end justify-between gap-4';

// Uma fileira que rola até 1023 px, como a da home no celular, com 3 cards; em colunas, 3 a partir de
// 1024 px, 4 a partir de 1680 px e 5 a partir de 2240 px, para o card breve ficar perto dos 430 px
// da prancha em vez de crescer com a tela. Os cards a mais só aparecem quando a coluna deles existe.
const GRID =
  '-mx-gutter flex snap-x snap-mandatory scroll-px-gutter gap-4 overflow-x-auto px-gutter pb-2 [--enter-step:60ms] lg:m-0 lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:p-0 min-[105rem]:grid-cols-4 min-[140rem]:grid-cols-5';
const ITEM = 'w-[min(80%,20rem)] shrink-0 snap-start lg:w-auto';
const EXTRA_ITEM = ['hidden min-[105rem]:block', 'hidden min-[140rem]:block'];
const itemClass = (index: number) => cn(ITEM, EXTRA_ITEM[index - 3]);

function OtherCollectionsFrame({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="other-collections-title" className={SECTION}>
      <div className={HEADER}>
        <div className="flex flex-col gap-2">
          <p className="eyebrow text-ash">Continue explorando</p>
          <h2
            id="other-collections-title"
            className="font-display text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.01em] md:text-[2rem]"
          >
            Outras coleções
          </h2>
        </div>
        <Link
          href={COLLECTIONS_PATH}
          className="group/arrow inline-flex items-center gap-2 rounded-sm font-semibold text-light"
        >
          Ver todas as coleções
          <ArrowRight
            aria-hidden
            className="size-4.5 text-lume transition-[translate] duration-160 ease-standard motion-safe:group-hover/arrow:translate-x-0.5"
          />
        </Link>
      </div>
      {children}
    </section>
  );
}
