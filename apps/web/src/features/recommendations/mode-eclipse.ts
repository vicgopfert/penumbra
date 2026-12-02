import type { DiscoveryMode } from '@indie/contracts';
import type { EclipseCoverage } from '@/components/brand/eclipse';

// Cada modo de descoberta é um eclipse: da luz plena (Mais conhecidos) à penumbra (Fora do óbvio),
// passando pela meia-luz (Só pelo seu gosto). Ver docs/identidade-visual.md.
export const MODE_ECLIPSE: Record<
  DiscoveryMode,
  { coverage: EclipseCoverage; tone: 'lume' | 'ember' | 'moon' }
> = {
  POPULAR: { coverage: 'full', tone: 'lume' },
  BALANCED: { coverage: 'half', tone: 'ember' },
  DISCOVERY: { coverage: 'ring', tone: 'moon' },
};
