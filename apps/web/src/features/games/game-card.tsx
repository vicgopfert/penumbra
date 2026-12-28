import type { GameSummary } from '@indie/contracts';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CARD_NAME_ATTRIBUTE, CardCoverLink } from './cover-light';
import { GameCover } from './game-cover';
import { GameMeta } from './game-meta';
import { igdbImageUrl } from '@/lib/igdb';
import { cn } from '@/lib/utils';
import { ReleaseBadge } from './release-badge';

// A variante Linha: painel com a capa à esquerda, o nome com os selos, a data e os gêneros; o
// motivo e as ações (notas, listas) chegam como filhos, no fim do painel. Alinhada pelo topo, para
// a capa manter a proporção quando o texto é mais alto que ela.
// linked: o jogo que saiu do catálogo não tem ficha, e nem o nome nem a capa têm link. footer: as
// ações das recomendações (B-107), numa fileira na largura do painel, no pé dele. ambient: a própria
// capa, ampliada e desfocada, vira a luz do painel, como no Destaque; usado nas recomendações.
export function GameCard({
  game,
  linked = true,
  headingLevel: Heading = 'h2',
  titleId,
  badges,
  footer,
  ambient = false,
  children,
}: {
  game: GameSummary;
  linked?: boolean;
  headingLevel?: 'h2' | 'h3';
  titleId?: string;
  badges?: ReactNode;
  footer?: ReactNode;
  ambient?: boolean;
  children?: ReactNode;
}) {
  const href = `/jogos/${game.slug}`;
  const cover = <GameCover name={game.name} coverImageId={game.coverImageId} size="small" />;
  const body = (
    <>
      {linked ? <CardCoverLink href={href}>{cover}</CardCoverLink> : cover}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <Heading id={titleId} className="text-lg leading-snug font-semibold">
            {linked ? (
              <Link
                href={href}
                {...{ [CARD_NAME_ATTRIBUTE]: '' }}
                className="transition-colors duration-100 hover:text-lume-bright"
              >
                {game.name}
              </Link>
            ) : (
              game.name
            )}
          </Heading>
          <ReleaseBadge releaseStatus={game.releaseStatus} />
          {badges}
        </div>
        <GameMeta game={game} className={ambient ? 'text-mist' : 'text-ash'} />
        {children}
      </div>
    </>
  );
  const panel = ambient
    ? 'group/card relative isolate h-full overflow-hidden rounded-xl bg-umbra-850 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.07),inset_0_0_0_1px_rgb(255_255_255/0.06)] transition-shadow duration-240 ease-standard can-hover:hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.07),inset_0_0_0_1px_rgb(255_181_71/0.28),0_24px_60px_-24px_rgb(255_181_71/0.35)]'
    : 'group/card h-full rounded-lg bg-umbra-800 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),inset_0_0_0_1px_rgb(52_52_74/0.55)]';
  const light = ambient && <AmbientCover coverImageId={game.coverImageId} />;

  if (!footer)
    return (
      <article className={cn(panel, 'flex items-start gap-4')}>
        {light}
        {body}
      </article>
    );
  return (
    <article className={cn(panel, 'flex flex-col gap-3')}>
      {light}
      <div className="flex flex-1 items-start gap-4">{body}</div>
      {footer}
    </article>
  );
}

// A capa a 50%, ampliada e desfocada, com a saturação dobrada para a cor do jogo aparecer. O véu de
// umbra-900 fica em 50% atrás da capa e chega a 80% antes do texto e do pé do card: mesmo com uma
// capa toda branca, sob o texto o fundo não passa de 38/255 em nenhum canal, como no Destaque.
function AmbientCover({ coverImageId }: { coverImageId: string | null }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10">
      {coverImageId ? (
        <Image
          src={igdbImageUrl(coverImageId, 'cover_small_2x')}
          alt=""
          fill
          unoptimized
          className="scale-150 object-cover opacity-50 blur-2xl saturate-200"
        />
      ) : (
        <div className="size-full bg-[radial-gradient(80%_120%_at_10%_0%,rgb(255_181_71/0.10),transparent)]" />
      )}
      <div className="absolute inset-0 bg-[radial-gradient(9rem_11rem_at_4rem_5.25rem,rgb(13_13_20/0.5),rgb(13_13_20/0.8)_45%)]" />
    </div>
  );
}
