import type { Recommendation } from '@indie/contracts';
import Image from 'next/image';
import Link from 'next/link';
import { CARD_NAME_ATTRIBUTE, CardCoverLink } from '@/features/games/cover-light';
import { GameCover } from '@/features/games/game-cover';
import { GameMeta } from '@/features/games/game-meta';
import { hasReleaseBadge, ReleaseBadge } from '@/features/games/release-badge';
import { igdbImageUrl } from '@/lib/igdb';
import { LowKnownBadge } from './low-known-badge';
import { ReasonTerms } from './reason-terms';

// A variante Destaque, para o primeiro jogo de "Para você": a própria capa, ampliada e desfocada,
// vira a luz ambiente do painel. A capa fica a 50%, e o véu de umbra-900 vai de 55% atrás da capa a
// 80% onde o texto começa (--text-start: padding, capa e intervalo de cada largura). Sob o texto,
// mesmo com uma capa toda branca, o fundo não passa de 38/255 em nenhum canal, e o texto mais
// escuro (ash) fica acima de 4,5:1. A imagem do fundo é a pequena, que é leve e já chega suave.
export function FeaturedGameCard({
  recommendation: { game, reason, lowKnown },
  headingLevel: Heading = 'h3',
}: {
  recommendation: Recommendation;
  headingLevel?: 'h2' | 'h3';
}) {
  const href = `/jogos/${game.slug}`;
  const releaseBadge = hasReleaseBadge(game);
  return (
    <article className="group/card relative isolate flex items-start gap-4 overflow-hidden rounded-xl bg-umbra-850 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)] sm:gap-6 sm:p-6 lg:p-8">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        {game.coverImageId ? (
          <Image
            src={igdbImageUrl(game.coverImageId, 'cover_small_2x')}
            alt=""
            fill
            unoptimized
            className="scale-125 object-cover opacity-50 blur-2xl saturate-150"
          />
        ) : (
          <div className="size-full bg-[radial-gradient(80%_120%_at_10%_0%,rgb(255_181_71/0.10),transparent)]" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(13_13_20/0.55),rgb(13_13_20/0.8)_var(--text-start))] [--text-start:8rem] sm:[--text-start:12rem] lg:[--text-start:14.5rem]" />
      </div>
      <CardCoverLink href={href} className="w-24 sm:w-36 lg:w-44">
        <GameCover name={game.name} coverImageId={game.coverImageId} size="fluid" />
      </CardCoverLink>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
        {(releaseBadge || lowKnown) && (
          <div className="flex flex-wrap gap-1.5">
            <ReleaseBadge releaseStatus={game.releaseStatus} />
            {lowKnown && <LowKnownBadge />}
          </div>
        )}
        <Heading className="title-2">
          <Link
            href={href}
            {...{ [CARD_NAME_ATTRIBUTE]: '' }}
            className="transition-colors duration-100 hover:text-lume-bright"
          >
            {game.name}
          </Link>
        </Heading>
        <GameMeta game={game} className="text-mist" />
        {reason && <ReasonTerms reason={reason} />}
      </div>
    </article>
  );
}
