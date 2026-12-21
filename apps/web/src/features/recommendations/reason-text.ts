import type { RecommendationReason } from '@indie/contracts';
import type { TileReason } from '@/features/games/game-tile';

// Na Capa, até dois termos, para caber numa linha (B-106).
const COVER_TERMS_MAX = 2;

// "Celeste", "Celeste e Hades", "Celeste, Hades e Inside".
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
}

// A linha da Capa nas prateleiras (B-106): os jogos curtidos parecidos ("Parecido com") ou, sem
// eles, até dois atributos ("Recomendado por"). Na prateleira "Porque você gostou de <jogo>", a
// âncora repetiria o título, e a linha fica com os atributos (anchors: false).
export function coverReason(
  reason: RecommendationReason | null,
  { anchors = true }: { anchors?: boolean } = {},
): TileReason | undefined {
  if (reason === null) return undefined;
  if (anchors && reason.anchors.length > 0) {
    return { kind: 'anchors', terms: reason.anchors.map(({ name }) => name) };
  }
  return {
    kind: 'features',
    terms: reason.features.slice(0, COVER_TERMS_MAX).map(({ name }) => name),
  };
}

export const anchorsText = (reason: RecommendationReason) =>
  `Parecido com ${joinNames(reason.anchors.map(({ name }) => name))}`;

export const featuresText = (reason: RecommendationReason) =>
  `Recomendado por: ${reason.features.map(({ name }) => name).join(', ')}`;

// O motivo inteiro numa frase, para o leitor de tela: as âncoras, se houver, e os atributos.
export function reasonSentence(reason: RecommendationReason): string {
  const features = featuresText(reason);
  return reason.anchors.length > 0 ? `${anchorsText(reason)}. ${features}` : features;
}
