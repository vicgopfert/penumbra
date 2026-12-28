import type { Recommendation, RecommendationListKind } from '@indie/contracts';
import { GAME_SLUG_ATTRIBUTE } from '@/features/metrics/game-slug-attribute';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ActionableCard } from './actionable';
import { RecommendationCard } from './recommendation-card';

// Duas colunas a partir das telas médias, uma no celular, para as 20 da página; o "ver mais" ajusta
// o intervalo e as colunas. actions: a lista dos cartões com as ações do "ver mais" (B-107); a
// prévia do "experimentar" fica sem elas. end: um card depois do último, só nas larguras de 3
// colunas, onde as 20 da página deixam um lugar vazio.
export function RecommendationGrid({
  items,
  actions,
  className,
  end,
}: {
  items: readonly Recommendation[];
  actions?: RecommendationListKind;
  className?: string;
  end?: ReactNode;
}) {
  return (
    <ul className={cn('grid gap-6 md:grid-cols-2', className)}>
      {items.map((recommendation) => (
        <li key={recommendation.game.slug} {...{ [GAME_SLUG_ATTRIBUTE]: recommendation.game.slug }}>
          {actions ? (
            <ActionableCard recommendation={recommendation} list={actions} />
          ) : (
            <RecommendationCard recommendation={recommendation} />
          )}
        </li>
      ))}
      {end && <li className="hidden min-[105rem]:block min-[120.0625rem]:hidden">{end}</li>}
    </ul>
  );
}
