import type { GameSummary } from '@indie/contracts';
import { CalendarDays, Shapes } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { COVER_FRAME, CoverGlow } from './cover-light';
import { GameCover } from './game-cover';
import { releaseLabel } from './release-label';
import { UpcomingBadge } from './upcoming-badge';

// A capa acende no hover dela e no foco por teclado do nome, para quem navega pelo Tab ver o mesmo
// sinal.
const LIFT =
  'motion-safe:group-hover/cover:-translate-y-1 motion-safe:group-has-[[data-card-name]:focus-visible]/card:-translate-y-1';
const GLOW =
  'group-hover/cover:opacity-100 group-has-[[data-card-name]:focus-visible]/card:opacity-100';

// A variante Linha: painel com a capa à esquerda, o nome com os selos, a data e os gêneros; o
// motivo e as ações (notas, listas) chegam como filhos, no fim do painel. Alinhada pelo topo, para
// a capa manter a proporção quando o texto é mais alto que ela. A capa é um segundo link para a
// ficha, fora do Tab e do leitor de tela: o link de verdade é o do nome.
// linked: o jogo que saiu do catálogo não tem ficha, e nem o nome nem a capa têm link.
export function GameCard({
  game,
  linked = true,
  headingLevel: Heading = 'h2',
  titleId,
  badges,
  children,
}: {
  game: GameSummary;
  linked?: boolean;
  headingLevel?: 'h2' | 'h3';
  titleId?: string;
  badges?: ReactNode;
  children?: ReactNode;
}) {
  const href = `/jogos/${game.slug}`;
  const cover = <GameCover name={game.name} coverImageId={game.coverImageId} size="small" />;
  return (
    <article className="group/card flex h-full items-start gap-4 rounded-lg bg-umbra-850 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
      {linked ? (
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="group/cover shrink-0 rounded-md"
        >
          <div className={cn(COVER_FRAME, LIFT)}>
            <CoverGlow glowOn={GLOW} />
            <div className="relative">{cover}</div>
          </div>
        </Link>
      ) : (
        cover
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <Heading id={titleId} className="text-lg leading-snug font-semibold">
            {linked ? (
              <Link
                href={href}
                data-card-name=""
                className="transition-colors duration-100 hover:text-lume-bright"
              >
                {game.name}
              </Link>
            ) : (
              game.name
            )}
          </Heading>
          <UpcomingBadge releaseStatus={game.releaseStatus} />
          {badges}
        </div>
        <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-sm text-ash">
          <p className="inline-flex items-center gap-1.5 tabular-nums">
            <CalendarDays aria-hidden className="size-3.5 shrink-0" />
            {releaseLabel(game)}
          </p>
          {game.genres.length > 0 && (
            <p className="inline-flex items-center gap-1.5">
              <Shapes aria-hidden className="size-3.5 shrink-0" />
              {game.genres.map(({ name }) => name).join(' · ')}
            </p>
          )}
        </div>
        {children}
      </div>
    </article>
  );
}
