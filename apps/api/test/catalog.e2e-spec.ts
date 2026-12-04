import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  ApiErrorSchema,
  CollectionDetailSchema,
  CollectionSummarySchema,
  GameDetailSchema,
  GamePageSchema,
  PlatformOptionSchema,
  SitemapSchema,
} from '@indie/contracts';
import request from 'supertest';
import type { App } from 'supertest/types';
import { seedReferenceData } from '../prisma/seed/reference-data';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import {
  MediaKind,
  ReleaseStatus,
  Store,
  StudioCountrySource,
  TagSource,
} from '../src/generated/prisma/client';
import { FILTER_OPTION_MIN_GAMES } from '../src/modules/catalog/catalog.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { CatalogBuilder } from './support/catalog-builder';
import { contentIndexLoaded } from './support/content-index';

const PC = { igdbId: 6, slug: 'win', name: 'PC (Microsoft Windows)', abbreviation: 'PC' };
const MAC = { igdbId: 14, slug: 'mac', name: 'Mac', abbreviation: 'Mac' };
const SWITCH = { igdbId: 130, slug: 'switch', name: 'Nintendo Switch', abbreviation: 'Switch' };
const PS5 = { igdbId: 167, slug: 'ps5', name: 'PlayStation 5', abbreviation: 'PS5' };

describe('Catálogo', () => {
  let app: INestApplication<App>;
  const gameIds = new Map<string, string>();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FILTER_OPTION_MIN_GAMES)
      .useValue(2)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    await contentIndexLoaded(app);

    const prisma = app.get(PrismaService);
    await prisma.$executeRaw`
      TRUNCATE "IngestionRun", "Game", "Company", "Feature", "Collection", "Platform" CASCADE`;
    await seedReferenceData(prisma);
    const catalog = new CatalogBuilder(prisma);
    const { UPCOMING } = ReleaseStatus;
    const { IGDB } = StudioCountrySource;
    const english = { locale: 'en-US', interface: true, subtitles: true, audio: true };
    for (const game of [
      {
        name: 'Celeste',
        genres: ['Platform', 'Adventure', 'Indie'],
        themes: ['Action'],
        popularity: 0.9,
        releasedOn: '2018-01-25',
        storeUrl: 'https://www.celestegame.com',
        tags: ['Precision Platformer', 'Difficult'],
        steamAppId: 504230,
        steamReviews: { total: 230, percentPositive: 87 },
        studioCountry: { alpha2: 'CA', source: StudioCountrySource.IGDB },
        developers: ['Maddy Makes Games', 'Extremely OK Games'],
        publishers: ['Maddy Makes Games'],
        languages: [
          { locale: 'pt-BR', interface: true, subtitles: true },
          { locale: 'en-US', interface: true, subtitles: true, audio: true },
        ],
        platforms: [SWITCH, PC, MAC],
        stores: [
          { store: Store.STEAM, url: 'https://store.steampowered.com/app/504230' },
          {
            store: Store.NINTENDO,
            url: 'https://www.nintendo.com/us/store/products/celeste-switch/',
          },
          { store: Store.GOG, url: 'https://www.gog.com/en/game/celeste' },
        ],
        media: [
          { kind: MediaKind.SCREENSHOT, position: 1, externalId: 'sc2' },
          { kind: MediaKind.SCREENSHOT, position: 0, externalId: 'sc1' },
          { kind: MediaKind.ARTWORK, position: 0, externalId: 'ar1' },
          { kind: MediaKind.VIDEO, position: 1, externalId: 'bbbbbbbbbbb', name: 'Gameplay' },
          { kind: MediaKind.VIDEO, position: 0, externalId: 'aaaaaaaaaaa', name: 'Trailer' },
        ],
      },
      {
        name: 'Hollow Knight',
        genres: ['Platform', 'Adventure', 'Indie'],
        themes: ['Action', 'Fantasy'],
        tags: ['Metroidvania', 'Difficult'],
        popularity: 0.8,
        releasedOn: '2017-02-24',
        storeUrl: 'https://store.steampowered.com/app/367520/Hollow_Knight/',
        platforms: [PC],
        studioCountry: { alpha2: 'AU', source: IGDB },
        languages: [english],
      },
      {
        name: 'Hollow Knight: Silksong',
        genres: ['Platform', 'Adventure', 'Indie'],
        themes: ['Fantasy'],
        status: UPCOMING,
        popularity: 0.95,
      },
      {
        name: 'Outer Wilds',
        genres: ['Adventure', 'Puzzle', 'Indie'],
        themes: ['Science fiction'],
        tags: ['Space', 'Exploration'],
        tagSource: TagSource.IGDB,
        popularity: 0.5,
        releasedOn: '2019-05-28',
        platforms: [PC, PS5],
        studioCountry: { alpha2: 'US', source: IGDB },
        languages: [english, { locale: 'pt-PT', interface: true }],
      },
      {
        name: 'Baba Is You',
        genres: ['Puzzle', 'Indie'],
        popularity: 0.5,
        platforms: [SWITCH],
        releasedOn: '2019-03-13',
        studioCountry: { alpha2: 'FI', source: StudioCountrySource.WIKIDATA },
        languages: [english],
      },
      {
        name: '100% Orange Juice',
        genres: ['Card & Board Game', 'Indie'],
        releasedOn: '2014-05-14',
        studioCountry: { alpha2: 'JP', source: IGDB },
      },
      {
        name: '1000xResist',
        genres: ['Adventure', 'Indie'],
        popularity: 0.2,
        platforms: [PS5],
        releasedOn: '2024-05-09',
        studioCountry: { alpha2: 'US', source: IGDB },
        languages: [english, { locale: 'pt-BR', audio: true }],
      },
      {
        name: 'Jogo Rejeitado',
        genres: ['Puzzle', 'Indie'],
        themes: ['Horror'],
        tags: ['Souls-like'],
        popularity: 1,
        inCatalog: false,
        platforms: [PS5, SWITCH],
        studioCountry: { alpha2: 'CA', source: IGDB },
        languages: [{ locale: 'pt-BR', interface: true }],
      },
    ]) {
      const { id } = await catalog.game(game);
      gameIds.set(game.name, id);
    }
    const collection = (slug: string, sortOrder: number, gameNames: string[]) =>
      prisma.collection.create({
        data: {
          slug,
          name: `Coleção ${slug}`,
          description: `Descrição de ${slug}`,
          sortOrder,
          games: { create: gameNames.map((name) => ({ gameId: gameIds.get(name)! })) },
        },
      });
    await collection('plataformas', 1, [
      'Celeste',
      'Hollow Knight',
      'Hollow Knight: Silksong',
      'Jogo Rejeitado',
    ]);
    await collection('quebra-cabecas', 0, ['Outer Wilds', 'Baba Is You']);
    await collection('so-fora-do-catalogo', 2, ['Jogo Rejeitado']);
  });

  afterAll(() => app.close());

  const games = async (query: Record<string, string | string[]> = {}) => {
    const response = await request(app.getHttpServer()).get('/api/games').query(query).expect(200);
    return GamePageSchema.parse(response.body);
  };
  const names = async (query: Record<string, string | string[]> = {}) =>
    (await games(query)).items.map(({ name }) => name);

  describe('GET /api/games', () => {
    it('é público e mostra só jogos do catálogo, dos mais populares, com desempate pelo nome', async () => {
      expect(await names()).toEqual([
        'Hollow Knight: Silksong',
        'Celeste',
        'Hollow Knight',
        'Baba Is You',
        'Outer Wilds',
        '1000xResist',
        '100% Orange Juice',
      ]);
    });

    it('cada jogo traz capa, situação, data e gêneros em português, sem o Indie', async () => {
      const { items } = await games({ q: 'celeste' });

      expect(items).toEqual([
        {
          slug: 'celeste',
          name: 'Celeste',
          coverImageId: 'cover-celeste',
          releaseStatus: 'RELEASED',
          firstReleaseDate: '2018-01-25',
          releaseDatePrecision: null,
          genres: [
            { slug: 'adventure', name: 'Aventura' },
            { slug: 'platform', name: 'Plataforma' },
          ],
          steamReviews: { total: 230, percentPositive: 87 },
        },
      ]);
    });

    it('busca parte do nome sem diferenciar maiúsculas', async () => {
      expect(await names({ q: 'KNIGHT' })).toEqual(['Hollow Knight: Silksong', 'Hollow Knight']);
    });

    it('trata "%" digitado como texto, não como curinga', async () => {
      expect(await names({ q: '100%' })).toEqual(['100% Orange Juice']);
    });

    it('filtra por etiqueta; com duas, só traz jogos que têm as duas', async () => {
      expect(await names({ tag: 'difficult' })).toEqual(['Celeste', 'Hollow Knight']);
      expect(await names({ tag: ['difficult', 'metroidvania'] })).toEqual(['Hollow Knight']);
      expect(await names({ tag: 'space', genre: 'puzzle' })).toEqual(['Outer Wilds']);
      expect(await names({ tag: 'souls-like' })).toEqual([]);
    });

    it('com dois gêneros, só traz jogos que têm os dois', async () => {
      expect(await names({ genre: ['adventure', 'puzzle'] })).toEqual(['Outer Wilds']);
    });

    it('combina gênero, tema e situação', async () => {
      const query = { genre: 'platform', theme: 'fantasy' };

      expect(await names(query)).toEqual(['Hollow Knight: Silksong', 'Hollow Knight']);
      expect(await names({ ...query, status: 'released' })).toEqual(['Hollow Knight']);
      expect(await names({ ...query, status: 'upcoming' })).toEqual(['Hollow Knight: Silksong']);
    });

    it('acesso antecipado é uma situação à parte, com a precisão da data no resumo', async () => {
      const prisma = app.get(PrismaService);
      const hollowKnight = { slug: 'hollow-knight' };
      await prisma.game.update({
        where: hollowKnight,
        data: { releaseStatus: ReleaseStatus.EARLY_ACCESS, releaseDatePrecision: 'YEAR' },
      });
      try {
        const query = { genre: 'platform', theme: 'fantasy' };

        expect(await names({ ...query, status: 'early-access' })).toEqual(['Hollow Knight']);
        expect(await names({ ...query, status: 'released' })).toEqual([]);
        expect(await names({ ...query, status: 'upcoming' })).toEqual(['Hollow Knight: Silksong']);
        expect((await games({ ...query, status: 'early-access' })).items[0]).toMatchObject({
          releaseStatus: 'EARLY_ACCESS',
          firstReleaseDate: '2017-02-24',
          releaseDatePrecision: 'YEAR',
        });
      } finally {
        await prisma.game.update({
          where: hollowKnight,
          data: { releaseStatus: ReleaseStatus.RELEASED, releaseDatePrecision: null },
        });
      }
    });

    it('português: pt-BR ou pt-PT em qualquer tipo de suporte, nenhum ou não informado', async () => {
      expect(await names({ portuguese: 'yes' })).toEqual(['Celeste', 'Outer Wilds', '1000xResist']);
      expect(await names({ portuguese: 'no' })).toEqual(['Hollow Knight', 'Baba Is You']);
      expect(await names({ portuguese: 'unknown' })).toEqual([
        'Hollow Knight: Silksong',
        '100% Orange Juice',
      ]);
    });

    it('com dois países, basta o jogo ser de um deles', async () => {
      expect(await names({ country: ['us', 'JP'] })).toEqual([
        'Outer Wilds',
        '1000xResist',
        '100% Orange Juice',
      ]);
    });

    it('país não informado combina com outro país', async () => {
      expect(await names({ country: 'unknown' })).toEqual(['Hollow Knight: Silksong']);
      expect(await names({ country: ['unknown', 'CA'] })).toEqual([
        'Hollow Knight: Silksong',
        'Celeste',
      ]);
    });

    it('país sem jogos no catálogo devolve lista vazia', async () => {
      expect(await names({ country: 'BR' })).toEqual([]);
    });

    it('combina gênero, português e país', async () => {
      expect(await names({ genre: 'adventure', portuguese: 'yes', country: 'US' })).toEqual([
        'Outer Wilds',
        '1000xResist',
      ]);
    });

    it('com duas plataformas, basta o jogo rodar numa delas', async () => {
      expect(await names({ platform: ['ps5', 'switch'] })).toEqual([
        'Celeste',
        'Baba Is You',
        'Outer Wilds',
        '1000xResist',
      ]);
    });

    it('combina plataforma com busca, gênero, situação e país', async () => {
      expect(await names({ platform: 'win', genre: 'platform' })).toEqual([
        'Celeste',
        'Hollow Knight',
      ]);
      expect(await names({ platform: 'win', genre: 'adventure', country: 'US' })).toEqual([
        'Outer Wilds',
      ]);
      expect(await names({ platform: 'switch', q: 'baba' })).toEqual(['Baba Is You']);
      expect(await names({ platform: 'switch', status: 'upcoming' })).toEqual([]);
    });

    it('plataforma desconhecida não acha nada; junto de uma conhecida, vale a conhecida', async () => {
      expect(await games({ platform: 'nao-existe' })).toMatchObject({ items: [], total: 0 });
      expect(await names({ platform: ['nao-existe', 'ps5'] })).toEqual([
        'Outer Wilds',
        '1000xResist',
      ]);
    });

    it('não acha jogo fora do catálogo nem pelo nome', async () => {
      expect(await names({ q: 'rejeitado' })).toEqual([]);
    });

    it('filtro com slug desconhecido devolve lista vazia, não erro', async () => {
      expect(await games({ genre: 'nao-existe' })).toMatchObject({ items: [], total: 0 });
    });

    it('ordena pelos lançamentos mais recentes, com os jogos sem data no fim', async () => {
      expect(await names({ sort: 'newest' })).toEqual([
        '1000xResist',
        'Outer Wilds',
        'Baba Is You',
        'Celeste',
        'Hollow Knight',
        '100% Orange Juice',
        'Hollow Knight: Silksong',
      ]);
    });

    it('ordena pelo nome', async () => {
      expect(await names({ sort: 'name', genre: 'platform' })).toEqual([
        'Celeste',
        'Hollow Knight',
        'Hollow Knight: Silksong',
      ]);
    });

    it('pagina com total e total de páginas', async () => {
      const page = await games({ pageSize: '3', page: '3' });

      expect(page).toMatchObject({ page: 3, pageSize: 3, total: 7, totalPages: 3 });
      expect(page.items.map(({ name }) => name)).toEqual(['100% Orange Juice']);
    });

    it('página além do fim volta vazia, com o total certo', async () => {
      expect(await games({ pageSize: '3', page: '4' })).toMatchObject({ items: [], total: 7 });
    });

    it('aceita até 48 por página e recusa 49 com o formato de erro padrão', async () => {
      expect((await games({ pageSize: '48' })).pageSize).toBe(48);

      const response = await request(app.getHttpServer())
        .get('/api/games')
        .query({ pageSize: '49' });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        statusCode: 400,
        message: ['pageSize: O tamanho da página vai até 48.'],
      });
    });
  });

  describe('GET /api/games/:slug', () => {
    const game = (slug: string) => request(app.getHttpServer()).get(`/api/games/${slug}`);

    it('é público e traz a ficha com empresas, país, idiomas e link oficial, sem o Indie', async () => {
      const response = await game('celeste').expect(200);

      expect(GameDetailSchema.parse(response.body)).toEqual({
        slug: 'celeste',
        name: 'Celeste',
        coverImageId: 'cover-celeste',
        releaseStatus: 'RELEASED',
        firstReleaseDate: '2018-01-25',
        releaseDatePrecision: null,
        genres: [
          { slug: 'adventure', name: 'Aventura' },
          { slug: 'platform', name: 'Plataforma' },
        ],
        summary: 'Resumo de Celeste',
        themes: [{ slug: 'action', name: 'Ação' }],
        tags: [
          { slug: 'precision-platformer', name: 'Plataforma de Precisão' },
          { slug: 'difficult', name: 'Difícil' },
        ],
        tagSource: 'STEAM',
        steamAppId: 504230,
        steamReviews: { total: 230, percentPositive: 87 },
        developers: ['Extremely OK Games', 'Maddy Makes Games'],
        publishers: ['Maddy Makes Games'],
        studioCountry: { code: 'CA', name: 'Canadá', source: 'IGDB' },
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
        collections: [{ slug: 'plataformas', name: 'Coleção plataformas' }],
        platforms: [
          { slug: 'mac', name: 'Mac' },
          { slug: 'win', name: 'PC' },
          { slug: 'switch', name: 'Switch' },
        ],
        stores: [
          { store: 'GOG', name: 'GOG', url: 'https://www.gog.com/en/game/celeste' },
          { store: 'STEAM', name: 'Steam', url: 'https://store.steampowered.com/app/504230' },
        ],
        media: {
          screenshots: ['sc1', 'sc2'],
          artwork: 'ar1',
          videos: [
            { youtubeId: 'aaaaaaaaaaa', name: 'Trailer' },
            { youtubeId: 'bbbbbbbbbbb', name: 'Gameplay' },
          ],
        },
      });
    });

    it('"Onde jogar": a loja sem botão fica de fora, e a plataforma dela continua', async () => {
      const response = await game('celeste').expect(200);
      const { platforms, stores } = GameDetailSchema.parse(response.body);

      expect(platforms.map(({ name }) => name)).toContain('Switch');
      expect(stores.map(({ store }) => store)).not.toContain('NINTENDO');
    });

    it('"Onde jogar": plataforma sem loja, e o link de loja do storeUrl não vira página oficial', async () => {
      const response = await game('hollow-knight').expect(200);

      expect(GameDetailSchema.parse(response.body)).toMatchObject({
        platforms: [{ slug: 'win', name: 'PC' }],
        stores: [],
        officialUrl: null,
        media: { screenshots: [], artwork: null, videos: [] },
      });
    });

    it('traz as coleções do jogo na ordem do arquivo de curadoria', async () => {
      const prisma = app.get(PrismaService);
      await prisma.collection.update({
        where: { slug: 'quebra-cabecas' },
        data: { games: { create: { gameId: gameIds.get('Celeste')! } } },
      });
      try {
        const response = await game('celeste').expect(200);

        expect(GameDetailSchema.parse(response.body).collections).toEqual([
          { slug: 'quebra-cabecas', name: 'Coleção quebra-cabecas' },
          { slug: 'plataformas', name: 'Coleção plataformas' },
        ]);
      } finally {
        await prisma.collectionGame.deleteMany({
          where: { collection: { slug: 'quebra-cabecas' }, gameId: gameIds.get('Celeste')! },
        });
      }
    });

    it('jogo sem os dados opcionais traz listas vazias e nulos', async () => {
      const response = await game('hollow-knight-silksong').expect(200);

      expect(GameDetailSchema.parse(response.body)).toMatchObject({
        releaseStatus: 'UPCOMING',
        firstReleaseDate: null,
        developers: [],
        publishers: [],
        studioCountry: null,
        tags: [],
        tagSource: null,
        steamAppId: null,
        languages: [],
        officialUrl: null,
        platforms: [],
        stores: [],
      });
    });

    it('jogo sem coleção traz a lista vazia', async () => {
      const response = await game('1000xresist').expect(200);

      expect(GameDetailSchema.parse(response.body).collections).toEqual([]);
    });

    it('as etiquetas da reserva da IGDB vêm marcadas, em ordem alfabética', async () => {
      const response = await game('outer-wilds').expect(200);

      expect(GameDetailSchema.parse(response.body)).toMatchObject({
        tags: [
          { slug: 'space', name: 'Espacial' },
          { slug: 'exploration', name: 'Exploração' },
        ],
        tagSource: 'IGDB',
        steamAppId: null,
      });
    });

    it.each([
      ['slug inexistente', 'nao-existe'],
      ['jogo fora do catálogo', 'jogo-rejeitado'],
    ])('%s responde 404 no formato de erro padrão', async (_, slug) => {
      const response = await game(slug);

      expect(response.status).toBe(404);
      expect(ApiErrorSchema.safeParse(response.body).success).toBe(true);
      expect(response.body).toMatchObject({
        statusCode: 404,
        error: 'Not Found',
        message: 'Jogo não encontrado.',
      });
    });
  });

  describe('GET /api/collections', () => {
    it('é público e lista na ordem do arquivo, com a contagem e as capas dos jogos do catálogo', async () => {
      const response = await request(app.getHttpServer()).get('/api/collections').expect(200);

      expect(CollectionSummarySchema.array().parse(response.body)).toEqual([
        {
          slug: 'quebra-cabecas',
          name: 'Coleção quebra-cabecas',
          description: 'Descrição de quebra-cabecas',
          gameCount: 2,
          coverImageIds: ['cover-baba-is-you', 'cover-outer-wilds'],
        },
        {
          slug: 'plataformas',
          name: 'Coleção plataformas',
          description: 'Descrição de plataformas',
          gameCount: 3,
          coverImageIds: ['cover-hollow-knight-silksong', 'cover-celeste', 'cover-hollow-knight'],
        },
      ]);
    });
  });

  describe('GET /api/collections/:slug', () => {
    const collectionPage = (slug: string, query: Record<string, string> = {}) =>
      request(app.getHttpServer()).get(`/api/collections/${slug}`).query(query);

    it('é público e traz os jogos do catálogo, dos mais populares, sem os de fora', async () => {
      const response = await collectionPage('plataformas').expect(200);
      const detail = CollectionDetailSchema.parse(response.body);

      expect(detail).toMatchObject({
        slug: 'plataformas',
        name: 'Coleção plataformas',
        description: 'Descrição de plataformas',
        games: { page: 1, pageSize: 24, total: 3, totalPages: 1 },
      });
      expect(detail.games.items.map(({ name }) => name)).toEqual([
        'Hollow Knight: Silksong',
        'Celeste',
        'Hollow Knight',
      ]);
      expect(detail.games.items[1]?.genres).toEqual([
        { slug: 'adventure', name: 'Aventura' },
        { slug: 'platform', name: 'Plataforma' },
      ]);
    });

    it('pagina com total e total de páginas', async () => {
      const response = await collectionPage('plataformas', { page: '2', pageSize: '2' }).expect(
        200,
      );
      const { games } = CollectionDetailSchema.parse(response.body);

      expect(games).toMatchObject({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
      expect(games.items.map(({ name }) => name)).toEqual(['Hollow Knight']);
    });

    it.each(['nao-existe', 'so-fora-do-catalogo'])('responde 404 para %s', async (slug) => {
      const response = await collectionPage(slug).expect(404);

      expect(ApiErrorSchema.parse(response.body)).toMatchObject({
        statusCode: 404,
        message: 'Coleção não encontrada.',
      });
    });

    it('recusa página fora dos limites', async () => {
      const response = await collectionPage('plataformas', { pageSize: '49' });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/sitemap', () => {
    it('é público e lista em ordem alfabética os jogos do catálogo e as coleções com jogos nele', async () => {
      const response = await request(app.getHttpServer()).get('/api/sitemap').expect(200);

      expect(SitemapSchema.parse(response.body)).toEqual({
        games: [
          '100-orange-juice',
          '1000xresist',
          'baba-is-you',
          'celeste',
          'hollow-knight',
          'hollow-knight-silksong',
          'outer-wilds',
        ],
        collections: ['plataformas', 'quebra-cabecas'],
      });
    });
  });

  describe('GET /api/countries', () => {
    it('é público e só lista países com o mínimo de jogos do catálogo', async () => {
      const response = await request(app.getHttpServer()).get('/api/countries').expect(200);

      expect(response.body).toEqual([{ code: 'US', name: 'Estados Unidos', gameCount: 2 }]);
    });
  });

  describe('GET /api/platforms', () => {
    it('é público e só lista plataformas com o mínimo de jogos do catálogo, com o nome curto, em ordem alfabética', async () => {
      const response = await request(app.getHttpServer()).get('/api/platforms').expect(200);

      expect(PlatformOptionSchema.array().parse(response.body)).toEqual([
        { slug: 'win', name: 'PC', gameCount: 3 },
        { slug: 'ps5', name: 'PS5', gameCount: 2 },
        { slug: 'switch', name: 'Switch', gameCount: 2 },
      ]);
    });
  });

  describe('GET /api/features', () => {
    const features = (type: string) =>
      request(app.getHttpServer()).get('/api/features').query({ type });

    it('lista os gêneros em português, com quantos jogos do catálogo têm cada um, sem o Indie', async () => {
      const response = await features('genre').expect(200);

      expect(response.body).toEqual([
        { slug: 'adventure', name: 'Aventura', gameCount: 5 },
        { slug: 'card-board-game', name: 'Cartas e tabuleiro', gameCount: 1 },
        { slug: 'platform', name: 'Plataforma', gameCount: 3 },
        { slug: 'puzzle', name: 'Quebra-cabeça', gameCount: 2 },
      ]);
    });

    it('não oferece tema que só aparece em jogo fora do catálogo', async () => {
      const response = await features('theme').expect(200);

      expect(response.body).toEqual([
        { slug: 'action', name: 'Ação', gameCount: 2 },
        { slug: 'fantasy', name: 'Fantasia', gameCount: 2 },
        { slug: 'science-fiction', name: 'Ficção científica', gameCount: 1 },
      ]);
    });

    it('lista as etiquetas com o nome do vocabulário, os nomes de antes e a contagem, sem as de fora do catálogo', async () => {
      const response = await features('tag').expect(200);

      expect(response.body).toEqual([
        { slug: 'difficult', name: 'Difícil', gameCount: 2, aliases: ['Impiedoso'] },
        { slug: 'space', name: 'Espacial', gameCount: 1, aliases: [] },
        { slug: 'exploration', name: 'Exploração', gameCount: 1, aliases: [] },
        { slug: 'metroidvania', name: 'Metroidvania', gameCount: 1, aliases: [] },
        {
          slug: 'precision-platformer',
          name: 'Plataforma de Precisão',
          gameCount: 1,
          aliases: [],
        },
      ]);
    });

    it('recusa tipo desconhecido', async () => {
      const response = await features('keyword');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        message: ['type: Tipo deve ser genre, theme ou tag.'],
      });
    });
  });
});
