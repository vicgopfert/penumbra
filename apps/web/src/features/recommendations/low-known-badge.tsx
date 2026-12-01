import { Eclipse } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// O que está fora do holofote: luar, com o eclipse.
export function LowKnownBadge({ className }: { className?: string }) {
  return (
    <Badge tone="moon" className={className}>
      <Eclipse aria-hidden />
      Pouco conhecido
    </Badge>
  );
}
