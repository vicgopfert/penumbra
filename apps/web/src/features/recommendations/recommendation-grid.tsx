import type { Recommendation } from '@indie/contracts';
import { GAME_SLUG_ATTRIBUTE } from '@/features/metrics/game-slug-attribute';
import { cn } from '@/lib/utils';
import { RecommendationCard } from './recommendation-card';

// Duas colunas a partir das telas médias, uma no celular, para as 20 da página; o "ver mais" ajusta
// o intervalo e põe 3 colunas a partir de 1680 px.
export function RecommendationGrid({
  items,
  className,
}: {
  items: readonly Recommendation[];
  className?: string;
}) {
  return (
    <ul className={cn('grid gap-6 md:grid-cols-2', className)}>
      {items.map((recommendation) => (
        <li key={recommendation.game.slug} {...{ [GAME_SLUG_ATTRIBUTE]: recommendation.game.slug }}>
          <RecommendationCard recommendation={recommendation} />
        </li>
      ))}
    </ul>
  );
}
