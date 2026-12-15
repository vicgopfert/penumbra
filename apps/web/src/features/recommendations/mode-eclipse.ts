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

// O nível de luz de cada modo, no dial das recomendações (B-140). shadowShift leva o disco de
// sombra da posição do anel (36, 28) à da cobertura do modo, para o eclipse grande deslizar.
export const MODE_LIGHT: Record<
  DiscoveryMode,
  { level: string; position: number; shadowShift: readonly [number, number] }
> = {
  POPULAR: { level: 'Luz plena', position: 0, shadowShift: [28, -16] },
  BALANCED: { level: 'Meia-luz', position: 1, shadowShift: [14, -8] },
  DISCOVERY: { level: 'Penumbra', position: 2, shadowShift: [0, 0] },
};
