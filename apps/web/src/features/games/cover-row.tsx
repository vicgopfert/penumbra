import type { GameSummary, RecommendationReason } from '@indie/contracts';
import { GAME_SLUG_ATTRIBUTE } from '@/features/metrics/game-slug-attribute';
import { cn } from '@/lib/utils';
import { GameTile } from './game-tile';

// Em tela larga, cada capa para em 18 rem e a fileira fica alinhada à esquerda.
const COLUMNS = {
  5: 'sm:grid-cols-[repeat(5,minmax(0,18rem))]',
  6: 'sm:grid-cols-[repeat(6,minmax(0,18rem))]',
} as const;

type CoverRowItem = {
  game: GameSummary;
  reason?: RecommendationReason | null;
  gem?: boolean;
};

// Abaixo de 640 px, a fileira rola na horizontal até a borda da tela, com a terceira capa cortada
// para mostrar que continua; a partir daí, é uma grade de N colunas. showReason mostra o "Em comum"
// e showBadges os selos de cada item.
export function CoverRow({
  items,
  columns = 5,
  showReason = false,
  showBadges = false,
}: {
  items: readonly CoverRowItem[];
  columns?: keyof typeof COLUMNS;
  showReason?: boolean;
  showBadges?: boolean;
}) {
  return (
    <ul
      className={cn(
        '-mx-gutter flex snap-x snap-mandatory scroll-px-gutter gap-3 overflow-x-auto px-gutter pt-1 pb-3',
        'sm:mx-0 sm:grid sm:gap-4 sm:overflow-visible sm:p-0 lg:gap-5',
        COLUMNS[columns],
      )}
    >
      {items.map(({ game, reason, gem }) => (
        <li
          key={game.slug}
          {...{ [GAME_SLUG_ATTRIBUTE]: game.slug }}
          className="w-[40%] shrink-0 snap-start sm:w-auto"
        >
          <GameTile
            game={game}
            reason={
              showReason && reason
                ? { kind: 'common', terms: reason.features.map(({ name }) => name) }
                : undefined
            }
            gem={gem}
            badges={showBadges}
          />
        </li>
      ))}
    </ul>
  );
}
