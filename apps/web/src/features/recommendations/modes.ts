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

// O efeito do Fora do óbvio na página: os jogos marcados ficariam fora da lista montada só pelo
// gosto. As pérolas escondidas (B-109) são as que levam o selo, para o número ser conferível na
// tela.
export function lowKnownEffect(marked: number, total: number, gems: number) {
  if (marked === 0) return 'Nesta página, nenhum jogo entrou por ser pouco conhecido.';
  if (marked === 1) {
    const game = total === 1 ? 'Este jogo' : `1 destes ${total} jogos`;
    const entered = `${game} entrou por ser pouco conhecido: só pelo seu gosto, ficaria de fora.`;
    return gems === 0 ? entered : `${entered} Ele é pérola escondida.`;
  }
  const entered = `${marked} destes ${total} jogos entraram por serem pouco conhecidos: só pelo seu gosto, ficariam de fora.`;
  if (gems === 0) return entered;
  const pearls = gems === 1 ? '1 deles é pérola escondida' : `${gems} deles são pérolas escondidas`;
  return `${entered} ${pearls}.`;
}
