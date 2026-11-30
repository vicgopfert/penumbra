import type { CollectionSummary } from '@indie/contracts';
import Link from 'next/link';
import { use } from 'react';
import { CollectionsUnavailable } from '@/features/collections/collection-states';
import { COLLECTIONS_PATH, collectionHref, gameCountLabel } from '@/features/collections/paths';
import { GameCover } from '@/features/games/game-cover';
import { HomeClickArea, HomeLink } from './home-links';

export const PREVIEW_COLLECTIONS = 4;
export const PREVIEW_COVERS = 3;

// Uma prévia, não a vitrine de /colecoes: as primeiras na ordem da curadoria, sem a descrição e
// com menos capas. Os dados são os mesmos do cache público da vitrine.
export function CollectionsPreview({
  collections,
}: {
  collections: Promise<CollectionSummary[] | null>;
}) {
  const list = use(collections);
  if (!list) return <CollectionsUnavailable retryHref="/" noindex={false} />;

  return (
    <>
      <HomeClickArea homeTarget="COLLECTION">
        <ul className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {list.slice(0, PREVIEW_COLLECTIONS).map((collection) => (
            <li key={collection.slug}>
              <article className="space-y-2">
                <h3 className="font-medium">
                  <Link href={collectionHref(collection.slug)} className="hover:underline">
                    {collection.name}
                  </Link>
                </h3>
                <p className="text-sm text-muted-foreground">
                  {gameCountLabel(collection.gameCount)}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {collection.coverImageIds.slice(0, PREVIEW_COVERS).map((coverImageId, i) => (
                    <GameCover
                      key={i}
                      name={collection.name}
                      coverImageId={coverImageId}
                      size="fluid"
                    />
                  ))}
                </div>
              </article>
            </li>
          ))}
        </ul>
      </HomeClickArea>
      <p className="text-sm">
        <HomeLink href={COLLECTIONS_PATH} homeTarget="COLLECTIONS" className="underline">
          Ver todas as coleções
        </HomeLink>
      </p>
    </>
  );
}
