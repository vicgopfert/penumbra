import { ListType } from '../../../generated/prisma/client';
import type { ContentVector } from '../content-index';
import type { Interest } from './interests';
import { type Interaction, interactionWeight } from './profile';
import type { ScoringConfig } from './scoring-config';

// O jogador gostou do jogo: nota a partir do mínimo ou favorito. Um jogo só em "quero jogar" ou só
// em "concluídos" não diz isso. Vale para as prateleiras por jogo e para o motivo ancorado (B-106).
export function isLiked(
  { score, lists }: Pick<Interaction, 'score' | 'lists'>,
  { lists: { likedGameMinScore } }: Pick<ScoringConfig, 'lists'>,
): boolean {
  return (score !== null && score >= likedGameMinScore) || lists.includes(ListType.FAVORITE);
}

export interface LikedGame {
  gameId: string;
  slug: string;
  vector: ContentVector;
}

// Os jogos de origem das prateleiras "Porque você gostou de <jogo>": os curtidos, com peso positivo
// no perfil. Primeiro os que nenhuma prateleira de interesse cobre, o gosto de um jogo só; depois o
// de maior peso e, no empate, o curtido mais recentemente.
export function pickLikedGames(
  interactions: readonly Interaction[],
  interests: readonly Interest[],
  config: ScoringConfig,
): LikedGame[] {
  const covered = new Set(interests.flatMap(({ supportGameIds }) => supportGameIds));

  return interactions
    .flatMap((interaction) => {
      const { vector } = interaction;
      const weight = interactionWeight(interaction, config);
      if (
        !isLiked(interaction, config) ||
        weight <= 0 ||
        vector === null ||
        vector.weights.length === 0
      ) {
        return [];
      }
      return [{ ...interaction, vector, weight, uncovered: !covered.has(interaction.gameId) }];
    })
    .sort(
      (a, b) =>
        Number(b.uncovered) - Number(a.uncovered) ||
        b.weight - a.weight ||
        (b.likedAt ?? 0) - (a.likedAt ?? 0) ||
        (a.gameId < b.gameId ? -1 : a.gameId > b.gameId ? 1 : 0),
    )
    .slice(0, config.lists.likedGameShelves)
    .map(({ gameId, slug, vector }) => ({ gameId, slug, vector }));
}
