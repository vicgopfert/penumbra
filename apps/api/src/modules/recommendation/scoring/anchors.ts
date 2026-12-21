import { RECOMMENDATION_ANCHORS_MAX } from '@indie/contracts';
import type { ContentVector, IndexedGame } from '../content-index';
import { isLiked } from './liked-games';
import { type Interaction, interactionWeight } from './profile';
import type { ScoringConfig } from './scoring-config';

export interface AnchorSource {
  gameId: string;
  weight: number;
  vector: ContentVector;
}

// Os jogos que podem ancorar o motivo (B-106): os curtidos, com peso positivo no perfil e algum
// atributo no vetor, na ordem do id, para o desempate não depender da ordem do banco.
export function anchorSources(
  interactions: readonly Interaction[],
  config: ScoringConfig,
): AnchorSource[] {
  return interactions
    .flatMap((interaction) => {
      const { gameId, vector } = interaction;
      const weight = interactionWeight(interaction, config);
      if (!isLiked(interaction, config) || weight <= 0 || !vector?.weights.length) return [];
      return [{ gameId, weight, vector }];
    })
    .sort((a, b) => (a.gameId < b.gameId ? -1 : a.gameId > b.gameId ? 1 : 0));
}

// Os até 2 jogos da biblioteca de maior contribuição w_i · cos(v_i, v_j) para o jogo mostrado, só
// com cosseno a partir do mínimo, nunca o próprio jogo. Os vetores têm norma 1: o produto escalar é
// o cosseno. O jogo mostrado é espalhado num vetor denso reaproveitado, e cada fonte é lida uma vez:
// o custo é o dos atributos do jogo mais o das fontes, por jogo mostrado.
export function anchorer(
  sources: readonly AnchorSource[],
  featureCount: number,
  minSimilarity: number,
): (game: IndexedGame) => string[] {
  if (sources.length === 0) return () => [];
  const dense = new Float64Array(featureCount);
  return (game) => {
    for (let i = 0; i < game.featurePositions.length; i++) {
      dense[game.featurePositions[i]!] = game.weights[i]!;
    }
    const found: { gameId: string; value: number }[] = [];
    for (const { gameId, weight, vector } of sources) {
      if (gameId === game.id) continue;
      let cosine = 0;
      for (let i = 0; i < vector.featurePositions.length; i++) {
        cosine += dense[vector.featurePositions[i]!]! * vector.weights[i]!;
      }
      if (cosine >= minSimilarity) found.push({ gameId, value: weight * cosine });
    }
    for (let i = 0; i < game.featurePositions.length; i++) dense[game.featurePositions[i]!] = 0;
    return found
      .sort((a, b) => b.value - a.value || (a.gameId < b.gameId ? -1 : 1))
      .slice(0, RECOMMENDATION_ANCHORS_MAX)
      .map(({ gameId }) => gameId);
  };
}
