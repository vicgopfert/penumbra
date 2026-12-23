import type { Recommendation, RecommendationOverview, RecommendationShelf } from '@indie/contracts';
import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { DiscoveryMode, ListType } from '../../generated/prisma/client';
import type { CatalogRepository } from '../catalog/catalog.repository';
import { CatalogService } from '../catalog/catalog.service';
import { FeatureLabels, featureLabelsConfigSchema } from '../catalog/feature-labels';
import { WhereToPlay } from '../catalog/where-to-play';
import type { ContentIndex } from './content-index';
import type { ContentIndexService } from './content-index.service';
import {
  GenerateRecommendationsUseCase,
  INDEX_UNAVAILABLE,
  LIST_NOT_FOUND,
} from './generate-recommendations.use-case';
import type {
  BackdropMediaRow,
  RecommendationRepository,
  RecommendedGameRow,
  UnindexedGame,
  UserState,
} from './recommendation.repository';
import { recommend } from './scoring/recommend';
import type { ScoringConfig } from './scoring/scoring-config';
import {
  featureId,
  featuresOf,
  gameId,
  gameOf,
  SHELF_LIBRARY,
  scoringConfig,
  scoringIndex,
  shelfIndex,
  TAGGED_LIBRARY,
  taggedGameOf,
  taggedIndex,
  TASTE_LIBRARY,
  tasteIndex,
} from './scoring/scoring.fixture';

const labels = new FeatureLabels(
  featureLabelsConfigSchema.parse({
    labelsRationale: 'motivo',
    labels: {
      GENRE: { platform: 'Plataforma', puzzle: 'Quebra-cabeça' },
      THEME: { fantasy: 'Fantasia', horror: 'Terror', action: 'Ação' },
    },
    hiddenFromFilters: { GENRE: ['indie'], THEME: [] },
    hiddenRationale: 'motivo',
  }),
);

const withoutBackdrop = ({ backdrop, ...item }: Recommendation) => {
  expect(backdrop).toEqual([]);
  return item;
};

// Só a visão geral da conta traz os jogos seguintes de cada prateleira (B-140).
const withoutMore = ({ more, ...shelf }: RecommendationShelf) => {
  expect(more).toBeDefined();
  return shelf;
};

const slugOf = (id: string) => id.replace(/^g-/, '');

// As âncoras de todos os jogos da visão geral, com o trilho.
const shownSlugsOfAnchors = ({ main, shelves }: RecommendationOverview) =>
  [...main.items, ...shelves.flatMap(({ items, more = [] }) => [...items, ...more])].flatMap(
    ({ reason }) => reason?.anchors.map(({ slug }) => slug) ?? [],
  );

// O banco: o estado do usuário e os jogos, com os atributos de cada um.
class FakeRepository implements Pick<
  RecommendationRepository,
  'findUserState' | 'findGames' | 'findBackdropMedia'
> {
  state: Omit<UserState, 'unindexedGames'> = {
    ratings: [],
    listEntries: [],
    preferenceFeatureIds: [],
  };
  outOfCatalog = new Set<string>();
  // O que o banco guarda dos jogos que saíram do índice; sem entrada, os do catálogo de pontuação.
  unindexedSources = new Map<string, UnindexedGame>();
  backdropMedia: BackdropMediaRow[] = [];
  backdropSlugs: string[][] = [];

  findBackdropMedia(slugs: string[]): Promise<BackdropMediaRow[]> {
    this.backdropSlugs.push(slugs);
    return Promise.resolve(this.backdropMedia.filter(({ game }) => slugs.includes(game.slug)));
  }

  findUserState(_userId: string, isIndexed: (gameId: string) => boolean): Promise<UserState> {
    const gameIds = [...this.state.ratings, ...this.state.listEntries].map(({ gameId }) => gameId);
    const unindexed = gameIds.filter((id) => !isIndexed(id));
    return Promise.resolve({
      ...this.state,
      unindexedGames: new Map(
        unindexed.map((id) => [
          id,
          this.unindexedSources.get(id) ?? { slug: slugOf(id), features: featuresOf(slugOf(id)) },
        ]),
      ),
    });
  }

  findGames(ids: string[]): Promise<RecommendedGameRow[]> {
    return Promise.resolve(
      ids.map((id) => ({
        id,
        slug: slugOf(id),
        name: slugOf(id),
        coverImageId: `cover-${slugOf(id)}`,
        releaseStatus: 'RELEASED',
        firstReleaseDate: null,
        releaseDatePrecision: null,
        steamReviewTotal: null,
        steamReviewPercent: null,
        features: [],
        inCatalog: !this.outOfCatalog.has(slugOf(id)),
      })),
    );
  }
}

describe('GenerateRecommendationsUseCase', () => {
  let repository: FakeRepository;

  beforeEach(() => {
    repository = new FakeRepository();
  });

  const useCase = (index: ContentIndex | null = scoringIndex(), config = scoringConfig) =>
    new GenerateRecommendationsUseCase(
      { index } as ContentIndexService,
      repository as unknown as RecommendationRepository,
      new CatalogService({} as CatalogRepository, labels, 20, new Map(), WhereToPlay.fromFiles()),
      labels,
      config,
    );

  const withLists = (lists: Partial<ScoringConfig['lists']>): ScoringConfig => ({
    ...scoringConfig,
    lists: { ...scoringConfig.lists, ...lists },
  });

  const execute = (
    index?: ContentIndex | null,
    mode: DiscoveryMode = DiscoveryMode.BALANCED,
    config?: ScoringConfig,
  ) => useCase(index, config).overview('u-1', mode);

  const pageOf = (key: string, page = 1, index?: ContentIndex, config?: ScoringConfig) =>
    useCase(index, config).page('u-1', DiscoveryMode.BALANCED, key, page);

  const rate = (slug: string, score: number, ratedAt = 0) =>
    repository.state.ratings.push({ gameId: gameId(slug), score, ratedAt });
  const list = (slug: string, listType: ListType, addedAt = 0) =>
    repository.state.listEntries.push({ gameId: gameId(slug), listType, addedAt });

  const slugs = (result: Awaited<ReturnType<typeof execute>>) =>
    result.main.items.map(({ game }) => game.slug);

  it('com o índice carregando ou com falha, responde 503 em vez de lista vazia', async () => {
    rate('dead-cells', 5);

    await expect(execute(null)).rejects.toThrow(new ServiceUnavailableException(INDEX_UNAVAILABLE));
  });

  it('sem avaliações, listas nem preferências gravadas, indica a partida a frio', async () => {
    expect(await execute(undefined, DiscoveryMode.DISCOVERY)).toEqual({
      mode: 'DISCOVERY',
      basis: 'empty',
      main: { items: [], hasMore: false },
      shelves: [],
    });
  });

  it('sem perfil, o "ver mais" só tem a lista principal, vazia', async () => {
    expect(await pageOf('main')).toEqual({
      mode: 'BALANCED',
      basis: 'empty',
      key: 'main',
      feature: null,
      game: null,
      page: 1,
      items: [],
      hasMore: false,
    });
    await expect(pageOf('upcoming')).rejects.toThrow(new NotFoundException(LIST_NOT_FOUND));
  });

  it('com preferências que saíram do índice, recorre aos populares em vez da partida a frio', async () => {
    repository.state.preferenceFeatureIds.push('f-saiu-do-indice');

    const result = await execute();

    expect(result.basis).toBe('popular');
    expect(result.main.items.length).toBeGreaterThan(0);
    expect(result.shelves).toEqual([]);
    await expect(pageOf('upcoming')).rejects.toThrow(new NotFoundException(LIST_NOT_FOUND));
    const page = await pageOf('main');
    expect(page.basis).toBe('popular');
    expect(page.items.slice(0, result.main.items.length)).toEqual(
      result.main.items.map(withoutBackdrop),
    );
  });

  it('acha as preferências pelo id do atributo e explica com o nome em português', async () => {
    repository.state.preferenceFeatureIds.push(featureId('horror'), 'f-saiu-do-indice');

    const result = await execute();

    expect(result.basis).toBe('profile');
    expect(result.main.items[0]).toMatchObject({
      game: { slug: 'horror-only' },
      reason: { kind: 'features', features: [{ slug: 'horror', name: 'Terror' }] },
    });
  });

  it('traz os motivos na ordem da contribuição, não do nome', async () => {
    rate('dead-cells', 5);

    const hades = (await execute()).main.items.find(({ game }) => game.slug === 'hades');

    expect(hades?.reason).toEqual({
      kind: 'features',
      features: [
        { slug: 'roguelike', name: 'Roguelike' },
        { slug: 'fantasy', name: 'Fantasia' },
      ],
      anchors: [{ slug: 'dead-cells', name: 'dead-cells' }],
    });
  });

  it('o motivo ancorado cita só jogos curtidos, no "ver mais" também (B-106)', async () => {
    rate('dead-cells', 3);
    list('celeste', ListType.WANT_TO_PLAY);
    list('spelunky', ListType.COMPLETED);
    rate('hades', 4);

    const result = await execute();
    const page = await pageOf('main');
    const anchors = [
      ...result.main.items,
      ...result.shelves.flatMap(({ items, more = [] }) => [...items, ...more]),
      ...page.items,
    ].flatMap(({ reason }) => reason?.anchors.map(({ slug }) => slug) ?? []);

    expect(anchors.length).toBeGreaterThan(0);
    expect(new Set(anchors)).toEqual(new Set(['hades']));
  });

  describe('jogos ocultados (B-107)', () => {
    const dismiss = (slug: string) => list(slug, ListType.DISMISSED);
    const undismiss = (slug: string) => {
      repository.state.listEntries = repository.state.listEntries.filter(
        ({ gameId: id, listType }) => !(id === gameId(slug) && listType === ListType.DISMISSED),
      );
    };
    // A visão geral, com o trilho, e todas as páginas de todas as listas.
    const everything = async () => {
      const overview = await execute();
      const pages = [];
      for (const key of ['main', ...overview.shelves.map(({ key }) => key)]) {
        for (let page = 1; ; page++) {
          const result = await pageOf(key, page);
          pages.push(result);
          if (!result.hasMore) break;
        }
      }
      return { overview, pages };
    };
    const shownSlugs = ({ overview, pages }: Awaited<ReturnType<typeof everything>>) => [
      ...overview.main.items.map(({ game }) => game.slug),
      ...overview.shelves.flatMap(({ items, more = [] }) =>
        [...items, ...more].map(({ game }) => game.slug),
      ),
      ...pages.flatMap(({ items }) => items.map(({ game }) => game.slug)),
    ];

    it('só com jogos ocultados, indica a partida a frio: eles não contam como biblioteca', async () => {
      dismiss('hades');

      expect((await execute()).basis).toBe('empty');
    });

    it('o jogo ocultado sai da visão geral e de todas as páginas, com as mesmas prateleiras, e volta ao desfazer', async () => {
      rate('dead-cells', 5);
      rate('celeste', 4);
      const before = await everything();
      const hidden = before.overview.main.items[0]!.game.slug;

      dismiss(hidden);
      const after = await everything();
      undismiss(hidden);
      const undone = await everything();

      expect(shownSlugs(before)).toContain(hidden);
      expect(shownSlugs(after)).not.toContain(hidden);
      expect(after.overview.shelves.map(({ key }) => key)).toEqual(
        before.overview.shelves.map(({ key }) => key),
      );
      expect(undone).toEqual(before);
    });

    it('o jogo ocultado não pesa no perfil nem é âncora ou jogo curtido, mesmo com nota e nos favoritos', async () => {
      rate('dead-cells', 5);
      dismiss('hades');
      const onlyHidden = await everything();
      rate('hades', 5);
      list('hades', ListType.FAVORITE);
      const withRatingAndFavorite = await everything();

      expect(withRatingAndFavorite).toEqual(onlyHidden);
      const anchors = shownSlugsOfAnchors(withRatingAndFavorite.overview);
      expect(anchors).not.toContain('hades');
      expect(withRatingAndFavorite.overview.shelves.map(({ key }) => key)).not.toContain(
        'game:hades',
      );
    });

    it('na lista de populares, o jogo ocultado também sai', async () => {
      rate('hades', 1);
      const before = await execute();
      const hidden = before.main.items[0]!.game.slug;
      dismiss(hidden);
      const after = await execute();

      expect(before.basis).toBe('popular');
      expect(after.main.items.map(({ game }) => game.slug)).not.toContain(hidden);
    });
  });

  it('só com preferências, ou na lista de populares, o motivo fica sem âncora', async () => {
    repository.state.preferenceFeatureIds.push(featureId('horror'));
    const byPreferences = await execute();
    repository.state.preferenceFeatureIds.length = 0;
    rate('hades', 1);
    const popular = await execute();

    expect(byPreferences.basis).toBe('profile');
    expect(popular.basis).toBe('popular');
    for (const { main, shelves } of [byPreferences, popular]) {
      for (const { reason } of [...main.items, ...shelves.flatMap(({ items }) => items)]) {
        expect(reason?.anchors ?? []).toEqual([]);
      }
    }
  });

  it('junta a nota e as listas do mesmo jogo numa interação só', async () => {
    const index = scoringIndex();
    rate('celeste', 4);
    list('celeste', ListType.FAVORITE);
    list('hades', ListType.WANT_TO_PLAY);

    const result = await execute(index);
    const expected = recommend(
      index,
      {
        userId: 'u-1',
        mode: DiscoveryMode.BALANCED,
        interactions: [
          {
            gameId: gameId('celeste'),
            slug: 'celeste',
            score: 4,
            lists: [ListType.FAVORITE],
            vector: gameOf(index, 'celeste'),
            likedAt: 0,
          },
          {
            gameId: gameId('hades'),
            slug: 'hades',
            score: null,
            lists: [ListType.WANT_TO_PLAY],
            vector: gameOf(index, 'hades'),
            likedAt: null,
          },
        ],
        preferencePositions: [],
        hiddenPositions: new Set(),
      },
      scoringConfig,
    );

    expect(slugs(result)).toEqual(
      expected.lists[0]!.games.slice(0, scoringConfig.lists.overviewMainSize).map((g) => g.slug),
    );
  });

  it('jogo da biblioteca fora do índice entra no perfil com o vetor que teria no índice', async () => {
    rate('dead-cells', 5);
    rate('horror-only', 1);

    const inIndex = await execute(scoringIndex());
    const outOfIndex = await execute(scoringIndex({ without: ['dead-cells', 'horror-only'] }));

    expect(outOfIndex).toEqual(inIndex);
  });

  it('o jogo da biblioteca que saiu do catálogo ainda explica pelas etiquetas dele e vira âncora', async () => {
    rate('celeste', 5);
    repository.outOfCatalog.add('celeste');

    const result = await execute(scoringIndex({ without: ['celeste'] }));
    const climbOnly = result.main.items.find(({ game }) => game.slug === 'climb-only');

    expect(climbOnly?.reason).toEqual({
      kind: 'features',
      features: [{ slug: 'rock-climbing', name: 'Escalada' }],
      anchors: [{ slug: 'celeste', name: 'celeste' }],
    });
  });

  it('deixa de fora o jogo que saiu do catálogo depois da última carga do índice', async () => {
    rate('dead-cells', 5);
    const before = slugs(await execute());
    repository.outOfCatalog.add('spelunky');

    const after = slugs(await execute());

    expect(before).toContain('spelunky');
    expect(after).toEqual(before.filter((slug) => slug !== 'spelunky'));
  });

  it('só a lista principal da visão geral traz o fundo do palco, com a arte e as capturas', async () => {
    rate('dead-cells', 5);
    const first = slugs(await execute())[0]!;
    repository.backdropMedia = [
      { kind: 'SCREENSHOT', position: 0, externalId: 'sc1', game: { slug: first } },
      { kind: 'ARTWORK', position: 0, externalId: 'ar1', game: { slug: first } },
    ];

    const { main, shelves } = await execute();

    expect(main.items[0]!.backdrop).toEqual(['ar1', 'sc1']);
    expect(main.items.slice(1).every(({ backdrop }) => backdrop?.length === 0)).toBe(true);
    expect(shelves.flatMap(({ items }) => items).some((item) => 'backdrop' in item)).toBe(false);
    expect((await pageOf('main')).items.some((item) => 'backdrop' in item)).toBe(false);
  });

  it('usa o modo pedido e só marca "pouco conhecido" no modo Descobertas', async () => {
    rate('dead-cells', 5);
    const firstOf = async (mode: DiscoveryMode) => {
      const result = await execute(undefined, mode, withLists({ overviewMainSize: 1 }));
      return [result.mode, result.main.items[0]?.game.slug, result.main.items[0]?.lowKnown];
    };

    expect(await firstOf(DiscoveryMode.DISCOVERY)).toEqual(['DISCOVERY', 'obscure-rogue', true]);
    expect(await firstOf(DiscoveryMode.BALANCED)).toEqual(['BALANCED', 'spelunky', false]);
  });

  it('pérola escondida: só o pouco conhecido com 80% ou mais na loja e na nota ajustada (B-109)', async () => {
    rate('dead-cells', 5);
    const firstOf = async (reviews: { total: number; percentPositive: number } | null) => {
      const index = scoringIndex(reviews ? { reviews: { 'obscure-rogue': reviews } } : {});
      const config = withLists({ overviewMainSize: 1 });
      const { main } = await execute(index, DiscoveryMode.DISCOVERY, config);
      const page = await useCase(index, config).page('u-1', DiscoveryMode.DISCOVERY, 'main', 1);
      // No "ver mais", o pouco conhecido depende da profundidade; a pérola, só dele.
      expect(page.items.every(({ lowKnown, gem }) => lowKnown || !gem)).toBe(true);
      return [main.items[0]!.game.slug, main.items[0]!.lowKnown, main.items[0]!.gem];
    };

    expect(await firstOf({ total: 300, percentPositive: 95 })).toEqual([
      'obscure-rogue',
      true,
      true,
    ]);
    // Poucas análises: sem nota, sem pérola, mesmo com 100%.
    expect(await firstOf({ total: 9, percentPositive: 100 })).toEqual([
      'obscure-rogue',
      true,
      false,
    ]);
    // Nota ajustada perto de μ, acima de 0,80, mas a loja diz 75%.
    expect(await firstOf({ total: 12, percentPositive: 75 })).toEqual([
      'obscure-rogue',
      true,
      false,
    ]);
    expect(await firstOf(null)).toEqual(['obscure-rogue', true, false]);

    const balanced = await execute(
      scoringIndex({ reviews: { 'obscure-rogue': { total: 300, percentPositive: 95 } } }),
    );
    expect(
      [balanced.main, ...balanced.shelves].flatMap(({ items }) => items).some(({ gem }) => gem),
    ).toBe(false);
  });

  // Sem as prateleiras por jogo, que no catálogo pequeno levariam os jogos de terror antes.
  describe('com um gosto dominante e um secundário', () => {
    const index = tasteIndex();
    const small = withLists({
      overviewMainSize: 6,
      overviewShelfSize: 3,
      shelfMinItems: 1,
      likedGameShelves: 0,
    });
    const horror = { type: 'THEME', slug: 'horror', name: 'Terror', title: 'Terror' };
    const horrorGames = ['saga-fright', 'fright-a', 'fright-b', 'fright-c', 'fright-soon'];

    beforeEach(() => {
      for (const slug of TASTE_LIBRARY) rate(slug, 5);
    });

    it('monta as prateleiras na ordem da página, com o atributo em português', async () => {
      const { shelves } = await execute(index, DiscoveryMode.BALANCED, small);

      expect(shelves.map(({ key, kind, feature }) => [key, kind, feature])).toEqual([
        ['upcoming', 'upcoming', null],
        [
          'theme:action',
          'interest',
          { type: 'THEME', slug: 'action', name: 'Ação', title: 'Ação' },
        ],
        ['theme:horror', 'interest', horror],
      ]);
    });

    it('a lista principal traz o terror logo no começo, e a visão geral não repete jogos', async () => {
      const result = await execute(index, DiscoveryMode.BALANCED, small);
      const shown = [result.main, ...result.shelves].flatMap(({ items }) =>
        items.map(({ game }) => game.slug),
      );

      // Cotas de 75% e 25%: o terror entra na 3ª posição (e na 7ª, fora da visão geral).
      const isHorror = slugs(result).map((slug) => horrorGames.includes(slug));
      expect(isHorror).toEqual([false, false, true, false, false, false]);
      expect(new Set(shown).size).toBe(shown.length);
    });

    it('a principal e o "ver mais" dela só trazem jogáveis, e "Em breve" vem logo depois (B-112)', async () => {
      const { main, shelves } = await execute(index, DiscoveryMode.BALANCED, small);
      const page = await pageOf('main', 1, index, small);
      const listed = [...main.items, ...page.items].map(({ game }) => game);

      expect(page.items.length).toBeGreaterThan(main.items.length);
      expect(listed.every(({ releaseStatus }) => releaseStatus !== 'UPCOMING')).toBe(true);
      expect(shelves[0]).toMatchObject({ key: 'upcoming', kind: 'upcoming' });
      expect(shelves[0]!.items.map(({ game }) => game.slug)).toContain('fright-soon');
    });

    it('o "ver mais" de uma prateleira traz a lista completa, com repetição', async () => {
      const { main } = await execute(index, DiscoveryMode.BALANCED, small);
      const page = await pageOf('theme:horror', 1, index, small);
      const horrorInMain = main.items
        .map(({ game }) => game.slug)
        .filter((slug) => horrorGames.includes(slug));

      expect(page).toMatchObject({ key: 'theme:horror', feature: horror, page: 1, hasMore: false });
      expect(horrorInMain.length).toBeGreaterThan(0);
      expect(page.items.map(({ game }) => game.slug)).toEqual(expect.arrayContaining(horrorInMain));
    });

    it('cada prateleira traz os jogos seguintes do "ver mais", sem os mostrados, até 29 no total', async () => {
      const { shelves } = await execute(index, DiscoveryMode.BALANCED, small);
      const horrorShelf = shelves.find(({ key }) => key === 'theme:horror')!;
      const page = await pageOf('theme:horror', 1, index, small);
      const shown = new Set(horrorShelf.items.map(({ game }) => game.slug));

      expect(horrorShelf.more).toEqual(
        page.items.filter(({ game }) => !shown.has(game.slug)).slice(0, 29 - shown.size),
      );
      for (const shelf of shelves) {
        expect(shelf.items.length + shelf.more!.length).toBeLessThanOrEqual(29);
      }
    });

    it('responde 404 para a chave que não é uma lista atual do perfil', async () => {
      for (const key of ['genre:shooter', 'theme:nada', 'horror', 'genre:indie', 'GENRE:rpg']) {
        await expect(pageOf(key, 1, index)).rejects.toThrow(new NotFoundException(LIST_NOT_FOUND));
      }
    });
  });

  describe('prateleiras por jogo', () => {
    const index = shelfIndex();
    const small = withLists({ shelfMinItems: 1 });

    beforeEach(() => {
      for (const slug of SHELF_LIBRARY) rate(slug, 5);
    });

    it('vêm depois da principal, com o jogo de origem, sem repetir os jogos da página', async () => {
      const { main, shelves } = await execute(index, DiscoveryMode.BALANCED, small);
      const shown = [main, ...shelves].flatMap(({ items }) => items.map(({ game }) => game.slug));

      expect(shelves.slice(0, 2)).toMatchObject([
        {
          key: 'game:amnesia',
          kind: 'liked-game',
          feature: null,
          game: { slug: 'amnesia', name: 'amnesia', inCatalog: true },
        },
        { key: 'game:celeste', kind: 'liked-game', game: { slug: 'celeste' } },
      ]);
      expect(new Set(shown).size).toBe(shown.length);
    });

    it('o "ver mais" traz o jogo de origem, mesmo fora do catálogo', async () => {
      repository.outOfCatalog.add('celeste');
      const page = await pageOf('game:celeste', 1, index, small);

      expect(page).toMatchObject({
        key: 'game:celeste',
        feature: null,
        game: { slug: 'celeste', name: 'celeste', inCatalog: false },
      });
      expect(page.items.length).toBeGreaterThan(0);
    });

    it('responde 404 para o jogo que não gera prateleira', async () => {
      await expect(pageOf('game:hollow', 1, index, small)).rejects.toThrow(
        new NotFoundException(LIST_NOT_FOUND),
      );
    });

    it('as prateleiras de etiqueta trazem o título do vocabulário ou, sem ele, o nome', async () => {
      const featureOf = async (key: string) => (await pageOf(key, 1, index, small)).feature;

      expect(await featureOf('tag:difficult')).toMatchObject({
        name: 'Difícil',
        title: 'jogos difíceis',
      });
      expect(await featureOf('tag:roguelike')).toMatchObject({ title: 'roguelikes e roguelites' });
      expect(await featureOf('tag:platformer')).toMatchObject({ title: 'Plataforma' });
      expect(await featureOf('genre:rpg')).toMatchObject({ name: 'RPG', title: 'RPG' });
    });
  });

  describe('com etiquetas', () => {
    const tag = {
      type: 'TAG',
      slug: 'survival-horror',
      name: 'Terror de Sobrevivência',
      title: 'Terror de Sobrevivência',
    };

    beforeEach(() => {
      for (const slug of TAGGED_LIBRARY) rate(slug, 5);
    });

    it('a prateleira da etiqueta traz o nome gravado do vocabulário, e o "ver mais" também', async () => {
      const page = await pageOf('tag:survival-horror', 1, taggedIndex());

      expect(page).toMatchObject({ key: 'tag:survival-horror', feature: tag });
      expect(page.items.map(({ game }) => game.slug).sort()).toEqual(['scare-a', 'scare-b']);
    });

    it('o jogo da biblioteca fora do catálogo conta com as etiquetas gravadas', async () => {
      // Sem as etiquetas de scare-2, a etiqueta cobriria só scare-1 e perderia para Terror, que
      // também está em scare-2.
      repository.unindexedSources.set(gameId('scare-2'), {
        slug: 'scare-2',
        ...taggedGameOf('scare-2'),
      });
      const index = taggedIndex({ without: ['scare-2'] });

      expect((await pageOf('tag:survival-horror', 1, index)).feature).toEqual(tag);
      repository.unindexedSources.set(gameId('scare-2'), {
        slug: 'scare-2',
        features: taggedGameOf('scare-2').features.filter(({ type }) => type !== 'TAG'),
      });
      await expect(pageOf('tag:survival-horror', 1, index)).rejects.toThrow(
        new NotFoundException(LIST_NOT_FOUND),
      );
    });
  });

  describe('prévia do "experimentar" (B-105)', () => {
    const sizes = { mainSize: 20, shelves: 2 };
    const wide = withLists({ overviewMainSize: 20 });
    const favorites = SHELF_LIBRARY.map(gameId);
    const preferences = [featureId('horror')];

    const preview = (seed = 'u-1', mode: DiscoveryMode = DiscoveryMode.BALANCED) =>
      useCase(shelfIndex(), wide).preview(
        { gameIds: favorites, featureIds: preferences },
        mode,
        seed,
        sizes,
      );

    // Com a principal de 20, a base de teste não sobrava jogo para as prateleiras, e a versão
    // anterior deste teste comparava prateleiras vazias. Uma principal pequena deixa prateleiras de
    // verdade para comparar.
    it.each(
      [DiscoveryMode.POPULAR, DiscoveryMode.BALANCED, DiscoveryMode.DISCOVERY].flatMap((mode) =>
        [6, 3].map((mainSize) => [mode, mainSize] as const),
      ),
    )(
      'é a visão geral de uma conta com os jogos em favoritos e os mesmos gostos, com a mesma semente (%s, principal de %i)',
      async (mode, mainSize) => {
        const config = withLists({
          overviewMainSize: mainSize,
          overviewShelfSize: 2,
          shelfMinItems: 1,
        });
        for (const slug of SHELF_LIBRARY) list(slug, ListType.FAVORITE, 1_000);
        repository.state.preferenceFeatureIds.push(...preferences);
        const account = await useCase(shelfIndex(), config).overview('u-1', mode);
        const previewed = await useCase(shelfIndex(), config).preview(
          { gameIds: favorites, featureIds: preferences },
          mode,
          'u-1',
          { mainSize, shelves: sizes.shelves },
        );

        expect(previewed.shelves).toHaveLength(sizes.shelves);
        expect(repository.backdropSlugs).toHaveLength(1);
        expect(previewed).toEqual({
          ...account,
          main: { ...account.main, items: account.main.items.map(withoutBackdrop) },
          shelves: account.shelves
            .filter(({ kind }) => kind !== 'upcoming')
            .slice(0, sizes.shelves)
            .map(withoutMore),
        });
        expect(previewed.shelves.every((shelf) => shelf.more === undefined)).toBe(true);
      },
    );

    it('não traz "Em breve", que na visão geral da conta vem logo depois da principal (B-112)', async () => {
      const config = withLists({ overviewMainSize: 3, overviewShelfSize: 3, shelfMinItems: 1 });
      for (const slug of TASTE_LIBRARY) list(slug, ListType.FAVORITE, 1_000);
      const account = await useCase(tasteIndex(), config).overview('u-1', DiscoveryMode.BALANCED);
      const previewed = await useCase(tasteIndex(), config).preview(
        { gameIds: TASTE_LIBRARY.map(gameId), featureIds: [] },
        DiscoveryMode.BALANCED,
        'u-1',
        { mainSize: 3, shelves: 2 },
      );

      expect(account.shelves[0]!.kind).toBe('upcoming');
      expect(previewed.shelves).toHaveLength(2);
      expect(previewed.shelves.map(({ kind }) => kind)).not.toContain('upcoming');
    });

    it('traz até 20 jogos na principal e até 2 prateleiras, sem ler a conta', async () => {
      const findUserState = jest.spyOn(repository, 'findUserState');
      const { main, shelves } = await preview();

      expect(main.items.length).toBeLessThanOrEqual(20);
      expect(main.items.length).toBeGreaterThan(5);
      expect(shelves.length).toBeLessThanOrEqual(2);
      expect(findUserState).not.toHaveBeenCalled();
    });

    it('com o índice carregando, responde 503', async () => {
      await expect(
        useCase(null).preview({ gameIds: favorites, featureIds: [] }, 'BALANCED', 's', sizes),
      ).rejects.toThrow(new ServiceUnavailableException(INDEX_UNAVAILABLE));
    });
  });
});
