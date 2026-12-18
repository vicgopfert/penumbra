import type { Recommendation } from '@indie/contracts';
import { GameCard } from '@/features/games/game-card';
import { GemBadge } from './gem-badge';
import { ReasonTerms } from './reason-terms';

export function RecommendationCard({ recommendation }: { recommendation: Recommendation }) {
  const { game, reason, gem } = recommendation;
  return (
    <GameCard game={game} badges={gem && <GemBadge />}>
      {reason && <ReasonTerms reason={reason} />}
    </GameCard>
  );
}
