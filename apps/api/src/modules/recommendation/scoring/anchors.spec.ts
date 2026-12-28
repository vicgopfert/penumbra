import { ListType, ReleaseStatus } from '../../../generated/prisma/client';
import type { IndexedGame } from '../content-index';
import { anchorer, anchorSources } from './anchors';
import type { Interaction, ProfileListType } from './profile';
import { scoringConfig } from './scoring.fixture';

const { FAVORITE, COMPLETED, WANT_TO_PLAY } = ListType;
const FEATURES = 4;
const MIN = scoringConfig.anchors.minSimilarity;

// Um jogo com o vetor normalizado a partir dos pesos de cada atributo (zero fica de fora).
function game(id: string, raw: number[]): IndexedGame {
  const norm = Math.hypot(...raw);
  const positions = raw.flatMap((value, position) => (value > 0 ? [position] : []));
  return {
    id,
    slug: id,
    releaseStatus: ReleaseStatus.RELEASED,
    dated: true,
    popularityNorm: 0,
    reviews: null,
    featurePositions: Int32Array.from(positions),
    weights: Float64Array.from(positions.map((p) => raw[p]! / norm)),
  };
}

function interaction(
  source: IndexedGame,
  score: number | null,
  lists: ProfileListType[] = [],
): Interaction {
  return { gameId: source.id, slug: source.slug, score, lists, vector: source, likedAt: null };
}

const anchorsFor = (interactions: Interaction[], shown: IndexedGame) =>
  anchorer(anchorSources(interactions, scoringConfig), FEATURES, MIN)(shown);

describe('anchorSources', () => {
  const vector = game('g-a', [1, 0, 0, 0]);

  it('só os curtidos: nota 4 ou mais, ou favorito, com peso positivo', () => {
    const sources = anchorSources(
      [
        interaction(game('g-5', [1, 0, 0, 0]), 5),
        interaction(game('g-4', [1, 0, 0, 0]), 4),
        interaction(game('g-3', [1, 0, 0, 0]), 3),
        interaction(game('g-fav', [1, 0, 0, 0]), null, [FAVORITE]),
        interaction(game('g-done', [1, 0, 0, 0]), null, [COMPLETED]),
        interaction(game('g-want', [1, 0, 0, 0]), null, [WANT_TO_PLAY]),
        // Nota 1 e favorito: w = −2 + 2 = 0.
        interaction(game('g-fav-1', [1, 0, 0, 0]), 1, [FAVORITE]),
      ],
      scoringConfig,
    );

    expect(sources.map(({ gameId, weight }) => [gameId, weight])).toEqual([
      ['g-4', 1],
      ['g-5', 2],
      ['g-fav', 2],
    ]);
  });

  it('fica de fora o jogo sem vetor ou com o vetor vazio', () => {
    const sources = anchorSources(
      [
        { ...interaction(vector, 5), gameId: 'g-null', vector: null },
        interaction(game('g-empty', [0, 0, 0, 0]), 5),
      ],
      scoringConfig,
    );

    expect(sources).toEqual([]);
  });
});

describe('anchorer', () => {
  const shown = game('g-shown', [1, 1, 0, 0]);

  it('ordena pela contribuição w · cos, e não só pelo cosseno', () => {
    // A: cos 1 com nota 4 (w = 1); B: cos ≈ 0,71 com nota 5 (w = 2), contribuição ≈ 1,41.
    const a = game('g-a', [1, 1, 0, 0]);
    const b = game('g-b', [1, 0, 0, 0]);

    expect(anchorsFor([interaction(a, 4), interaction(b, 5)], shown)).toEqual(['g-b', 'g-a']);
  });

  it('só cita jogos com cosseno a partir do mínimo, inclusive', () => {
    // Pesos já normalizados, para o cosseno ser exato: 0,5 com edge e 0,49 com below.
    const target = {
      ...game('g-target', [1, 0, 1, 0]),
      weights: Float64Array.from([0.5, 0.75 ** 0.5]),
    };
    const edge = game('g-edge', [1, 0, 0, 0]);
    const below = {
      ...game('g-below', [1, 1, 0, 0]),
      weights: Float64Array.from([0.98, (1 - 0.98 ** 2) ** 0.5]),
    };

    expect(MIN).toBe(0.5);
    expect(anchorsFor([interaction(edge, 5), interaction(below, 5)], target)).toEqual(['g-edge']);
  });

  it('cita no máximo 2 jogos', () => {
    const library = ['g-a', 'g-b', 'g-c'].map((id) => interaction(game(id, [1, 1, 0, 0]), 5));

    expect(anchorsFor(library, shown)).toHaveLength(2);
  });

  it('nunca cita o próprio jogo', () => {
    expect(anchorsFor([interaction(shown, 5)], shown)).toEqual([]);
  });

  it('no empate, o menor id vem primeiro', () => {
    const library = [
      interaction(game('g-z', [1, 1, 0, 0]), 5),
      interaction(game('g-m', [1, 1, 0, 0]), 5),
    ];

    expect(anchorsFor(library, shown)).toEqual(['g-m', 'g-z']);
  });

  it('cada jogo mostrado é calculado sozinho, sem sobra do anterior', () => {
    const anchorsOf = anchorer(
      anchorSources([interaction(game('g-c', [0, 0, 1, 0]), 5)], scoringConfig),
      FEATURES,
      MIN,
    );

    expect(anchorsOf(game('g-first', [0, 0, 1, 0]))).toEqual(['g-c']);
    expect(anchorsOf(game('g-second', [0, 0, 0, 1]))).toEqual([]);
  });

  it('sem jogos curtidos, nenhuma âncora', () => {
    expect(anchorsFor([interaction(game('g-a', [1, 1, 0, 0]), 3)], shown)).toEqual([]);
  });
});
