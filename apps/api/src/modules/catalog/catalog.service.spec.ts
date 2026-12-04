import { CollectionPageQuerySchema, GameSearchQuerySchema } from '@indie/contracts';
import { NotFoundException } from '@nestjs/common';
import type {
  CatalogRepository,
  CollectionGamesRow,
  CollectionSummaryRow,
  CountryCountRow,
  FeatureCountRow,
  GameDetailRow,
  GameSummaryRow,
} from './catalog.repository';
import { CatalogService } from './catalog.service';
import { FeatureLabels, featureLabelsConfigSchema } from './feature-labels';
import { type PlatformCountRow, WhereToPlay } from './where-to-play';

const labels = new FeatureLabels(
  featureLabelsConfigSchema.parse({
    labelsRationale: 'motivo',
    labels: {
      GENRE: { adventure: 'Aventura', puzzle: 'Quebra-cabeça', indie: 'Indie' },
      THEME: { horror: 'Terror' },
    },
    hiddenFromFilters: { GENRE: ['indie'], THEME: [] },
    hiddenRationale: 'motivo',
  }),
);

const genre = (slug: string, name: string) => ({ feature: { slug, name } });

const celeste: GameSummaryRow = {
  slug: 'celeste',
  name: 'Celeste',
  coverImageId: 'co3byy',
  releaseStatus: 'RELEASED',
  firstReleaseDate: new Date('2018-01-25T00:00:00Z'),
  releaseDatePrecision: 'DAY',
  steamReviewTotal: null,
  steamReviewPercent: null,
  features: [genre('puzzle', 'Puzzle'), genre('indie', 'Indie'), genre('adventure', 'Adventure')],
};

const feature = (type: 'GENRE' | 'THEME' | 'TAG', slug: string, name: string, rank?: number) => ({
  rank: rank ?? null,
  feature: { type, slug, name },
});

const company = (name: string, isDeveloper: boolean, isPublisher: boolean) => ({
  isDeveloper,
  isPublisher,
  company: { name },
});

const language = (locale: string, namePt: string, support: Partial<Record<string, boolean>>) => ({
  interface: false,
  subtitles: false,
  audio: false,
  ...support,
  language: { locale, namePt },
});

const store = (name: string, button = true) => ({ name, button });

// Só PC e Switch têm nome curto no arquivo; Nintendo eShop e itch.io ficam sem botão.
const whereToPlay = new WhereToPlay(
  {
    namesRationale: 'motivo',
    names: [
      { igdbId: 6, igdbName: 'PC (Microsoft Windows)', name: 'PC' },
      { igdbId: 130, igdbName: 'Nintendo Switch', name: 'Switch' },
    ],
  },
  {
    stores: {
      APP_STORE: store('App Store'),
      EPIC: store('Epic Games Store'),
      GOG: store('GOG'),
      GOOGLE_PLAY: store('Google Play'),
      ITCH: store('itch.io', false),
      MICROSOFT: store('Microsoft Store'),
      NINTENDO: store('Nintendo eShop', false),
      PLAYSTATION: store('PlayStation Store'),
      STEAM: store('Steam'),
    },
    buttonRationale: 'motivo',
    namesRationale: 'motivo',
  },
);

const platform = (igdbId: number, slug: string, name: string, abbreviation: string | null) => ({
  platform: { igdbId, slug, name, abbreviation },
});

const celesteDetail: GameDetailRow = {
  slug: 'celeste',
  name: 'Celeste',
  coverImageId: 'co3byy',
  releaseStatus: 'RELEASED',
  steamReviewTotal: 230,
  steamReviewPercent: 87,
  firstReleaseDate: new Date('2018-01-25T00:00:00Z'),
  releaseDatePrecision: 'DAY',
  summary: 'Ajude Madeline a escalar a montanha.',
  storeUrl: 'https://www.celestegame.com',
  studioCountrySource: 'WIKIDATA',
  studioCountry: { alpha2: 'CA', namePt: 'Canadá' },
  steamAppId: 504230,
  tagSource: 'STEAM',
  features: [
    feature('GENRE', 'puzzle', 'Puzzle'),
    feature('TAG', 'difficult', 'Difícil', 2),
    feature('GENRE', 'indie', 'Indie'),
    feature('THEME', 'horror', 'Horror'),
    feature('TAG', 'precision-platformer', 'Plataforma de Precisão', 1),
    feature('GENRE', 'adventure', 'Adventure'),
  ],
  companies: [
    company('Maddy Makes Games', true, true),
    company('Extremely OK Games', true, false),
    company('Annapurna', false, true),
  ],
  languages: [
    language('pt-BR', 'Português (Brasil)', { interface: true, subtitles: true }),
    language('en-US', 'Inglês', { interface: true, subtitles: true, audio: true }),
  ],
  collections: [],
  platforms: [
    platform(130, 'switch', 'Nintendo Switch', 'Switch'),
    platform(6, 'win', 'PC (Microsoft Windows)', 'PC'),
    platform(14, 'mac', 'Mac', 'Mac'),
  ],
  storeLinks: [
    { store: 'STEAM', url: 'https://store.steampowered.com/app/504230' },
    { store: 'NINTENDO', url: 'https://www.nintendo.com/us/store/products/celeste-switch/' },
    { store: 'GOG', url: 'https://www.gog.com/en/game/celeste' },
    { store: 'EPIC', url: 'https://store.epicgames.com/p/celeste' },
  ],
  media: [
    { kind: 'SCREENSHOT', externalId: 'sc1', name: null },
    { kind: 'SCREENSHOT', externalId: 'sc2', name: null },
    { kind: 'ARTWORK', externalId: 'ar1', name: null },
    { kind: 'VIDEO', externalId: 'aaaaaaaaaaa', name: 'Trailer' },
  ],
};

class FakeCatalog implements Pick<
  CatalogRepository,
  | 'searchGames'
  | 'countGamesByFeature'
  | 'findGameBySlug'
  | 'countGamesByCountry'
  | 'countGamesByPlatform'
  | 'listCollections'
  | 'findCollectionGames'
  | 'listSitemapSlugs'
> {
  constructor(
    private readonly games: { total: number; games: GameSummaryRow[] },
    private readonly features: FeatureCountRow[] = [],
    private readonly detail: GameDetailRow | null = null,
    private readonly countries: CountryCountRow[] = [],
    private readonly collections: CollectionSummaryRow[] = [],
    private readonly collectionGames: CollectionGamesRow | null = null,
    private readonly platforms: PlatformCountRow[] = [],
    private readonly sitemap = { games: [] as string[], collections: [] as string[] },
  ) {}

  listSitemapSlugs() {
    return Promise.resolve(this.sitemap);
  }

  countGamesByPlatform() {
    return Promise.resolve(this.platforms);
  }

  listCollections() {
    return Promise.resolve(this.collections);
  }

  findCollectionGames() {
    return Promise.resolve(this.collectionGames);
  }

  countGamesByCountry() {
    return Promise.resolve(this.countries);
  }

  findGameBySlug() {
    return Promise.resolve(this.detail);
  }

  searchGames() {
    return Promise.resolve(this.games);
  }

  countGamesByFeature() {
    return Promise.resolve(this.features);
  }
}

const service = (catalog: FakeCatalog) =>
  new CatalogService(catalog as unknown as CatalogRepository, labels, 20, new Map(), whereToPlay);

describe('CatalogService', () => {
  describe('searchGames', () => {
    it('monta a página com o total de páginas', async () => {
      const query = GameSearchQuerySchema.parse({ page: '2', pageSize: '10' });

      const page = await service(new FakeCatalog({ total: 21, games: [] })).searchGames(query);

      expect(page).toEqual({ items: [], page: 2, pageSize: 10, total: 21, totalPages: 3 });
    });

    it('sem resultados, tem zero páginas', async () => {
      const query = GameSearchQuerySchema.parse({});

      const page = await service(new FakeCatalog({ total: 0, games: [] })).searchGames(query);

      expect(page.totalPages).toBe(0);
    });

    it('traduz os gêneros, tira o Indie e ordena pelo nome em português', async () => {
      const query = GameSearchQuerySchema.parse({});

      const page = await service(new FakeCatalog({ total: 1, games: [celeste] })).searchGames(
        query,
      );

      expect(page.items).toEqual([
        {
          slug: 'celeste',
          name: 'Celeste',
          coverImageId: 'co3byy',
          releaseStatus: 'RELEASED',
          firstReleaseDate: '2018-01-25',
          releaseDatePrecision: 'DAY',
          genres: [
            { slug: 'adventure', name: 'Aventura' },
            { slug: 'puzzle', name: 'Quebra-cabeça' },
          ],
          steamReviews: null,
        },
      ]);
    });

    it('jogo sem data de lançamento sai com data nula', async () => {
      const query = GameSearchQuerySchema.parse({});
      const undated = { ...celeste, firstReleaseDate: null };

      const page = await service(new FakeCatalog({ total: 1, games: [undated] })).searchGames(
        query,
      );

      expect(page.items[0]?.firstReleaseDate).toBeNull();
      expect(page.items[0]?.releaseDatePrecision).toBeNull();
    });

    it('jogo com data "a definir" sai sem data e sem precisão', async () => {
      const query = GameSearchQuerySchema.parse({});
      const tbd = {
        ...celeste,
        releaseStatus: 'UPCOMING' as const,
        firstReleaseDate: new Date('2027-12-31T00:00:00Z'),
        releaseDatePrecision: 'TBD' as const,
      };

      const page = await service(new FakeCatalog({ total: 1, games: [tbd] })).searchGames(query);

      expect(page.items[0]).toMatchObject({ firstReleaseDate: null, releaseDatePrecision: null });
    });

    it('passa adiante a precisão e o acesso antecipado', async () => {
      const query = GameSearchQuerySchema.parse({ status: 'early-access' });
      const early = {
        ...celeste,
        releaseStatus: 'EARLY_ACCESS' as const,
        releaseDatePrecision: 'QUARTER' as const,
      };

      const page = await service(new FakeCatalog({ total: 1, games: [early] })).searchGames(query);

      expect(page.items[0]).toMatchObject({
        releaseStatus: 'EARLY_ACCESS',
        firstReleaseDate: '2018-01-25',
        releaseDatePrecision: 'QUARTER',
      });
    });

    describe('acesso antecipado com data cujo período ainda não começou', () => {
      beforeEach(() => {
        jest.useFakeTimers({ now: new Date('2026-12-03T12:00:00Z') });
      });
      afterEach(() => jest.useRealTimers());

      const dateOf = async (
        firstReleaseDate: string,
        releaseDatePrecision: GameSummaryRow['releaseDatePrecision'],
        releaseStatus: GameSummaryRow['releaseStatus'] = 'EARLY_ACCESS',
      ) => {
        const game = {
          ...celeste,
          releaseStatus,
          firstReleaseDate: new Date(`${firstReleaseDate}T00:00:00Z`),
          releaseDatePrecision,
        };
        const page = await service(new FakeCatalog({ total: 1, games: [game] })).searchGames(
          GameSearchQuerySchema.parse({}),
        );
        return page.items[0]?.firstReleaseDate;
      };

      it.each([
        ['2027-04-01', 'DAY'],
        ['2027-01-01', 'DAY'],
        ['2027-03-31', 'QUARTER'],
        ['2027-12-31', 'YEAR'],
        ['2027-01-01', null],
      ] as const)('sai sem data (%s, %s)', async (date, precision) => {
        expect(await dateOf(date, precision)).toBeNull();
      });

      it.each([
        ['2026-12-31', 'YEAR'],
        ['2026-12-31', 'QUARTER'],
        ['2026-12-01', 'MONTH'],
        ['2026-12-03', 'DAY'],
      ] as const)('com o período já começado, mantém a data (%s, %s)', async (date, precision) => {
        expect(await dateOf(date, precision)).toBe(date);
      });

      it('só no acesso antecipado: "Em breve" mantém a data prevista', async () => {
        expect(await dateOf('2027-04-01', 'DAY', 'UPCOMING')).toBe('2027-04-01');
      });
    });
  });

  describe('findGame', () => {
    const findGame = (detail: GameDetailRow | null) =>
      service(new FakeCatalog({ total: 0, games: [] }, [], detail)).findGame('celeste');

    it('monta a ficha com atributos em português, empresas por papel, país e idiomas', async () => {
      expect(await findGame(celesteDetail)).toEqual({
        slug: 'celeste',
        name: 'Celeste',
        coverImageId: 'co3byy',
        releaseStatus: 'RELEASED',
        firstReleaseDate: '2018-01-25',
        releaseDatePrecision: 'DAY',
        genres: [
          { slug: 'adventure', name: 'Aventura' },
          { slug: 'puzzle', name: 'Quebra-cabeça' },
        ],
        steamReviews: { total: 230, percentPositive: 87 },
        summary: 'Ajude Madeline a escalar a montanha.',
        themes: [{ slug: 'horror', name: 'Terror' }],
        tags: [
          { slug: 'precision-platformer', name: 'Plataforma de Precisão' },
          { slug: 'difficult', name: 'Difícil' },
        ],
        tagSource: 'STEAM',
        steamAppId: 504230,
        developers: ['Extremely OK Games', 'Maddy Makes Games'],
        publishers: ['Annapurna', 'Maddy Makes Games'],
        studioCountry: { code: 'CA', name: 'Canadá', source: 'WIKIDATA' },
        languages: [
          { locale: 'en-US', name: 'Inglês', interface: true, subtitles: true, audio: true },
          {
            locale: 'pt-BR',
            name: 'Português (Brasil)',
            interface: true,
            subtitles: true,
            audio: false,
          },
        ],
        officialUrl: 'https://www.celestegame.com',
        collections: [],
        platforms: [
          { slug: 'mac', name: 'Mac' },
          { slug: 'win', name: 'PC' },
          { slug: 'switch', name: 'Switch' },
        ],
        stores: [
          { store: 'EPIC', name: 'Epic Games Store', url: 'https://store.epicgames.com/p/celeste' },
          { store: 'GOG', name: 'GOG', url: 'https://www.gog.com/en/game/celeste' },
          { store: 'STEAM', name: 'Steam', url: 'https://store.steampowered.com/app/504230' },
        ],
        media: {
          screenshots: ['sc1', 'sc2'],
          artwork: 'ar1',
          videos: [{ youtubeId: 'aaaaaaaaaaa', name: 'Trailer' }],
        },
      });
    });

    it('"Onde jogar": nome curto do arquivo, senão a abreviação da IGDB, senão o nome', async () => {
      const detail = await findGame({
        ...celesteDetail,
        platforms: [
          platform(6, 'win', 'PC (Microsoft Windows)', 'PC'),
          platform(49, 'xboxone', 'Xbox One', 'XONE'),
          platform(384, 'oculus-quest', 'Oculus Quest', null),
        ],
      });

      expect(detail.platforms).toEqual([
        { slug: 'oculus-quest', name: 'Oculus Quest' },
        { slug: 'win', name: 'PC' },
        { slug: 'xboxone', name: 'XONE' },
      ]);
    });

    it('"Onde jogar": só as lojas com botão, em ordem alfabética do nome', async () => {
      const detail = await findGame({
        ...celesteDetail,
        storeLinks: [
          { store: 'ITCH', url: 'https://maddy.itch.io/celeste' },
          { store: 'PLAYSTATION', url: 'https://store.playstation.com/concept/1' },
          { store: 'APP_STORE', url: 'https://apps.apple.com/app/id1' },
        ],
      });

      expect(detail.stores.map(({ store }) => store)).toEqual(['APP_STORE', 'PLAYSTATION']);
    });

    it('sem plataforma nem loja, as listas vêm vazias', async () => {
      const detail = await findGame({ ...celesteDetail, platforms: [], storeLinks: [] });

      expect(detail).toMatchObject({ platforms: [], stores: [] });
    });

    it('sem mídia, as listas vêm vazias e a arte nula', async () => {
      const detail = await findGame({ ...celesteDetail, media: [] });

      expect(detail.media).toEqual({ screenshots: [], artwork: null, videos: [] });
    });

    it('deixa de fora o id de mídia fora do formato, sem derrubar a ficha', async () => {
      const detail = await findGame({
        ...celesteDetail,
        media: [
          { kind: 'SCREENSHOT', externalId: 'sc1', name: null },
          { kind: 'SCREENSHOT', externalId: '../x', name: null },
          { kind: 'ARTWORK', externalId: 'a b', name: null },
          { kind: 'VIDEO', externalId: 'curto', name: 'Trailer' },
        ],
      });

      expect(detail.media).toEqual({ screenshots: ['sc1'], artwork: null, videos: [] });
    });

    it('sem site oficial, o link de loja do storeUrl não vira "Página oficial"', async () => {
      for (const storeUrl of [
        'https://store.steampowered.com/app/504230/Celeste/',
        'https://maddy.itch.io/celeste',
        'https://www.nintendo.com/us/store/products/celeste-switch/',
      ]) {
        expect((await findGame({ ...celesteDetail, storeUrl })).officialUrl).toBeNull();
      }
    });

    it('traz as coleções do jogo na ordem em que o repositório as lê', async () => {
      const detail = await findGame({
        ...celesteDetail,
        collections: [
          { collection: { slug: 'japao', name: 'Japão' } },
          { collection: { slug: 'mitologia-nordica', name: 'Mitologia nórdica' } },
        ],
      });

      expect(detail.collections).toEqual([
        { slug: 'japao', name: 'Japão' },
        { slug: 'mitologia-nordica', name: 'Mitologia nórdica' },
      ]);
    });

    it('sem país, empresas, idiomas e link, devolve vazio e nulo', async () => {
      const detail = await findGame({
        ...celesteDetail,
        studioCountry: null,
        studioCountrySource: null,
        companies: [],
        languages: [],
        storeUrl: null,
      });

      expect(detail).toMatchObject({
        developers: [],
        publishers: [],
        studioCountry: null,
        languages: [],
        officialUrl: null,
      });
    });

    it.each(['javascript:alert(1)', 'ftp://celeste.example', 'não é link'])(
      'descarta link que não é endereço web: %s',
      async (storeUrl) => {
        expect((await findGame({ ...celesteDetail, storeUrl })).officialUrl).toBeNull();
      },
    );

    it('as etiquetas da reserva da IGDB, sem posição, saem em ordem alfabética', async () => {
      const detail = await findGame({
        ...celesteDetail,
        steamAppId: null,
        tagSource: 'IGDB',
        features: [
          feature('TAG', 'roguelike', 'Roguelike'),
          feature('TAG', 'metroidvania', 'Metroidvania'),
        ],
      });

      expect(detail).toMatchObject({
        tags: [
          { slug: 'metroidvania', name: 'Metroidvania' },
          { slug: 'roguelike', name: 'Roguelike' },
        ],
        tagSource: 'IGDB',
        steamAppId: null,
      });
    });

    it('jogo inexistente ou fora do catálogo responde 404', async () => {
      await expect(findGame(null)).rejects.toThrow(new NotFoundException('Jogo não encontrado.'));
    });
  });

  describe('coleções', () => {
    const noGames = { total: 0, games: [] };
    const brasil = { slug: 'brasil', name: 'Brasil', description: 'Folclore e história' };

    it('lista as coleções com a contagem e as capas', async () => {
      const catalog = new FakeCatalog(
        noGames,
        [],
        null,
        [],
        [{ ...brasil, _count: { games: 12 }, games: [{ game: { coverImageId: 'co1' } }] }],
      );

      expect(await service(catalog).listCollections()).toEqual([
        { ...brasil, gameCount: 12, coverImageIds: ['co1'] },
      ]);
    });

    it('monta a página da coleção com os jogos em português', async () => {
      const query = CollectionPageQuerySchema.parse({ page: '2', pageSize: '1' });
      const catalog = new FakeCatalog(noGames, [], null, [], [], {
        collection: brasil,
        total: 2,
        games: [celeste],
      });

      const detail = await service(catalog).findCollection('brasil', query);

      expect(detail).toMatchObject({
        ...brasil,
        games: { page: 2, pageSize: 1, total: 2, totalPages: 2 },
      });
      expect(detail.games.items[0]?.genres.map(({ name }) => name)).toEqual([
        'Aventura',
        'Quebra-cabeça',
      ]);
    });

    it.each<[string, CollectionGamesRow | null]>([
      ['inexistente', null],
      ['sem jogos no catálogo', { collection: brasil, total: 0, games: [] }],
    ])('coleção %s responde 404', async (_, found) => {
      const catalog = new FakeCatalog(noGames, [], null, [], [], found);

      await expect(
        service(catalog).findCollection('brasil', CollectionPageQuerySchema.parse({})),
      ).rejects.toThrow(new NotFoundException('Coleção não encontrada.'));
    });
  });

  describe('listCountries', () => {
    it('só lista países com pelo menos 20 jogos, pelo nome em português', async () => {
      const catalog = new FakeCatalog({ total: 0, games: [] }, [], null, [
        { alpha2: 'US', namePt: 'Estados Unidos', gameCount: 2042 },
        { alpha2: 'MY', namePt: 'Malásia', gameCount: 21 },
        { alpha2: 'PH', namePt: 'Filipinas', gameCount: 20 },
        { alpha2: 'UY', namePt: 'Uruguai', gameCount: 19 },
        { alpha2: 'BR', namePt: 'Brasil', gameCount: 251 },
      ]);

      expect(await service(catalog).listCountries()).toEqual([
        { code: 'BR', name: 'Brasil', gameCount: 251 },
        { code: 'US', name: 'Estados Unidos', gameCount: 2042 },
        { code: 'PH', name: 'Filipinas', gameCount: 20 },
        { code: 'MY', name: 'Malásia', gameCount: 21 },
      ]);
    });
  });

  describe('listSitemap', () => {
    it('ordena os slugs por código de caractere, sem depender da collation do banco', async () => {
      const catalog = new FakeCatalog({ total: 0, games: [] }, [], null, [], [], null, [], {
        games: ['outer-wilds', '1000xresist', 'celeste', '100-orange-juice'],
        collections: ['plataformas', 'brasil'],
      });

      expect(await service(catalog).listSitemap()).toEqual({
        games: ['100-orange-juice', '1000xresist', 'celeste', 'outer-wilds'],
        collections: ['brasil', 'plataformas'],
      });
    });
  });

  describe('listPlatforms', () => {
    it('só lista plataformas com pelo menos 20 jogos, com o nome curto da ficha, em ordem alfabética', async () => {
      const platform =
        (igdbId: number, slug: string, name: string, abbreviation: string | null) =>
        (gameCount: number) => ({ igdbId, slug, name, abbreviation, gameCount });
      const catalog = new FakeCatalog({ total: 0, games: [] }, [], null, [], [], null, [
        platform(130, 'switch', 'Nintendo Switch', 'Switch')(20),
        platform(167, 'ps5', 'PlayStation 5', 'PS5')(2581),
        platform(6, 'win', 'PC (Microsoft Windows)', 'PC')(22734),
        platform(72, 'ouya', 'Ouya', null)(38),
        platform(37, '3ds', 'Nintendo 3DS', '3DS')(84),
        platform(5, 'wii', 'Wii', 'Wii')(19),
      ]);

      expect(await service(catalog).listPlatforms()).toEqual([
        { slug: '3ds', name: '3DS', gameCount: 84 },
        { slug: 'ouya', name: 'Ouya', gameCount: 38 },
        { slug: 'win', name: 'PC', gameCount: 22734 },
        { slug: 'ps5', name: 'PS5', gameCount: 2581 },
        { slug: 'switch', name: 'Switch', gameCount: 20 },
      ]);
    });
  });

  describe('listFeatures', () => {
    it('traduz, esconde o Indie e ordena pelo nome em português', async () => {
      const catalog = new FakeCatalog({ total: 0, games: [] }, [
        { slug: 'puzzle', name: 'Puzzle', gameCount: 3 },
        { slug: 'indie', name: 'Indie', gameCount: 10 },
        { slug: 'adventure', name: 'Adventure', gameCount: 5 },
        { slug: 'new-genre', name: 'New Genre', gameCount: 1 },
      ]);

      const options = await service(catalog).listFeatures({ type: 'genre' });

      expect(options).toEqual([
        { slug: 'adventure', name: 'Aventura', gameCount: 5 },
        { slug: 'new-genre', name: 'New Genre', gameCount: 1 },
        { slug: 'puzzle', name: 'Quebra-cabeça', gameCount: 3 },
      ]);
    });

    it('as etiquetas já vêm em português e saem pelo nome', async () => {
      const catalog = new FakeCatalog({ total: 0, games: [] }, [
        { slug: 'roguelike', name: 'Roguelike', gameCount: 3 },
        { slug: 'cozy', name: 'Aconchegante', gameCount: 10 },
        { slug: 'action-rpg', name: 'RPG de Ação', gameCount: 5 },
        { slug: 'difficult', name: 'Difícil', gameCount: 2 },
      ]);

      expect(
        (await service(catalog).listFeatures({ type: 'tag' })).map(({ name }) => name),
      ).toEqual(['Aconchegante', 'Difícil', 'Roguelike', 'RPG de Ação']);
    });

    it('as etiquetas levam os nomes de antes; gêneros e temas não têm', async () => {
      const catalog = new FakeCatalog({ total: 0, games: [] }, [
        { slug: 'difficult', name: 'Difícil', gameCount: 2 },
        { slug: 'roguelike', name: 'Roguelike', gameCount: 3 },
      ]);
      const withAliases = new CatalogService(
        catalog as unknown as CatalogRepository,
        labels,
        20,
        new Map([['difficult', ['Impiedoso']]]),
        whereToPlay,
      );

      expect(await withAliases.listFeatures({ type: 'tag' })).toEqual([
        { slug: 'difficult', name: 'Difícil', gameCount: 2, aliases: ['Impiedoso'] },
        { slug: 'roguelike', name: 'Roguelike', gameCount: 3, aliases: [] },
      ]);
      expect((await withAliases.listFeatures({ type: 'genre' }))[0]).not.toHaveProperty('aliases');
    });
  });
});
