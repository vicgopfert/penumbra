import { Eclipse } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// O que está fora do holofote: luar, com o eclipse.
export function LowKnownBadge() {
  return (
    <Badge tone="moon">
      <Eclipse aria-hidden />
      Pouco conhecido
    </Badge>
  );
}
