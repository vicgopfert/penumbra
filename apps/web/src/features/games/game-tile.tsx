import type { GameSummary } from '@indie/contracts';
import { CalendarDays, Lightbulb, Shapes } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useId } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { GemBadge } from '@/features/recommendations/gem-badge';
import { joinNames } from '@/features/recommendations/reason-text';
import { cn } from '@/lib/utils';
import { COVER_FRAME, CoverGlow } from './cover-light';
import { GameCover } from './game-cover';
import { hasReleaseBadge, ReleaseBadge } from './release-badge';
import { releaseLabel } from './release-label';

// Com ponteiro, a faixa sobe sobre a base da capa no hover e no foco, no fundo de umbra-950 a 88%
// ou mais sob o texto; no toque, o motivo é uma linha abaixo do ano, sempre visível. relative põe a
// faixa na camada da capa, que é posicionada, para ela ficar por cima mesmo sem o deslocamento
// (com menos movimento).
const RAISED_BAND = cn(
  'can-hover:relative can-hover:pointer-events-none can-hover:col-start-1 can-hover:row-start-1 can-hover:mt-0 can-hover:mb-1.5 can-hover:self-end can-hover:rounded-b-md can-hover:px-3 can-hover:pt-10 can-hover:pb-3',
  'can-hover:bg-[linear-gradient(to_top,rgb(8_8_13/0.92),rgb(8_8_13/0.88)_calc(100%-2.5rem),transparent)] can-hover:text-light',
  'can-hover:opacity-0 can-hover:transition-[opacity,translate] can-hover:duration-160 can-hover:ease-standard can-hover:group-hover:opacity-100 can-hover:group-focus-visible:opacity-100 can-hover:group-hover/tile:opacity-100',
  'can-hover:motion-safe:translate-y-0.5 can-hover:motion-safe:group-hover:-translate-y-1 can-hover:motion-safe:group-focus-visible:-translate-y-1 can-hover:motion-safe:group-hover/tile:-translate-y-1',
);

// A capa acende no hover e no foco do link inteiro; com as ações (B-107), também no hover do botão
// do menu e com o menu aberto (group/tile).
const LIFT =
  'motion-safe:group-hover:-translate-y-1 motion-safe:group-focus-visible:-translate-y-1 motion-safe:group-hover/tile:-translate-y-1 motion-safe:group-has-[[data-state=open]]/tile:-translate-y-1';
const GLOW =
  'group-hover:opacity-100 group-focus-visible:opacity-100 group-hover/tile:opacity-100 group-has-[[data-state=open]]/tile:opacity-100';

// Em capa estreita, o selo se ajusta pela largura da capa (@container), e não da tela, para valer
// em qualquer fileira ou grade. Abaixo de 112 px, fica só o ícone, num círculo de 24 px com o mesmo
// fundo e a mesma cor (o texto vai no title e continua na descrição do link). De 112 px até a largura
// em que cabe numa linha (o selo mais 16 px de folga: 106,7 px para "Em breve", 148,4 px para "Pérola
// escondida", 158 px para "Acesso antecipado"), quebra em duas linhas e troca a pílula por
// rounded-md.
const ICON_ONLY =
  '@max-[112px]:size-6 @max-[112px]:min-h-0 @max-[112px]:justify-center @max-[112px]:gap-0 @max-[112px]:rounded-full @max-[112px]:p-0';
const ICON_ONLY_LABEL = '@max-[112px]:sr-only';
const UPCOMING_WRAP = cn(
  'max-w-full @max-[106.7px]:h-auto @max-[106.7px]:min-h-6 @max-[106.7px]:rounded-md @max-[106.7px]:py-1 @max-[106.7px]:leading-tight @max-[106.7px]:whitespace-normal',
  ICON_ONLY,
);
const EARLY_ACCESS_WRAP = cn(
  'max-w-full @max-[158px]:h-auto @max-[158px]:min-h-6 @max-[158px]:rounded-md @max-[158px]:py-1 @max-[158px]:leading-tight @max-[158px]:whitespace-normal',
  ICON_ONLY,
);
const RELEASE_WRAP = { UPCOMING: UPCOMING_WRAP, EARLY_ACCESS: EARLY_ACCESS_WRAP, RELEASED: '' };
const GEM_WRAP = cn(
  'max-w-full @max-[148.4px]:h-auto @max-[148.4px]:min-h-6 @max-[148.4px]:rounded-md @max-[148.4px]:py-1 @max-[148.4px]:leading-tight @max-[148.4px]:whitespace-normal',
  ICON_ONLY,
);

// Com o menu de ações no canto (B-107), os selos ganham 40 px a menos: só o ícone abaixo de 176 px,
// e as larguras em que cabem numa linha sobem 40 px ("Em breve" sempre cabe acima de 176 px).
const ACTIONS_ICON_ONLY =
  '@max-[176px]:size-6 @max-[176px]:min-h-0 @max-[176px]:justify-center @max-[176px]:gap-0 @max-[176px]:rounded-full @max-[176px]:p-0';
const ACTIONS_ICON_ONLY_LABEL = '@max-[176px]:sr-only';
const ACTIONS_RELEASE_WRAP = {
  UPCOMING: cn('max-w-full', ACTIONS_ICON_ONLY),
  EARLY_ACCESS: cn(
    'max-w-full @max-[198px]:h-auto @max-[198px]:min-h-6 @max-[198px]:rounded-md @max-[198px]:py-1 @max-[198px]:leading-tight @max-[198px]:whitespace-normal',
    ACTIONS_ICON_ONLY,
  ),
  RELEASED: '',
};
const ACTIONS_GEM_WRAP = cn(
  'max-w-full @max-[188.4px]:h-auto @max-[188.4px]:min-h-6 @max-[188.4px]:rounded-md @max-[188.4px]:py-1 @max-[188.4px]:leading-tight @max-[188.4px]:whitespace-normal',
  ACTIONS_ICON_ONLY,
);

// O motivo da Capa: "Em comum" nos jogos semelhantes, com os termos em até 3 linhas na faixa; nas
// recomendações (B-106), "Parecido com" os jogos curtidos ou "Recomendado por" os atributos: o
// rótulo numa linha e os termos numa só abaixo, cortada com reticências, no toque e na faixa, para
// as capas com e sem âncora terem a mesma altura (o texto inteiro continua na descrição do link).
export interface TileReason {
  kind: 'common' | 'anchors' | 'features';
  terms: readonly string[];
}

const REASON_LEADS = {
  common: 'Em comum',
  anchors: 'Parecido com',
  features: 'Recomendado por',
} as const;

// A variante Capa: o link inteiro tem o nome do jogo como nome acessível, e o ano, o gênero, os
// selos e o motivo entram como descrição. lit deixa a capa acesa em repouso (o destaque do "Para
// você" da página inicial); release troca o ano e o gênero pela data de lançamento num chip ("Em
// breve" das recomendações); textClassName ajusta a largura do nome e do ano numa capa estreita, e metaClassName, só a do ano.
// actions: o menu de ações das recomendações (B-107), fora do link, no canto da capa.
export function GameTile({
  game,
  reason,
  gem = false,
  badges = true,
  eager = false,
  lit = false,
  release = false,
  textClassName,
  metaClassName,
  actions,
}: {
  game: GameSummary;
  reason?: TileReason | undefined;
  gem?: boolean | undefined;
  badges?: boolean;
  eager?: boolean;
  lit?: boolean;
  release?: boolean;
  textClassName?: string | undefined;
  metaClassName?: string | undefined;
  actions?: ReactNode;
}) {
  const id = useId();
  const meta = release
    ? releaseLabel(game)
    : [game.firstReleaseDate?.slice(0, 4), game.genres[0]?.name].filter(Boolean).join(' · ');
  // Com a data no chip, o selo "Em breve" repetiria a informação.
  const releaseBadge = badges && !release && hasReleaseBadge(game);
  const showGem = badges && gem;
  const hasBadges = releaseBadge || showGem;
  const hasReason = !!reason && reason.terms.length > 0;
  const describedBy = [
    meta && `${id}-meta`,
    hasBadges && `${id}-badges`,
    hasReason && `${id}-reason`,
  ]
    .filter(Boolean)
    .join(' ');

  const withActions = actions !== undefined;
  const iconOnlyLabel = withActions ? ACTIONS_ICON_ONLY_LABEL : ICON_ONLY_LABEL;

  const link = (
    <Link
      href={`/jogos/${game.slug}`}
      aria-label={game.name}
      aria-describedby={describedBy || undefined}
      className="group grid grid-cols-1 gap-y-1 rounded-md"
    >
      <div className={cn(COVER_FRAME, '@container col-start-1 row-start-1 mb-1.5', LIFT)}>
        <CoverGlow glowOn={cn(lit && 'opacity-80', GLOW)} />
        <div className="relative overflow-hidden rounded-md">
          <GameCover name={game.name} coverImageId={game.coverImageId} size="fluid" eager={eager} />
          {game.coverImageId && (
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgb(8_8_13/0.75))]"
            />
          )}
        </div>
        {hasBadges && (
          <span
            id={`${id}-badges`}
            className={cn(
              'absolute top-2 right-2 left-2 flex flex-col items-start gap-1',
              withActions && 'right-12',
            )}
          >
            {releaseBadge && (
              <ReleaseBadge
                releaseStatus={game.releaseStatus}
                className={(withActions ? ACTIONS_RELEASE_WRAP : RELEASE_WRAP)[game.releaseStatus]}
                labelClassName={iconOnlyLabel}
              />
            )}{' '}
            {showGem && (
              <GemBadge
                className={withActions ? ACTIONS_GEM_WRAP : GEM_WRAP}
                labelClassName={iconOnlyLabel}
              />
            )}
          </span>
        )}
      </div>
      <span
        className={cn('line-clamp-2 text-sm leading-snug font-semibold text-light', textClassName)}
      >
        {game.name}
      </span>
      {meta && release && (
        <span
          id={`${id}-meta`}
          className="mt-0.5 inline-flex min-h-6 items-center gap-1.25 justify-self-start rounded-xl bg-lume-tint px-2.25 py-1 text-xs leading-tight font-semibold text-lume-bright tabular-nums"
        >
          <CalendarDays aria-hidden className="size-3.25 shrink-0" />
          {meta}
        </span>
      )}
      {meta && !release && (
        <span
          id={`${id}-meta`}
          className={cn('text-xs text-ash tabular-nums', textClassName, metaClassName)}
        >
          {meta}
        </span>
      )}
      {hasReason && reason.kind === 'common' && (
        <span
          id={`${id}-reason`}
          className={cn('mt-1 text-xs leading-snug text-mist', RAISED_BAND)}
        >
          <span className="inline-flex items-center gap-1 font-semibold text-lume-bright can-hover:flex can-hover:gap-1.5">
            <Lightbulb aria-hidden className="size-3.5 shrink-0" />
            <span>
              {REASON_LEADS.common}
              <span className="can-hover:sr-only">:</span>
            </span>
          </span>{' '}
          <span className="can-hover:mt-1 can-hover:line-clamp-3">{reason.terms.join(', ')}</span>
        </span>
      )}
      {hasReason && reason.kind !== 'common' && (
        <span
          id={`${id}-reason`}
          className={cn('mt-1 block min-w-0 text-xs leading-snug text-mist', RAISED_BAND)}
        >
          <span className="flex items-center gap-1 font-semibold text-lume-bright can-hover:gap-1.5">
            <Lightbulb aria-hidden className="size-3.5 shrink-0" />
            {REASON_LEADS[reason.kind]}
          </span>{' '}
          <span className="mt-0.5 block truncate can-hover:mt-1">{joinNames(reason.terms)}</span>
        </span>
      )}
      {!hasReason && game.genres.length > 0 && (
        <span
          aria-hidden="true"
          className={cn(
            'hidden text-xs leading-snug can-hover:flex can-hover:gap-1.5',
            RAISED_BAND,
          )}
        >
          <Shapes className="mt-px size-3.5 shrink-0 text-lume-bright" />
          <span className="line-clamp-2">{game.genres.map(({ name }) => name).join(' · ')}</span>
        </span>
      )}
    </Link>
  );

  if (!withActions) return link;
  return (
    <div className="group/tile relative">
      {link}
      {actions}
    </div>
  );
}

// No formato da Capa: capa em 264:374, nome e ano.
export function GameTileSkeleton() {
  return (
    <div className="grid gap-y-1">
      <Skeleton className="mb-1.5 aspect-264/374 w-full" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-3 w-1/2" />
    </div>
  );
}
