import type { GameSummary } from '@indie/contracts';
import { SunDim, Sunrise } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// O que está chegando à luz: âmbar, com o sol nascendo. O que já se joga, mas não está pronto:
// neutro, com o sol fraco. labelClassName deixa esconder o texto (só o ícone, com o texto no title
// e no leitor de tela).
const BADGES = {
  UPCOMING: { label: 'Em breve', tone: 'lume', Icon: Sunrise },
  EARLY_ACCESS: { label: 'Acesso antecipado', tone: 'neutral', Icon: SunDim },
} as const;

export function ReleaseBadge({
  releaseStatus,
  className,
  labelClassName,
}: Pick<GameSummary, 'releaseStatus'> & { className?: string; labelClassName?: string }) {
  if (releaseStatus === 'RELEASED') return null;
  const { label, tone, Icon } = BADGES[releaseStatus];
  return (
    <Badge tone={tone} className={className} title={label}>
      <Icon aria-hidden />
      <span className={labelClassName}>{label}</span>
    </Badge>
  );
}

export const hasReleaseBadge = ({ releaseStatus }: Pick<GameSummary, 'releaseStatus'>) =>
  releaseStatus !== 'RELEASED';

export const releaseBadgeLabel = ({ releaseStatus }: Pick<GameSummary, 'releaseStatus'>) =>
  releaseStatus === 'RELEASED' ? null : BADGES[releaseStatus].label;
