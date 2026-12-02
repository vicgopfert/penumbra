import { Eclipse } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// O que está fora do holofote: luar, com o eclipse. labelClassName deixa esconder o texto (só o
// ícone, com o texto no title e no leitor de tela).
export function LowKnownBadge({
  className,
  labelClassName,
}: {
  className?: string;
  labelClassName?: string;
}) {
  return (
    <Badge tone="moon" className={className} title="Pouco conhecido">
      <Eclipse aria-hidden />
      <span className={labelClassName}>Pouco conhecido</span>
    </Badge>
  );
}
