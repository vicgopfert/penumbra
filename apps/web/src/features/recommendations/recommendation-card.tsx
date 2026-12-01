import type { Recommendation } from '@indie/contracts';
import { GameCard } from '@/features/games/game-card';
import { LowKnownBadge } from './low-known-badge';
import { ReasonTerms } from './reason-terms';

export function RecommendationCard({ recommendation }: { recommendation: Recommendation }) {
  const { game, reason, lowKnown } = recommendation;
  return (
    <GameCard game={game} badges={lowKnown && <LowKnownBadge />}>
      {reason && <ReasonTerms reason={reason} />}
    </GameCard>
  );
}
