import type { RecommendationOverview, RecommendationPreviewInput } from '@indie/contracts';
import { BadRequestException } from '@nestjs/common';
import type { LibraryService } from '../library/library.service';
import type { ContentIndex } from '../recommendation/content-index';
import type { ContentIndexService } from '../recommendation/content-index.service';
import type { GenerateRecommendationsUseCase } from '../recommendation/generate-recommendations.use-case';
import {
  choicesKey,
  PreviewCache,
  PreviewRecommendationsUseCase,
} from './preview-recommendations.use-case';
import type { PreviewConfig } from '../recommendation/scoring/preview-config';

const overviewOf = (mode: RecommendationOverview['mode']): RecommendationOverview => ({
  mode,
  basis: 'profile',
  main: { items: [], hasMore: false },
  shelves: [],
});

const input = (
  overrides: Partial<RecommendationPreviewInput> = {},
): RecommendationPreviewInput => ({
  mode: 'BALANCED',
  games: ['celeste', 'hades'],
  genres: ['platform'],
  themes: [],
  tags: [],
  ...overrides,
});

const config: PreviewConfig = {
  mainSize: 20,
  shelves: 2,
  sizesRationale: 'motivo',
  cacheSize: 2,
  cacheSizeRationale: 'motivo',
};

describe('PreviewRecommendationsUseCase', () => {
  let generated: { seed: string; mode: string }[];
  let resolved: number;
  let invalid: boolean;
  let optionLoads: number;
  let givenOptions: unknown[];
  const contentIndex = { index: {} as ContentIndex };

  beforeEach(() => {
    generated = [];
    resolved = 0;
    invalid = false;
    optionLoads = 0;
    givenOptions = [];
    contentIndex.index = {} as ContentIndex;
  });

  const useCase = () =>
    new PreviewRecommendationsUseCase(
      {
        preview: (_choices: unknown, mode: RecommendationOverview['mode'], seed: string) => {
          generated.push({ seed, mode });
          return Promise.resolve(overviewOf(mode));
        },
      } as unknown as GenerateRecommendationsUseCase,
      {
        findPreferenceOptions: () => {
          optionLoads++;
          return Promise.resolve({ genres: [], themes: [], tags: [] });
        },
        resolveTryChoices: (_choices: unknown, options: unknown) => {
          resolved++;
          givenOptions.push(options);
          if (invalid) return Promise.reject(new BadRequestException(['games: fora.']));
          return Promise.resolve({ gameIds: ['g-1'], featureIds: ['f-1'] });
        },
      } as unknown as LibraryService,
      contentIndex as ContentIndexService,
      config,
    );

  it('a mesma combinação, em qualquer ordem, sai do cache sem validar nem montar de novo', async () => {
    const previews = useCase();
    await previews.preview(input());
    await previews.preview(input({ games: ['hades', 'celeste'] }));

    expect(resolved).toBe(1);
    expect(generated).toHaveLength(1);
  });

  it('o modo muda a chave do cache, mas não a semente', async () => {
    const previews = useCase();
    await previews.preview(input());
    await previews.preview(input({ mode: 'DISCOVERY' }));

    expect(generated.map(({ mode }) => mode)).toEqual(['BALANCED', 'DISCOVERY']);
    expect(new Set(generated.map(({ seed }) => seed)).size).toBe(1);
    expect(generated[0]!.seed).toBe(`preview:${choicesKey(input())}`);
  });

  it('combinação inválida não entra no cache', async () => {
    const previews = useCase();
    invalid = true;
    await expect(previews.preview(input())).rejects.toThrow(BadRequestException);
    invalid = false;
    await previews.preview(input());

    expect(resolved).toBe(2);
  });

  it('a recarga do índice começa outro cache', async () => {
    const previews = useCase();
    await previews.preview(input());
    contentIndex.index = {} as ContentIndex;
    await previews.preview(input());

    expect(generated).toHaveLength(2);
  });

  it('as opções de gostos ficam com o índice: uma consulta por índice carregado', async () => {
    const previews = useCase();
    await previews.preview(input());
    await previews.preview(input({ games: ['ori'] }));
    contentIndex.index = {} as ContentIndex;
    await previews.preview(input());

    expect(optionLoads).toBe(2);
    expect(givenOptions.every(Boolean)).toBe(true);
  });

  it('o grupo da escolha faz parte da chave', () => {
    expect(choicesKey(input({ genres: ['horror'], themes: [] }))).not.toBe(
      choicesKey(input({ genres: [], themes: ['horror'] })),
    );
  });
});

describe('PreviewCache', () => {
  it('guarda as últimas, e a lida volta para o fim', () => {
    const cache = new PreviewCache(2);
    cache.set('a', overviewOf('BALANCED'));
    cache.set('b', overviewOf('BALANCED'));
    cache.get('a');
    cache.set('c', overviewOf('BALANCED'));

    expect([cache.get('a'), cache.get('b'), cache.get('c')].map(Boolean)).toEqual([
      true,
      false,
      true,
    ]);
    expect(cache.size).toBe(2);
  });

  it('com capacidade zero, não guarda nada', () => {
    const cache = new PreviewCache(0);
    cache.set('a', overviewOf('BALANCED'));

    expect(cache.size).toBe(0);
  });
});
