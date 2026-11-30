import type { SimilarGame } from '@indie/contracts';
import { UpcomingBadge } from './upcoming-badge';

export function SimilarGameCaption({ game, reason }: SimilarGame) {
  return (
    <>
      <UpcomingBadge releaseStatus={game.releaseStatus} />
      {reason && (
        <p className="text-xs text-muted-foreground">
          Em comum: {reason.features.map(({ name }) => name).join(', ')}
        </p>
      )}
    </>
  );
}
