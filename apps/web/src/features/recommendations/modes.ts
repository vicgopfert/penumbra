import type { DiscoveryMode } from '@indie/contracts';

// Nomes e frases da D5 (B-113), na ordem do seletor. O "Como funciona" (B-25) usa os mesmos, para
// os textos não divergirem; a API continua com POPULAR, BALANCED e DISCOVERY.
export const DISCOVERY_MODE_TEXTS: { mode: DiscoveryMode; name: string; description: string }[] = [
  {
    mode: 'POPULAR',
    name: 'Mais conhecidos',
    description: 'Seu gosto, puxando para os jogos que mais gente conhece.',
  },
  {
    mode: 'BALANCED',
    name: 'Só pelo seu gosto',
    description: 'Só a afinidade com o seu gosto; a popularidade não conta.',
  },
  {
    mode: 'DISCOVERY',
    name: 'Fora do óbvio',
    description: 'Seu gosto, puxando para os jogos que pouca gente conhece.',
  },
];
