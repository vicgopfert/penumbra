import type { GameSummary } from '@indie/contracts';
import { Sunrise } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// O que está chegando à luz: âmbar, com o sol nascendo.
export function UpcomingBadge({ releaseStatus }: Pick<GameSummary, 'releaseStatus'>) {
  if (releaseStatus !== 'UPCOMING') return null;
  return (
    <Badge tone="lume">
      <Sunrise aria-hidden />
      Em breve
    </Badge>
  );
}
