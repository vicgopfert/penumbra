import type { GameSummary } from '@indie/contracts';
import { Sunrise } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// O que está chegando à luz: âmbar, com o sol nascendo. labelClassName deixa esconder o texto (só
// o ícone, com o texto no title e no leitor de tela).
export function UpcomingBadge({
  releaseStatus,
  className,
  labelClassName,
}: Pick<GameSummary, 'releaseStatus'> & { className?: string; labelClassName?: string }) {
  if (releaseStatus !== 'UPCOMING') return null;
  return (
    <Badge tone="lume" className={className} title="Em breve">
      <Sunrise aria-hidden />
      <span className={labelClassName}>Em breve</span>
    </Badge>
  );
}
