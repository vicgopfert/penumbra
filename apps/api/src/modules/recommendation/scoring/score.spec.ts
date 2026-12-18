import { DiscoveryMode } from '../../../generated/prisma/client';
import { buildProfile, type Interaction } from './profile';
import { scoreCandidates } from './score';
import { candidateList, gameId, rated, scoringConfig, scoringIndex } from './scoring.fixture';

const { POPULAR, BALANCED, DISCOVERY } = DiscoveryMode;

describe('scoreCandidates', () => {
  const index = scoringIndex();

  function score(interactions: Interaction[], mode: DiscoveryMode = BALANCED) {
    const profile = buildProfile(interactions, [], index.features.length, scoringConfig);
    const excludedGameIds = new Set(interactions.map((i) => i.gameId));
    return candidateList(
      index,
      scoreCandidates(index, profile, { mode, excludedGameIds }, scoringConfig),
    );
  }
  const slugs = (scored: ReturnType<typeof score>) => scored.map(({ game }) => game.slug);

  it('quem gostou de Dead Cells tem o Spelunky, que divide três atributos com ele, como o mais parecido', () => {
    const scored = score([rated(index, 'dead-cells', 5)]);
    const best = scored.reduce((a, b) => (b.similarity > a.similarity ? b : a));

    expect(best.game.slug).toBe('spelunky');
  });

  it('deixa de fora o jogo avaliado, o de vetor vazio e os sem nada em comum', () => {
    const scored = slugs(score([rated(index, 'dead-cells', 5)]));

    expect(scored).not.toContain('dead-cells');
    expect(scored).not.toContain('no-tags');
    expect(scored).not.toContain('horror-only');
    expect(scored).not.toContain('climb-only');
  });

  it('deixa de fora, em todos os modos, o jogo abaixo do piso de qualidade, e não o de poucas análises (B-109)', () => {
    const withReviews = scoringIndex({
      reviews: {
        'popular-rogue': { total: 500, percentPositive: 10 },
        'obscure-rogue': { total: 9, percentPositive: 0 },
        'dead-cells': { total: 500, percentPositive: 95 },
      },
    });
    for (const mode of [POPULAR, BALANCED, DISCOVERY]) {
      const profile = buildProfile(
        [rated(withReviews, 'hades', 5)],
        [],
        withReviews.features.length,
        scoringConfig,
      );
      const scored = candidateList(
        withReviews,
        scoreCandidates(
          withReviews,
          profile,
          { mode, excludedGameIds: new Set([gameId('hades')]) },
          scoringConfig,
        ),
      ).map(({ game }) => game.slug);

      expect(scored).not.toContain('popular-rogue');
      expect(scored).toContain('obscure-rogue');
      expect(scored).toContain('dead-cells');
    }
  });

  it('pontua todos os candidatos, sem corte', () => {
    expect(slugs(score([rated(index, 'hades', 5)])).sort()).toEqual([
      'dead-cells',
      'obscure-rogue',
      'popular-rogue',
      'spelunky',
    ]);
  });

  it('pontua cos − λ · pop em cada modo', () => {
    for (const mode of [POPULAR, BALANCED, DISCOVERY]) {
      const lambda = scoringConfig.popularityWeightByMode[mode];

      for (const { game, similarity, score: value } of score(
        [rated(index, 'dead-cells', 5)],
        mode,
      )) {
        expect(value).toBeCloseTo(similarity - lambda * game.popularityNorm, 12);
      }
    }
  });

  it('não pontua nada com o perfil vazio', () => {
    expect(score([rated(index, 'hades', 3)])).toEqual([]);
  });
});
