import type { FeatureLabel, GameDetail } from '@indie/contracts';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { CATALOG_PATH } from '@/features/catalog/search-params';
import { collectionHref } from '@/features/collections/paths';
import { GameLibraryControls } from '@/features/library/game-library-controls';
import { ExitLink } from './exit-link';
import { externalLink } from './external-link';
import { GameCover } from './game-cover';
import { ArtworkBand, GameGallery, GameVideos } from './game-media';
import {
  companyNames,
  countrySource,
  languageSupport,
  NOT_INFORMED,
  portugueseSupport,
  tagAttribution,
} from './game-facts';
import { releaseLabel } from './release-label';
import { SteamReviewsLine } from './steam-reviews';
import { UpcomingBadge } from './upcoming-badge';
import { WhereToPlay } from './where-to-play';

const catalogFilteredBy = (param: string, value: string) =>
  `${CATALOG_PATH}?${new URLSearchParams({ [param]: value }).toString()}`;

export function GameDetails({ game }: { game: GameDetail }) {
  return (
    <>
      {game.media.artwork && <ArtworkBand artwork={game.media.artwork} />}
      <article className="flex flex-col gap-8 md:flex-row md:items-start">
        <GameCover name={game.name} coverImageId={game.coverImageId} size="big" preload />
        <div className="min-w-0 flex-1 space-y-6">
          <header className="space-y-2">
            <h1 className="title-1">{game.name}</h1>
            <UpcomingBadge releaseStatus={game.releaseStatus} />
            <p className="text-sm text-muted-foreground">{releaseLabel(game)}</p>
            <SteamReviewsLine reviews={game.steamReviews} steamAppId={game.steamAppId} />
          </header>

          {game.officialUrl ? (
            <Button asChild>
              <ExitLink href={game.officialUrl} event={{ game: game.slug, exit: 'OFFICIAL_SITE' }}>
                Página oficial
              </ExitLink>
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">Link oficial não informado</p>
          )}

          <WhereToPlay slug={game.slug} platforms={game.platforms} stores={game.stores} />

          <GameLibraryControls slug={game.slug} />

          <section aria-labelledby="game-summary" className="space-y-2">
            <h2 id="game-summary" className="font-medium">
              Resumo
            </h2>
            <p className="measure whitespace-pre-line">{game.summary}</p>
          </section>

          <GameVideos media={game.media} />
          <GameGallery name={game.name} screenshots={game.media.screenshots} />

          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
            <Fact term="Gêneros">
              <FeatureLinks param="genre" features={game.genres} />
            </Fact>
            <Fact term="Temas">
              <FeatureLinks param="theme" features={game.themes} />
            </Fact>
            <Fact term="Etiquetas">
              <FeatureLinks param="tag" features={game.tags} />
              <TagSource game={game} />
            </Fact>
            {game.collections.length > 0 && (
              <Fact term="Coleções">
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {game.collections.map(({ slug, name }) => (
                    <li key={slug}>
                      <Link href={collectionHref(slug)} className="underline">
                        {name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Fact>
            )}
            <Fact term="Desenvolvimento">{companyNames(game.developers)}</Fact>
            <Fact term="Publicação">{companyNames(game.publishers)}</Fact>
            <Fact term="País do estúdio">
              {game.studioCountry ? (
                <>
                  <Link
                    href={catalogFilteredBy('country', game.studioCountry.code)}
                    className="underline"
                  >
                    {game.studioCountry.name}
                  </Link>{' '}
                  <span className="text-sm text-muted-foreground">
                    ({countrySource(game.studioCountry)})
                  </span>
                </>
              ) : (
                NOT_INFORMED
              )}
            </Fact>
            <Fact term="Português">
              {portugueseSupport(game.languages).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </Fact>
          </dl>

          {game.languages.length > 0 && (
            <details>
              <summary className="cursor-pointer text-sm font-medium">
                Todos os idiomas ({game.languages.length})
              </summary>
              <ul className="mt-2 space-y-1 text-sm">
                {game.languages.map((language) => (
                  <li key={language.locale}>{languageSupport(language)}</li>
                ))}
              </ul>
            </details>
          )}

          <p className="text-sm text-muted-foreground">
            Dados do{' '}
            <a
              href={`https://www.igdb.com/games/${game.slug}`}
              {...externalLink}
              className="underline"
            >
              IGDB
            </a>
            .
          </p>
        </div>
      </article>
    </>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="font-medium">{term}</dt>
      <dd>{children}</dd>
    </>
  );
}

function TagSource({ game }: { game: GameDetail }) {
  const attribution = tagAttribution(game);
  if (!attribution) return null;
  return (
    <p className="mt-1 text-sm text-muted-foreground">
      {attribution.href ? (
        <a href={attribution.href} {...externalLink} className="underline">
          {attribution.text}
        </a>
      ) : (
        attribution.text
      )}
    </p>
  );
}

function FeatureLinks({ param, features }: { param: string; features: FeatureLabel[] }) {
  if (features.length === 0) return NOT_INFORMED;
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1">
      {features.map(({ slug, name }) => (
        <li key={slug}>
          <Link href={catalogFilteredBy(param, slug)} className="underline">
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
