import { Eclipse } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// A pérola escondida (B-109): o jogo pouco conhecido com análises muito positivas. Luar, com o
// eclipse. labelClassName deixa esconder o texto (só o ícone, com o texto no title e no leitor de
// tela).
export function GemBadge({
  className,
  labelClassName,
}: {
  className?: string;
  labelClassName?: string;
}) {
  return (
    <Badge tone="moon" className={className} title="Pérola escondida">
      <Eclipse aria-hidden />
      <span className={labelClassName}>Pérola escondida</span>
    </Badge>
  );
}
