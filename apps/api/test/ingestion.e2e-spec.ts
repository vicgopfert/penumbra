import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { seedReferenceData } from '../prisma/seed/reference-data';
import { AppModule } from '../src/app.module';
import {
  FeatureType,
  IngestionStatus,
  ReviewFlagKind,
  TagSource,
} from '../src/generated/prisma/client';
import {
  type CollectionsConfig,
  readCollectionsConfig,
} from '../src/modules/ingestion/collections/collections.config';
import { IGDB_MEDIA_FIELDS } from '../src/modules/ingestion/igdb/game-media';
import { IgdbCatalogSource } from '../src/modules/ingestion/igdb/igdb-catalog.source';
import { igdbGameSchema } from '../src/modules/ingestion/igdb/igdb-game.schema';
import { mapIgdbGame } from '../src/modules/ingestion/igdb/igdb.mapper';
import { IgdbClient } from '../src/modules/ingestion/igdb/igdb.client';
import { evaluateIndieCriteria } from '../src/modules/ingestion/criteria/indie-criteria';
import { readVersionedIndieCriteria } from '../src/modules/ingestion/criteria/indie-criteria.config';
import { readIngestionConfig } from '../src/modules/ingestion/ingestion-config';
import { readIngestionReview } from '../src/modules/ingestion/review-flags/ingestion-review.config';
import { IngestionRepository } from '../src/modules/ingestion/persistence/ingestion.repository';
import {
  type IngestionSettings,
  RunIngestionUseCase,
} from '../src/modules/ingestion/run-ingestion.use-case';
import { WikidataCountrySource } from '../src/modules/ingestion/wikidata/wikidata-country.source';
import { buildContentIndex } from '../src/modules/recommendation/content-index';
import { ContentIndexRepository } from '../src/modules/recommendation/content-index.repository';
import { computeIdf, readTfidfConfig, tfidfVector } from '../src/modules/recommendation/tfidf';
import { SteamStoreClient, type SteamTag } from '../src/modules/tags/steam-store.client';
import { readTagVocabulary, tagAssigner, tagFeatures } from '../src/modules/tags/tags';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeIgdbServer, type ReceivedRequest } from './support/fake-igdb-server';
import { contentIndexLoaded } from './support/content-index';

type RawGame = {
  id: number;
  name?: string;
  summary?: string;
  first_release_date?: number;
} & Record<string, unknown>;

const NOW = new Date('2026-10-23T00:00:00Z');
const UNIT = 0.000001134116025;
const BEHAVIOUR = 1260;
const FRICTIONAL = 36;
const SCOTTGAMES = 8653;
// Os 14 jogos sem desenvolvedora e com 20 ou mais avaliações revisados no B-60 entram no catálogo:
// a primeira execução passa por eles e precisa sair sem alerta.
const readFixture = (file: string) =>
  JSON.parse(readFileSync(join(__dirname, 'fixtures/igdb', file), 'utf8')) as RawGame[];
const fixtureGames = [
  ...readFixture('games.complete.json'),
  ...readFixture('criteria-no-developer.json'),
].sort((a, b) => a.id - b.id);
const versioned = readVersionedIndieCriteria();
const review = readIngestionReview(versioned.criteria);
// As coleções do arquivo apontam para jogos reais, fora dos fixtures: cada teste traz as suas.
const noCollections: CollectionsConfig = { ...readCollectionsConfig(), collections: [] };
const accepted = fixtureGames.filter(
  (raw) =>
    evaluateIndieCriteria(mapIgdbGame(igdbGameSchema.parse(raw), NOW), versioned.criteria, NOW)
      .accepted,
);

// Vários jogos com contagem 1, como no catálogo real: a menor fração é a de uma pessoa.
const wantToPlayCounts = accepted.map((_, i) => (i % 4) + 1);
const sortedCounts = [...wantToPlayCounts].sort((a, b) => a - b);
const middle = Math.floor(sortedCounts.length / 2);
const medianCount =
  sortedCounts.length % 2 === 1
    ? sortedCounts[middle]!
    : (sortedCounts[middle - 1]! + sortedCounts[middle]!) / 2;

const STEAM_ITEMS_ROUTE = '/steam/IStoreBrowseService/GetItems/v1/';

const idsIn = (body: string, field: string) =>
  (new RegExp(`${field} = \\(([\\d,]+)\\)`).exec(body)?.[1] ?? '').split(',').map(Number);
const isMediaQuery = ({ endpoint, body }: ReceivedRequest) =>
  endpoint === 'games' && body.startsWith(`fields ${IGDB_MEDIA_FIELDS};`);

class FakeCatalog {
  games: RawGame[] = structuredClone(fixtureGames);
  companies = new Map<number, { name: string; parent?: number }>([
    [FRICTIONAL, { name: 'Frictional Games', parent: BEHAVIOUR }],
    [BEHAVIOUR, { name: 'Behaviour Interactive' }],
  ]);
  wantToPlay = new Map(accepted.map((g, i) => [g.id, wantToPlayCounts[i]! * UNIT]));
  wikidata: { igdb: string; developerCountry?: string; originCountry?: string }[] = [];
  wikidataDown = false;
  steamAppIds = new Map<number, number[]>();
  steamTags = new Map<number, SteamTag[]>();
  steamReviews = new Map<number, { review_count: number; percent_positive: number }>();
  steamEarlyAccess = new Set<number>();
  steamDown = false;
  media = new Map<number, Record<string, unknown>>();
  mediaDown = false;

  reply(request: ReceivedRequest) {
    const { endpoint, body } = request;
    if (endpoint.startsWith(STEAM_ITEMS_ROUTE)) {
      const input = new URL(endpoint, 'http://steam').searchParams.get('input_json')!;
      const { ids } = JSON.parse(input) as { ids: { appid: number }[] };
      const items = ids.map(({ appid }) => ({
        appid,
        success: 1,
        tags: this.steamTags.get(appid),
        reviews: { summary_filtered: this.steamReviews.get(appid) },
        ...(this.steamEarlyAccess.has(appid) && {
          is_early_access: true,
          release: { is_early_access: true },
        }),
      }));
      return { response: { store_items: items } };
    }
    if (endpoint === 'external_games') {
      return idsIn(body, 'game').flatMap((game) =>
        (this.steamAppIds.get(game) ?? []).map((appid) => ({ game, uid: String(appid) })),
      );
    }
    if (endpoint.startsWith('sparql')) {
      const bindings = this.wikidata.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([k, value]) => [k, { type: 'literal', value }]),
        ),
      );
      return { results: { bindings } };
    }
    if (endpoint === 'games' && body.includes('id > ')) {
      const after = Number(/id > (\d+)/.exec(body)![1]);
      const limit = Number(/limit (\d+)/.exec(body)![1]);
      return this.games.filter((g) => g.id > after).slice(0, limit);
    }
    if (isMediaQuery(request)) {
      return idsIn(body, 'id').flatMap((id) =>
        this.media.has(id) ? [{ id, ...this.media.get(id) }] : [],
      );
    }
    if (endpoint === 'games' && body.startsWith('fields id,genres;')) {
      return this.games
        .filter((g) => idsIn(body, 'id').includes(g.id))
        .map((g) => ({ id: g.id, genres: (g.genres as { id: number }[]).map((x) => x.id) }));
    }
    if (endpoint === 'games') {
      return this.games.filter((g) => idsIn(body, 'id').includes(g.id));
    }
    if (endpoint === 'companies') {
      return idsIn(body, 'id').flatMap((id) => {
        const company = this.companies.get(id);
        return company ? [{ id, ...company }] : [];
      });
    }
    if (endpoint === 'popularity_primitives') {
      return idsIn(body, 'game_id').flatMap((id) =>
        this.wantToPlay.has(id) ? [{ game_id: id, value: this.wantToPlay.get(id) }] : [],
      );
    }
    return [];
  }
}

describe('Ingestão', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: FakeIgdbServer;
  let catalog: FakeCatalog;
  let ingest: RunIngestionUseCase;
  let ingestWith: (
    overrides: Partial<Pick<IngestionSettings, 'review' | 'collections'>>,
  ) => RunIngestionUseCase;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    await contentIndexLoaded(app);
    prisma = app.get(PrismaService);
    await seedReferenceData(prisma);

    server = new FakeIgdbServer();
    const urls = await server.start();
    server.respond = (request) =>
      (catalog.wikidataDown && request.endpoint.startsWith('sparql')) ||
      (catalog.steamDown && request.endpoint.startsWith(STEAM_ITEMS_ROUTE)) ||
      (catalog.mediaDown && isMediaQuery(request))
        ? { status: 503 }
        : { status: 200, body: catalog.reply(request) };
    const igdb = new IgdbClient({
      credentials: { clientId: 'id', clientSecret: 'secret' },
      ...urls,
      rateLimit: { requestsPerWindow: 1000, windowMs: 1000, maxConcurrent: 8 },
      maxAttempts: 1,
    });
    const steam = new SteamStoreClient({
      apiUrl: urls.apiUrl.replace('/v4', '/steam'),
      rateLimit: { requestsPerWindow: 1000, windowMs: 1000, maxConcurrent: 8 },
      maxAttempts: 1,
    });
    const ingestion = readIngestionConfig();
    ingestWith = (overrides) =>
      new RunIngestionUseCase(
        new IgdbCatalogSource(igdb, ingestion),
        new WikidataCountrySource({ endpoint: `${urls.apiUrl}/sparql`, maxAttempts: 1 }),
        steam,
        new IngestionRepository(prisma),
        {
          criteria: versioned,
          review,
          tfidf: readTfidfConfig(),
          ingestion,
          collections: noCollections,
          tags: readTagVocabulary(),
          ...overrides,
        },
      );
    ingest = ingestWith({});
  });

  beforeEach(async () => {
    catalog = new FakeCatalog();
    await prisma.$executeRaw`
      TRUNCATE "IngestionRun", "Game", "Company", "Feature", "Collection" CASCADE`;
  });

  afterAll(async () => {
    await server.stop();
    await app.close();
  });

  const flagsOf = (runId: string) =>
    prisma.ingestionReviewFlag.findMany({ where: { runId }, orderBy: { igdbId: 'asc' } });
  const gameRow = (igdbId: number) => prisma.game.findUniqueOrThrow({ where: { igdbId } });

  describe('país do estúdio', () => {
    const country = (raw: RawGame) => mapIgdbGame(igdbGameSchema.parse(raw), NOW).studioCountryCode;
    const withoutIgdbCountry = accepted.find((g) => country(g) === null)!;
    const withIgdbCountry = accepted.find((g) => country(g) !== null)!;
    const BRAZIL = 76;

    beforeEach(() => {
      catalog.wikidata = [
        { igdb: withoutIgdbCountry.slug as string, originCountry: String(BRAZIL) },
        { igdb: withIgdbCountry.slug as string, developerCountry: String(BRAZIL) },
      ];
    });

    it('completa pelo Wikidata o país que falta na IGDB, sem trocar o que a IGDB informa', async () => {
      await ingest.execute(NOW);

      expect(await gameRow(withoutIgdbCountry.id)).toMatchObject({
        studioCountryCode: BRAZIL,
        studioCountrySource: 'WIKIDATA',
      });
      expect(await gameRow(withIgdbCountry.id)).toMatchObject({
        studioCountryCode: country(withIgdbCountry),
        studioCountrySource: 'IGDB',
      });
    });

    it('com o Wikidata fora do ar, segue e mantém os países que vieram dele', async () => {
      await ingest.execute(NOW);
      catalog.wikidataDown = true;

      const result = await ingest.execute(NOW);

      expect(result.status).toBe(IngestionStatus.SUCCEEDED);
      expect(result.errorSummary).toContain('países do Wikidata mantidos');
      expect(await gameRow(withoutIgdbCountry.id)).toMatchObject({
        studioCountryCode: BRAZIL,
        studioCountrySource: 'WIKIDATA',
      });
    });
  });

  describe('plataformas e links de loja', () => {
    const PC = { id: 6, name: 'PC (Microsoft Windows)', abbreviation: 'PC', slug: 'win' };
    const SWITCH = { id: 130, name: 'Nintendo Switch', abbreviation: 'Switch', slug: 'switch' };
    const [withStores, withoutPlatform] = accepted;
    const raw = (id: number) => catalog.games.find((g) => g.id === id)!;
    const platformsOf = async (igdbId: number) =>
      (
        await prisma.gamePlatform.findMany({
          where: { game: { igdbId } },
          select: { platform: { select: { igdbId: true, slug: true, name: true } } },
        })
      )
        .map(({ platform }) => platform)
        .sort((a, b) => a.igdbId - b.igdbId);
    const linksOf = async (igdbId: number) =>
      (
        await prisma.gameStoreLink.findMany({
          where: { game: { igdbId } },
          select: { store: true, url: true },
          orderBy: { store: 'asc' },
        })
      ).map(({ store, url }) => ({ store, url }));

    beforeEach(() => {
      catalog.steamAppIds.set(withStores!.id, [500]);
      Object.assign(raw(withStores!.id), {
        platforms: [PC, SWITCH],
        websites: [
          { id: 3, type: 13, url: 'https://store.steampowered.com/app/999/Outro/' },
          { id: 2, type: 23, url: 'https://store.playstation.com/pt-br/concept/1' },
          { id: 1, type: 1, url: 'https://www.nintendo.com/us/store/products/jogo-switch/' },
          { id: 4, type: 5, url: 'https://twitter.com/jogo' },
        ],
      });
      Object.assign(raw(withoutPlatform!.id), { platforms: [], websites: [] });
    });

    it('grava as plataformas e um link por loja: pelo tipo, pelo endereço e a Steam pelo id', async () => {
      await ingest.execute(NOW);

      expect(await platformsOf(withStores!.id)).toEqual([
        { igdbId: 6, slug: 'win', name: 'PC (Microsoft Windows)' },
        { igdbId: 130, slug: 'switch', name: 'Nintendo Switch' },
      ]);
      expect(await linksOf(withStores!.id)).toEqual([
        { store: 'NINTENDO', url: 'https://www.nintendo.com/us/store/products/jogo-switch/' },
        { store: 'PLAYSTATION', url: 'https://store.playstation.com/pt-br/concept/1' },
        { store: 'STEAM', url: 'https://store.steampowered.com/app/500' },
      ]);
      expect(await platformsOf(withoutPlatform!.id)).toEqual([]);
      expect(await linksOf(withoutPlatform!.id)).toEqual([]);
    });

    it('na execução seguinte, tira a plataforma e o link que saíram da IGDB', async () => {
      await ingest.execute(NOW);
      Object.assign(raw(withStores!.id), {
        platforms: [PC],
        websites: [{ id: 3, type: 13, url: 'https://store.steampowered.com/app/999/Outro/' }],
      });

      await ingest.execute(NOW);

      expect(await platformsOf(withStores!.id)).toEqual([
        { igdbId: 6, slug: 'win', name: 'PC (Microsoft Windows)' },
      ]);
      expect(await linksOf(withStores!.id)).toEqual([
        { store: 'STEAM', url: 'https://store.steampowered.com/app/500' },
      ]);
    });
  });

  describe('mídia da ficha', () => {
    const [withMedia, withoutMedia] = accepted;
    const mediaOf = async (igdbId: number) =>
      (
        await prisma.gameMedia.findMany({
          where: { game: { igdbId } },
          select: { kind: true, position: true, externalId: true, name: true },
          orderBy: [{ kind: 'asc' }, { position: 'asc' }],
        })
      ).map(({ kind, position, externalId, name }) => ({ kind, position, externalId, name }));
    const versions = () => prisma.$queryRaw<{ xmin: string }[]>`
      SELECT xmin::text FROM "GameMedia" ORDER BY "gameId", "kind", "position"`;

    beforeEach(() => {
      catalog.media.set(withMedia!.id, {
        screenshots: Array.from({ length: 10 }, (_, i) => ({ id: 100 - i, image_id: `sc${i}` })),
        artworks: [
          { id: 1, image_id: 'logo', artwork_type: 7 },
          { id: 2, image_id: 'arte', artwork_type: 1 },
        ],
        videos: [
          { id: 1, video_id: 'aaaaaaaaaaa', name: 'Gameplay' },
          { id: 2, video_id: 'bbbbbbbbbbb', name: 'Launch Trailer' },
          { id: 3, video_id: 'ccccccccccc', name: 'Trailer' },
        ],
      });
    });

    it('grava as capturas, a arte e os vídeos nos limites, e a segunda execução não regrava nada', async () => {
      await ingest.execute(NOW);

      const rows = await mediaOf(withMedia!.id);
      expect(rows.filter((r) => r.kind === 'SCREENSHOT').map((r) => r.externalId)).toEqual([
        'sc9',
        'sc8',
        'sc7',
        'sc6',
        'sc5',
        'sc4',
        'sc3',
        'sc2',
      ]);
      expect(rows.filter((r) => r.kind !== 'SCREENSHOT')).toEqual([
        { kind: 'ARTWORK', position: 0, externalId: 'arte', name: null },
        { kind: 'VIDEO', position: 0, externalId: 'bbbbbbbbbbb', name: 'Launch Trailer' },
        { kind: 'VIDEO', position: 1, externalId: 'ccccccccccc', name: 'Trailer' },
      ]);
      expect(await mediaOf(withoutMedia!.id)).toEqual([]);
      const before = await versions();

      await ingest.execute(NOW);

      expect(await versions()).toEqual(before);
    });

    it('na execução seguinte, apaga a mídia que saiu da IGDB', async () => {
      await ingest.execute(NOW);
      catalog.media.set(withMedia!.id, { screenshots: [{ id: 1, image_id: 'sc-nova' }] });

      await ingest.execute(NOW);

      expect(await mediaOf(withMedia!.id)).toEqual([
        { kind: 'SCREENSHOT', position: 0, externalId: 'sc-nova', name: null },
      ]);
    });

    it('com a consulta de mídia falhando, segue e mantém a mídia gravada', async () => {
      await ingest.execute(NOW);
      const stored = await mediaOf(withMedia!.id);
      catalog.media.clear();
      catalog.mediaDown = true;

      const result = await ingest.execute(NOW);

      expect(result.status).toBe(IngestionStatus.SUCCEEDED);
      expect(result.errorSummary).toContain('mídia mantida da execução anterior');
      expect(await mediaOf(withMedia!.id)).toEqual(stored);
    });
  });

  describe('etiquetas da comunidade Steam', () => {
    const ROGUELIKE = 1716;
    const METROIDVANIA = 1628;
    const ACTION = 19;
    const INDIE = 492;
    const [onSteam, offSteam] = accepted;

    beforeEach(() => {
      catalog.steamAppIds.set(onSteam!.id, [700, 500]);
      catalog.steamTags.set(500, [
        { tagid: INDIE, weight: 1000 },
        { tagid: ROGUELIKE, weight: 900 },
        { tagid: METROIDVANIA, weight: 400 },
        { tagid: ACTION, weight: 200 },
      ]);
      catalog.steamReviews.set(500, { review_count: 230, percent_positive: 87 });
      catalog.steamReviews.set(700, { review_count: 12, percent_positive: 50 });
      const raw = catalog.games.find((g) => g.id === offSteam!.id)!;
      raw.keywords = [...((raw.keywords as unknown[]) ?? []), { id: 990001, name: 'Metroidvania' }];
    });

    const reviewsOf = (igdbId: number) =>
      prisma.game.findUniqueOrThrow({
        where: { igdbId },
        select: { steamReviewTotal: true, steamReviewPercent: true, steamReviewPositive: true },
      });

    it('grava as análises do id da Steam das etiquetas, com as positivas calculadas, e nada sem Steam', async () => {
      await ingest.execute(NOW);

      expect(await reviewsOf(onSteam!.id)).toEqual({
        steamReviewTotal: 230,
        steamReviewPercent: 87,
        steamReviewPositive: 200,
      });
      expect(await reviewsOf(offSteam!.id)).toEqual({
        steamReviewTotal: null,
        steamReviewPercent: null,
        steamReviewPositive: null,
      });
    });

    it('atualiza as análises na execução seguinte e as tira quando a loja deixa de devolvê-las', async () => {
      await ingest.execute(NOW);
      catalog.steamReviews.set(500, { review_count: 240, percent_positive: 88 });
      await ingest.execute(NOW);
      expect(await reviewsOf(onSteam!.id)).toMatchObject({
        steamReviewTotal: 240,
        steamReviewPositive: 211,
      });

      catalog.steamReviews.delete(500);
      await ingest.execute(NOW);
      expect(await reviewsOf(onSteam!.id)).toMatchObject({ steamReviewTotal: null });
    });

    const tagsOf = async (igdbId: number) =>
      (
        await prisma.gameFeature.findMany({
          where: { game: { igdbId }, feature: { type: FeatureType.TAG } },
          select: { rank: true, feature: { select: { igdbId: true, name: true, slug: true } } },
        })
      ).map(({ rank, feature }) => ({ rank, ...feature }));

    it('grava o id da Steam e as aceitas no peso mínimo, na ordem, e a reserva para quem não tem', async () => {
      const result = await ingest.execute(NOW);

      expect(result.status).toBe(IngestionStatus.SUCCEEDED);
      expect(await gameRow(onSteam!.id)).toMatchObject({
        steamAppId: 500,
        tagSource: TagSource.STEAM,
      });
      expect(await tagsOf(onSteam!.id)).toEqual(
        expect.arrayContaining([
          { igdbId: ROGUELIKE, name: 'Roguelike', slug: 'roguelike', rank: 1 },
          { igdbId: METROIDVANIA, name: 'Metroidvania', slug: 'metroidvania', rank: 2 },
        ]),
      );
      expect(await tagsOf(onSteam!.id)).toHaveLength(2);
      expect(await gameRow(offSteam!.id)).toMatchObject({
        steamAppId: null,
        tagSource: TagSource.IGDB,
      });
      expect(await tagsOf(offSteam!.id)).toContainEqual(
        expect.objectContaining({ igdbId: METROIDVANIA, rank: null }),
      );
    });

    it('atualiza a posição quando a ordem muda na Steam', async () => {
      await ingest.execute(NOW);
      catalog.steamTags.set(500, [
        { tagid: METROIDVANIA, weight: 1000 },
        { tagid: ROGUELIKE, weight: 900 },
      ]);

      await ingest.execute(NOW);

      expect(await tagsOf(onSteam!.id)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ igdbId: METROIDVANIA, rank: 1 }),
          expect.objectContaining({ igdbId: ROGUELIKE, rank: 2 }),
        ]),
      );
    });

    it('com a Steam fora do ar antes da primeira coleta, falha sem gravar nada', async () => {
      catalog.steamDown = true;

      const result = await ingest.execute(NOW);

      expect(result.status).toBe(IngestionStatus.FAILED);
      expect(result.errorSummary).toContain('nenhuma gravada ainda');
      expect(await prisma.game.count()).toBe(0);
      expect(await prisma.feature.count()).toBe(0);
    });

    it('com a Steam fora do ar depois da primeira coleta, segue e mantém as gravadas', async () => {
      await ingest.execute(NOW);
      catalog.steamTags.set(500, [{ tagid: ACTION, weight: 1000 }]);
      catalog.steamDown = true;

      const result = await ingest.execute(NOW);

      expect(result.status).toBe(IngestionStatus.SUCCEEDED);
      expect(result.errorSummary).toContain(
        'etiquetas, análises e acesso antecipado da Steam mantidos da execução anterior',
      );
      expect(await reviewsOf(onSteam!.id)).toMatchObject({ steamReviewTotal: 230 });
      expect(await gameRow(onSteam!.id)).toMatchObject({
        steamAppId: 500,
        tagSource: TagSource.STEAM,
      });
      expect((await tagsOf(onSteam!.id)).map(({ igdbId, rank }) => [igdbId, rank])).toEqual(
        expect.arrayContaining([
          [ROGUELIKE, 1],
          [METROIDVANIA, 2],
        ]),
      );
      expect(await gameRow(offSteam!.id)).toMatchObject({ tagSource: TagSource.IGDB });
    });

    describe('acesso antecipado', () => {
      const blindDescent = accepted.find((g) => g.name === 'Blind Descent')!;
      const statusOf = (igdbId: number) =>
        prisma.game.findUniqueOrThrow({
          where: { igdbId },
          select: { releaseStatus: true, steamEarlyAccess: true },
        });

      it('a Steam decide onde responde; sem ela, o game_status da IGDB', async () => {
        catalog.steamEarlyAccess.add(500);
        catalog.steamAppIds.set(blindDescent.id, [900]);

        await ingest.execute(NOW);

        expect(await statusOf(onSteam!.id)).toEqual({
          releaseStatus: 'EARLY_ACCESS',
          steamEarlyAccess: true,
        });
        // A IGDB marca Blind Descent como acesso antecipado, mas a Steam responde que não.
        expect(await statusOf(blindDescent.id)).toEqual({
          releaseStatus: 'UPCOMING',
          steamEarlyAccess: false,
        });

        catalog.steamAppIds.delete(blindDescent.id);
        await ingest.execute(NOW);
        expect(await statusOf(blindDescent.id)).toEqual({
          releaseStatus: 'EARLY_ACCESS',
          steamEarlyAccess: null,
        });
      });

      it('com a Steam fora do ar, mantém a leitura gravada dela', async () => {
        catalog.steamEarlyAccess.add(500);
        await ingest.execute(NOW);
        catalog.steamDown = true;

        await ingest.execute(NOW);

        expect(await statusOf(onSteam!.id)).toEqual({
          releaseStatus: 'EARLY_ACCESS',
          steamEarlyAccess: true,
        });
      });

      it('a entrada em acesso antecipado é alerta de mudança de situação uma vez só', async () => {
        await ingest.execute(NOW);
        catalog.steamEarlyAccess.add(500);

        const entering = await ingest.execute(NOW);
        const again = await ingest.execute(NOW);

        const statusChanges = (await flagsOf(entering.runId)).filter(
          (f) => f.kind === ReviewFlagKind.RELEASE_STATUS_CHANGED,
        );
        expect(statusChanges.map((f) => [f.igdbId, f.detail])).toEqual([
          [onSteam!.id, expect.objectContaining({ to: 'EARLY_ACCESS' }) as unknown],
        ]);
        expect(await flagsOf(again.runId)).toEqual([]);
      });
    });
  });

  it('grava a precisão da data igual ao primeiro lançamento, a mais precisa', async () => {
    const [dated] = accepted.filter((g) => g.first_release_date !== undefined);
    const raw = catalog.games.find((g) => g.id === dated!.id)!;
    raw.release_dates = [
      { date: raw.first_release_date, date_format: 2 },
      { date: raw.first_release_date, date_format: 1 },
      { date: Number(raw.first_release_date) + 86_400, date_format: 0 },
    ];

    await ingest.execute(NOW);

    expect(await gameRow(dated!.id)).toMatchObject({ releaseDatePrecision: 'MONTH' });
  });

  it('a primeira execução grava o catálogo e sai sem alertas de empresa já revisada', async () => {
    const result = await ingest.execute(NOW);

    expect(result).toMatchObject({
      status: IngestionStatus.SUCCEEDED,
      gamesFetched: fixtureGames.length,
      gamesUpserted: accepted.length,
      gamesInvalid: 0,
      flagsRaised: 0,
      popularityUnit: UNIT,
      popularityMax: 4,
    });
    expect(await flagsOf(result.runId)).toEqual([]);
    expect(await prisma.game.count({ where: { inCatalog: true } })).toBe(accepted.length);
    const run = await prisma.ingestionRun.findUniqueOrThrow({ where: { id: result.runId } });
    expect(run).toMatchObject({ criteriaVersion: versioned.version, popularityUnit: UNIT });
    expect(run.popularityMedian).toBe(medianCount);
  });

  // Os pesos não são gravados: a API os refaz do IDF de Feature, e precisam sair iguais aos
  // calculados a partir dos atributos que a IGDB mandou e das etiquetas.
  it('grava o IDF de que a API refaz os mesmos vetores, com as etiquetas', async () => {
    const vocabulary = readTagVocabulary();
    const assign = tagAssigner(vocabulary);
    const toFeatures = tagFeatures(vocabulary);
    for (const [i, raw] of accepted.slice(0, 3).entries()) {
      catalog.steamAppIds.set(raw.id, [500 + i]);
      catalog.steamTags.set(500 + i, [
        { tagid: 1716, weight: 1000 },
        { tagid: 1628, weight: 900 },
      ]);
    }
    await ingest.execute(NOW);
    const tfidf = readTfidfConfig();
    const mapped = accepted.map((raw) => {
      const game = mapIgdbGame(igdbGameSchema.parse(raw), NOW);
      const { tags } = assign(
        {
          appids: catalog.steamAppIds.get(game.igdbId) ?? [],
          keywords: game.features.filter((f) => f.type === FeatureType.KEYWORD).map((f) => f.slug),
          summary: game.summary ?? '',
        },
        catalog.steamTags,
      );
      return { ...game, features: [...game.features, ...toFeatures(tags)] };
    });
    const idf = computeIdf(
      mapped.map((game) => game.features),
      tfidf,
    );
    expect([...idf.keys()]).toContain('TAG:1716');

    const index = buildContentIndex(
      await new ContentIndexRepository(prisma).loadRows(),
      tfidf,
      new Map(),
    );

    expect(index.games).toHaveLength(mapped.length);
    for (const game of mapped) {
      const expected = new Map(
        [...tfidfVector(game.features, idf, tfidf).weights].map(([key, weight]) => {
          const feature = game.features.find((f) => `${f.type}:${f.igdbId}` === key)!;
          return [`${feature.type}:${feature.slug}`, weight];
        }),
      );
      const indexed = index.games.find((g) => g.slug === game.slug)!;
      const rebuilt = new Map(
        [...indexed.featurePositions].map((position, i) => {
          const { type, slug } = index.features[position]!;
          return [`${type}:${slug}`, indexed.weights[i]!];
        }),
      );
      expect(rebuilt.size).toBe(expected.size);
      for (const [key, weight] of expected) expect(rebuilt.get(key)).toBeCloseTo(weight, 12);
    }
  });

  it('alerta o jogo do catálogo que fica sem desenvolvedora e visível', async () => {
    await ingest.execute(NOW);
    const amnesia = catalog.games.find((g) => g.id === 111)!;
    amnesia.involved_companies = (
      amnesia.involved_companies as { developer: boolean; publisher: boolean }[]
    ).map((c) => ({ ...c, developer: false }));
    amnesia.total_rating_count = 25;

    const result = await ingest.execute(NOW);

    const flags = await flagsOf(result.runId);
    expect(flags.map((f) => [f.igdbId, f.kind])).toEqual([
      [111, ReviewFlagKind.NO_DEVELOPER_VISIBLE],
    ]);
    expect(flags[0]?.detail).toMatchObject({ ratingCount: 25 });
  });

  it('revisar uma empresa não muda a versão do critério nem regrava jogos', async () => {
    await ingest.execute(NOW);
    const later = new Date(NOW.getTime() + 60_000);
    const newlyReviewed = {
      igdbId: 990002,
      name: 'Empresa revisada depois',
      decision: 'rejected' as const,
      decidedAt: '2026-10-27',
    };

    const result = await ingestWith({
      review: { ...review, reviewedCompanies: [...review.reviewedCompanies, newlyReviewed] },
    }).execute(later);

    expect(result.status).toBe(IngestionStatus.SUCCEEDED);
    expect(await prisma.game.count({ where: { syncedAt: { gt: NOW } } })).toBe(0);
    expect(
      await prisma.game.count({ where: { criteriaVersion: { not: versioned.version } } }),
    ).toBe(0);
  });

  it('duas execuções seguidas não duplicam registros nem repetem alertas de transição', async () => {
    await ingest.execute(NOW);
    const counts = async () =>
      Promise.all([
        prisma.game.count(),
        prisma.company.count(),
        prisma.feature.count(),
        prisma.gameFeature.count(),
        prisma.gameCompany.count(),
        prisma.gameLanguage.count(),
      ]);
    const first = await counts();

    const second = await ingest.execute(NOW);

    expect(second.status).toBe(IngestionStatus.SUCCEEDED);
    expect(await counts()).toEqual(first);
    expect(await flagsOf(second.runId)).toEqual([]);
  });

  it('reavalia o que já estava gravado: data nova, saída do catálogo e jogo que sumiu', async () => {
    await ingest.execute(NOW);
    const [undated, incomplete, vanished] = accepted.filter(
      (g) => g.first_release_date === undefined,
    );
    const raw = (id: number) => catalog.games.find((g) => g.id === id)!;
    raw(undated!.id).first_release_date = Date.UTC(2027, 2, 1) / 1000;
    raw(incomplete!.id).summary = 'curto';
    catalog.games = catalog.games.filter((g) => g.id !== vanished!.id);
    catalog.companies.set(SCOTTGAMES, { name: 'Scottgames', parent: 990001 });
    catalog.companies.set(990001, { name: 'Grupo nunca avaliado' });

    const result = await ingest.execute(NOW);

    expect(result).toMatchObject({ status: IngestionStatus.SUCCEEDED, gamesDeactivated: 1 });
    const flags = await flagsOf(result.runId);
    expect(flags.map((f) => [f.igdbId, f.kind])).toEqual(
      expect.arrayContaining([
        [undated!.id, ReviewFlagKind.RELEASE_DATE_ASSIGNED],
        [incomplete!.id, ReviewFlagKind.VERDICT_CHANGED],
        [vanished!.id, ReviewFlagKind.LEFT_CANDIDATE_SET],
        [8499, ReviewFlagKind.PARENT_OUTSIDE_MAJORS],
      ]),
    );
    expect(flags.find((f) => f.kind === ReviewFlagKind.LEFT_CANDIDATE_SET)?.detail).toEqual({
      cause: 'NOT_FOUND',
    });
    expect(await gameRow(incomplete!.id)).toMatchObject({
      inCatalog: false,
      criteriaVerdict: { accepted: false, reason: 'INCOMPLETE_ENTRY' },
    });
    expect(await gameRow(vanished!.id)).toMatchObject({ inCatalog: false });
    // Pela data seria "Em breve", mas a IGDB marca o jogo como acesso antecipado e ele não está na
    // Steam (R1 do B-110).
    expect(await gameRow(undated!.id)).toMatchObject({
      inCatalog: true,
      releaseStatus: 'EARLY_ACCESS',
    });
  });

  it('alerta o jogo do catálogo que passou de "Em breve" a lançado entre duas execuções', async () => {
    const releaseDate = new Date(NOW.getTime() + 10 * 86_400_000);
    const [releasing] = accepted.filter((g) => g.first_release_date !== undefined);
    catalog.games.find((g) => g.id === releasing!.id)!.first_release_date =
      releaseDate.getTime() / 1000;

    await ingest.execute(NOW);
    expect(await gameRow(releasing!.id)).toMatchObject({
      inCatalog: true,
      releaseStatus: 'UPCOMING',
    });
    const result = await ingest.execute(new Date(NOW.getTime() + 30 * 86_400_000));

    expect(await gameRow(releasing!.id)).toMatchObject({
      inCatalog: true,
      releaseStatus: 'RELEASED',
    });
    const flags = (await flagsOf(result.runId)).filter(
      (f) => f.kind === ReviewFlagKind.RELEASE_STATUS_CHANGED,
    );
    expect(flags.map((f) => [f.igdbId, f.detail])).toEqual([
      [
        releasing!.id,
        { from: 'UPCOMING', to: 'RELEASED', releaseDate: releaseDate.toISOString().slice(0, 10) },
      ],
    ]);
  });

  it('a carência pós-lançamento protege só o jogo que já estava no catálogo', async () => {
    const days = (n: number) => new Date(NOW.getTime() + n * 86_400_000);
    const [kept, newcomer] = accepted.filter((g) => g.first_release_date !== undefined);
    const silent = (game: RawGame) => {
      game.first_release_date = days(10).getTime() / 1000;
      delete game.total_rating_count;
      delete game.hypes;
    };
    const raw = (id: number) => catalog.games.find((g) => g.id === id)!;
    silent(raw(kept!.id));
    const newcomerRaw = raw(newcomer!.id);
    silent(newcomerRaw);
    catalog.games = catalog.games.filter((g) => g.id !== newcomer!.id);

    await ingest.execute(NOW);
    catalog.games = [...catalog.games, newcomerRaw].sort((a, b) => a.id - b.id);
    await ingest.execute(days(30));

    expect(await gameRow(kept!.id)).toMatchObject({ inCatalog: true, releaseStatus: 'RELEASED' });
    expect(await prisma.game.findUnique({ where: { igdbId: newcomer!.id } })).toBeNull();

    const afterGrace = await ingest.execute(days(200));

    expect(await gameRow(kept!.id)).toMatchObject({ inCatalog: false });
    const flag = (await flagsOf(afterGrace.runId)).find(
      (f) => f.igdbId === kept!.id && f.kind === ReviewFlagKind.VERDICT_CHANGED,
    );
    expect(flag?.detail).toMatchObject({ postLaunchGraceEnded: true, criteriaChanged: false });
  });

  describe('"Want to Play" como sinal de interesse', () => {
    const [target, other] = accepted.filter((g) => g.first_release_date !== undefined);
    const raw = (id: number) => catalog.games.find((g) => g.id === id)!;
    // Lançado desde 2015, sem avaliações nem hypes: só o "Want to Play" pode dar sinal.
    const silence = (id: number) => {
      const game = raw(id);
      game.first_release_date = Date.UTC(2019, 4, 1) / 1000;
      delete game.total_rating_count;
      delete game.hypes;
    };
    const wantToPlay = (id: number, count: number) => catalog.wantToPlay.set(id, count * UNIT);

    it('entra com 5 pessoas, buscado de novo pelo id; com 4, nem é gravado', async () => {
      silence(target!.id);
      silence(other!.id);
      wantToPlay(target!.id, 5);
      wantToPlay(other!.id, 4);

      await ingest.execute(NOW);

      expect(await gameRow(target!.id)).toMatchObject({ inCatalog: true, popularityCount: 5 });
      expect(await prisma.game.findUnique({ where: { igdbId: other!.id } })).toBeNull();
      const refetched = server.requests.filter(
        ({ endpoint, body }) =>
          endpoint === 'games' && body.includes('summary') && body.includes(' id = ('),
      );
      expect(refetched.flatMap(({ body }) => idsIn(body, 'id'))).toContain(target!.id);
    });

    it('sai quando a contagem cai abaixo do mínimo, com o alerta, e volta quando sobe', async () => {
      silence(target!.id);
      wantToPlay(target!.id, 6);
      await ingest.execute(NOW);

      wantToPlay(target!.id, 3);
      const dropped = await ingest.execute(NOW);

      expect(await gameRow(target!.id)).toMatchObject({ inCatalog: false });
      const flag = (await flagsOf(dropped.runId)).find(
        (f) => f.igdbId === target!.id && f.kind === ReviewFlagKind.VERDICT_CHANGED,
      );
      expect(flag?.detail).toMatchObject({ wantToPlayDropped: true, criteriaChanged: false });

      wantToPlay(target!.id, 7);
      await ingest.execute(NOW);

      expect(await gameRow(target!.id)).toMatchObject({ inCatalog: true, popularityCount: 7 });
    });
  });

  describe('coleções culturais', () => {
    const [first, second, third] = accepted;
    const NEVER_FETCHED = { igdbId: 990100, name: 'Jogo aprovado que a IGDB não trouxe' };
    const collection = (slug: string, games: { igdbId: number; name: string }[]) => ({
      slug,
      name: `Coleção ${slug}`,
      description: `Descrição de ${slug}`,
      scope: `Escopo de ${slug}`,
      published: true,
      suggest: { keywords: [], summaryTerms: [], wikidataPlaces: [] },
      games,
      rejected: [],
    });
    const entry = (raw: RawGame) => ({ igdbId: raw.id, name: raw.name! });
    const withCollections = (collections: CollectionsConfig['collections']) =>
      ingestWith({ collections: { ...noCollections, minGames: 1, collections } });
    const linksOf = async (slug: string) =>
      (
        await prisma.collectionGame.findMany({
          where: { collection: { slug } },
          select: { game: { select: { igdbId: true } } },
        })
      )
        .map(({ game }) => game.igdbId)
        .sort((a, b) => a - b);

    it('grava as coleções na ordem do arquivo e avisa do jogo aprovado fora do catálogo', async () => {
      const result = await withCollections([
        collection('b', [entry(first!), entry(second!), NEVER_FETCHED]),
        collection('a', [entry(third!)]),
      ]).execute(NOW);

      expect(result.status).toBe(IngestionStatus.SUCCEEDED);
      expect(
        await prisma.collection.findMany({
          select: { slug: true, sortOrder: true },
          orderBy: { sortOrder: 'asc' },
        }),
      ).toEqual([
        { slug: 'b', sortOrder: 0 },
        { slug: 'a', sortOrder: 1 },
      ]);
      expect(await linksOf('b')).toEqual([first!.id, second!.id].sort((a, b) => a - b));
      const flags = (await flagsOf(result.runId)).filter(
        (f) => f.kind === ReviewFlagKind.COLLECTION_GAME_OUT_OF_CATALOG,
      );
      expect(flags).toMatchObject([
        {
          igdbId: NEVER_FETCHED.igdbId,
          gameName: NEVER_FETCHED.name,
          detail: { collection: 'b', catalogGames: 2, minGames: 1 },
        },
      ]);
    });

    it('refaz os vínculos e apaga a coleção que saiu do arquivo', async () => {
      await withCollections([
        collection('b', [entry(first!), entry(second!)]),
        collection('a', [entry(third!)]),
      ]).execute(NOW);

      await withCollections([collection('b', [entry(second!), entry(third!)])]).execute(NOW);

      expect(await prisma.collection.findMany({ select: { slug: true } })).toEqual([{ slug: 'b' }]);
      expect(await linksOf('b')).toEqual([second!.id, third!.id].sort((a, b) => a - b));
    });

    it('mantém o vínculo do jogo que saiu do catálogo e avisa', async () => {
      const games = [entry(first!), entry(second!)];
      await withCollections([collection('b', games)]).execute(NOW);
      catalog.games = catalog.games.map((g) => (g.id === first!.id ? { ...g, game_status: 6 } : g));

      const result = await withCollections([collection('b', games)]).execute(NOW);

      expect(await gameRow(first!.id)).toMatchObject({ inCatalog: false });
      expect(await linksOf('b')).toEqual([first!.id, second!.id].sort((a, b) => a - b));
      expect(
        (await flagsOf(result.runId)).filter(
          (f) => f.kind === ReviewFlagKind.COLLECTION_GAME_OUT_OF_CATALOG,
        ),
      ).toMatchObject([{ igdbId: first!.id, detail: { collection: 'b', catalogGames: 1 } }]);
    });
  });

  it('não desativa nada quando a busca vem muito menor que a anterior', async () => {
    await ingest.execute(NOW);
    catalog.games = catalog.games.slice(5);

    const result = await ingest.execute(NOW);

    expect(result).toMatchObject({ status: IngestionStatus.SUCCEEDED, gamesDeactivated: 0 });
    expect(result.errorSummary).toContain('nenhum foi desativado');
    expect(await prisma.game.count({ where: { inCatalog: false } })).toBe(0);
  });

  it.each<[string, (fake: FakeCatalog) => void, string]>([
    [
      'popularidade fora da grade',
      (fake) => fake.wantToPlay.set(accepted[0]!.id, 2.5 * UNIT),
      'não são múltiplos inteiros',
    ],
    [
      'jogos fora do schema acima do teto',
      (fake) => delete fake.games[0]!.name,
      'falharam no schema',
    ],
  ])('falha sem gravar nada: %s', async (_, breakIt, message) => {
    breakIt(catalog);

    const result = await ingest.execute(NOW);

    expect(result.status).toBe(IngestionStatus.FAILED);
    expect(result.errorSummary).toContain(message);
    expect(await prisma.game.count()).toBe(0);
    const run = await prisma.ingestionRun.findUniqueOrThrow({ where: { id: result.runId } });
    expect(run.status).toBe(IngestionStatus.FAILED);
    expect(run.finishedAt).toBeInstanceOf(Date);
  });

  it('registra a falha da IGDB sem gravar nada', async () => {
    server.replyOnce({ status: 400, body: { message: 'consulta inválida' } });

    const result = await ingest.execute(NOW);

    expect(result.status).toBe(IngestionStatus.FAILED);
    expect(result.errorSummary).toContain('HTTP 400');
    expect(await prisma.game.count()).toBe(0);
  });
});
