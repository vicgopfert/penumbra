import { ImageIdSchema, STAGE_BACKDROP_SCREENSHOTS } from '@indie/contracts';
import type { MediaKind } from '../../generated/prisma/client';
import type { BackdropMediaRow } from './recommendation.repository';

// O fundo do palco de cada jogo: a arte primeiro, que a ingestão já escolhe de cena (B-134), e
// depois as primeiras capturas. Os ids fora do formato ficam de fora, como na ficha.
export function backdropsBySlug(rows: readonly BackdropMediaRow[]): ReadonlyMap<string, string[]> {
  const valid = rows
    .filter((row) => ImageIdSchema.safeParse(row.externalId).success)
    .sort((a, b) => a.position - b.position);
  const ids = (slug: string, kind: MediaKind) =>
    valid.filter((row) => row.game.slug === slug && row.kind === kind).map((row) => row.externalId);
  return new Map(
    [...new Set(valid.map((row) => row.game.slug))].map((slug) => [
      slug,
      [
        ...ids(slug, 'ARTWORK').slice(0, 1),
        ...ids(slug, 'SCREENSHOT').slice(0, STAGE_BACKDROP_SCREENSHOTS),
      ],
    ]),
  );
}
