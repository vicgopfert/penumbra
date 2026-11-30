import type { Recommendation } from '@indie/contracts';
import { UpcomingBadge } from '@/features/games/upcoming-badge';
import { LowKnownBadge } from './low-known-badge';

// Os selos dos cartões, abaixo da capa, nas fileiras que não mostram o cartão inteiro.
export function RecommendationCaption({ game, lowKnown }: Recommendation) {
  return (
    <>
      <UpcomingBadge releaseStatus={game.releaseStatus} />
      {lowKnown && <LowKnownBadge />}
    </>
  );
}
