import type { CollectionSummary } from '@indie/contracts';
import { ArrowRight } from 'lucide-react';
import { use } from 'react';
import { PortalTilt } from '@/components/motion/portal-tilt';
import { Reveal } from '@/components/motion/reveal';
import { CollectionPortalCard } from '@/features/collections/collection-portal-card';
import { CollectionsUnavailable } from '@/features/collections/collection-states';
import { COLLECTIONS_PATH } from '@/features/collections/paths';
import { HomeClickArea, HomeLink } from './home-links';

export const PREVIEW_COLLECTIONS = 4;
export const PREVIEW_COVERS = 3;

// Uma prévia, não a vitrine de /colecoes: as primeiras na ordem da curadoria, sem a descrição e
// com menos capas. Os dados são os mesmos do cache público da vitrine. O link para todas fica ao
// lado do título da seção (a seção é a grade), e os cards, embaixo: uma fileira que rola no
// celular, duas colunas a partir de 768 px e quatro a partir de 1280 px.
export function CollectionsPreview({
  collections,
}: {
  collections: Promise<CollectionSummary[] | null>;
}) {
  const list = use(collections);
  if (!list) {
    return (
      <div className="md:col-span-2">
        <CollectionsUnavailable retryHref="/" noindex={false} />
      </div>
    );
  }

  return (
    <>
      <HomeLink
        href={COLLECTIONS_PATH}
        homeTarget="COLLECTIONS"
        className="group/arrow inline-flex items-center gap-2 self-end justify-self-start rounded-sm font-semibold text-light md:col-start-2 md:row-start-1 md:justify-self-end"
      >
        Ver todas as coleções
        <ArrowRight
          aria-hidden
          className="size-4.5 text-lume transition-[translate] duration-160 ease-standard motion-safe:group-hover/arrow:translate-x-0.5"
        />
      </HomeLink>
      <HomeClickArea homeTarget="COLLECTION" className="md:col-span-2">
        <PortalTilt>
          <Reveal
            as="ul"
            className="-mx-gutter flex snap-x snap-mandatory scroll-px-gutter gap-4 overflow-x-auto px-gutter pb-2 md:m-0 md:grid md:grid-cols-2 md:gap-5 md:overflow-visible md:p-0 xl:grid-cols-4"
          >
            {list.slice(0, PREVIEW_COLLECTIONS).map((collection) => (
              <li
                key={collection.slug}
                className="w-[min(80%,20rem)] shrink-0 snap-start md:w-auto"
              >
                <CollectionPortalCard collection={collection} covers={PREVIEW_COVERS} />
              </li>
            ))}
          </Reveal>
        </PortalTilt>
      </HomeClickArea>
    </>
  );
}
