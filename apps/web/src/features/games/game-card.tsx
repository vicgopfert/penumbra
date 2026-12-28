import type { GameSummary } from '@indie/contracts';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CARD_NAME_ATTRIBUTE, CardCoverLink } from './cover-light';
import { GameCover } from './game-cover';
import { GameMeta } from './game-meta';
import { cn } from '@/lib/utils';
import { ReleaseBadge } from './release-badge';

// A variante Linha: painel com a capa à esquerda, o nome com os selos, a data e os gêneros; o
// motivo e as ações (notas, listas) chegam como filhos, no fim do painel. Alinhada pelo topo, para
// a capa manter a proporção quando o texto é mais alto que ela.
// linked: o jogo que saiu do catálogo não tem ficha, e nem o nome nem a capa têm link. footer: as
// ações das recomendações (B-107), numa fileira na largura do painel, no pé dele.
export function GameCard({
  game,
  linked = true,
  headingLevel: Heading = 'h2',
  titleId,
  badges,
  footer,
  children,
}: {
  game: GameSummary;
  linked?: boolean;
  headingLevel?: 'h2' | 'h3';
  titleId?: string;
  badges?: ReactNode;
  footer?: ReactNode;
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
        <GameMeta game={game} className="text-ash" />
        {children}
      </div>
    </>
  );
  const panel =
    'group/card h-full rounded-lg bg-umbra-850 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]';

  if (!footer) return <article className={cn(panel, 'flex items-start gap-4')}>{body}</article>;
  return (
    <article className={cn(panel, 'flex flex-col gap-3')}>
      <div className="flex flex-1 items-start gap-4">{body}</div>
      {footer}
    </article>
  );
}
