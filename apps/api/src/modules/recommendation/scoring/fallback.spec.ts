import { popularFallback } from './fallback';
import {
  featurePosition,
  gameId,
  scoringConfig,
  scoringIndex,
  tasteIndex,
} from './scoring.fixture';
import { seededTieBreak } from './tie-break';

describe('popularFallback', () => {
  const index = scoringIndex();

  function fallback(preferences: string[], excluded: string[] = [], limit = 4) {
    return popularFallback(index, {
      limit,
      excludedGameIds: new Set(excluded.map(gameId)),
      preferencePositions: preferences.map((p) => featurePosition(index, p)),
      tieBreak: seededTieBreak('u-1'),
      quality: scoringConfig.quality,
    });
  }

  it('traz os mais populares dos gêneros e temas preferidos, com eles como motivo', () => {
    const items = fallback(['fantasy'], ['hades']);

    expect(items.map(({ game }) => game.slug)).toEqual([
      'popular-rogue',
      'dead-cells',
      'obscure-rogue',
    ]);
    for (const { reason } of items) {
      expect(reason).toEqual({
        kind: 'features',
        features: [expect.objectContaining({ slug: 'fantasy' })],
      });
    }
  });

  it('sem preferências, traz os mais populares do catálogo, sem motivo e sem o vetor vazio', () => {
    const items = fallback([], ['hades']);

    expect(items.map(({ game }) => game.slug).slice(0, 2)).toEqual(['popular-rogue', 'celeste']);
    expect(items.map(({ game }) => game.slug)).not.toContain('no-tags');
    expect(items.every(({ reason }) => reason === null)).toBe(true);
  });

  it('traz só jogáveis, como a principal do perfil (B-112)', () => {
    const taste = tasteIndex();
    const slugs = (preferences: string[]) =>
      popularFallback(taste, {
        limit: 100,
        excludedGameIds: new Set(),
        preferencePositions: preferences.map((p) => featurePosition(taste, p)),
        tieBreak: seededTieBreak('u-1'),
        quality: scoringConfig.quality,
      }).map(({ game }) => game.slug);

    for (const preferences of [['horror'], []]) {
      expect(slugs(preferences)).not.toContain('fright-soon');
      expect(slugs(preferences)).not.toContain('saga-soon');
    }
    expect(slugs(['horror'])).toContain('fright-a');
  });

  it('deixa de fora o jogo abaixo do piso de qualidade, como a principal do perfil (B-109)', () => {
    const withReviews = scoringIndex({
      reviews: { hades: { total: 500, percentPositive: 10 } },
    });
    const slugs = popularFallback(withReviews, {
      limit: 100,
      excludedGameIds: new Set(),
      preferencePositions: [featurePosition(withReviews, 'fantasy')],
      tieBreak: seededTieBreak('u-1'),
      quality: scoringConfig.quality,
    }).map(({ game }) => game.slug);

    expect(slugs).not.toContain('hades');
    expect(slugs).toContain('popular-rogue');
  });

  it('usa o catálogo inteiro quando nenhum candidato tem um preferido', () => {
    const items = fallback(['horror'], ['inside', 'limbo', 'horror-only']);

    expect(items.map(({ game }) => game.slug)[0]).toBe('popular-rogue');
  });
});
