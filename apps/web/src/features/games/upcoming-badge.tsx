import type { GameSummary } from '@indie/contracts';
import { Sunrise } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// O que está chegando à luz: âmbar, com o sol nascendo.
export function UpcomingBadge({
  releaseStatus,
  className,
}: Pick<GameSummary, 'releaseStatus'> & { className?: string }) {
  if (releaseStatus !== 'UPCOMING') return null;
  return (
    <Badge tone="lume" className={className}>
      <Sunrise aria-hidden />
      Em breve
    </Badge>
  );
}
