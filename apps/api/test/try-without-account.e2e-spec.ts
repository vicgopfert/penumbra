import {
  ApiErrorSchema,
  LibrarySchema,
  PreferenceOptionsSchema,
  PreferencesSchema,
  RecommendationOverviewSchema,
  UserSchema,
} from '@indie/contracts';
import { type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { ContentIndexRepository } from '../src/modules/recommendation/content-index.repository';
import { ContentIndexService } from '../src/modules/recommendation/content-index.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { CatalogBuilder } from './support/catalog-builder';
import { contentIndexLoaded } from './support/content-index';
import { createApp, sessionHelpers } from './support/e2e-app';

const CHOICES = { games: ['celeste', 'inside'], genres: ['puzzle'], themes: [], tags: [] };

async function seedCatalog(app: INestApplication<App>) {
  const prisma = app.get(PrismaService);
  await prisma.$executeRaw`TRUNCATE "User", "Game", "Feature", "Company" CASCADE`;
  const catalog = new CatalogBuilder(prisma);
  const games = [
    { name: 'Hollow Knight', genres: ['Platform', 'Adventure'], themes: ['Fantasy'], pop: 0.9 },
    { name: 'Ori', genres: ['Platform', 'Adventure'], themes: ['Fantasy'], pop: 0.8 },
    { name: 'Celeste', genres: ['Platform'], themes: ['Action'], pop: 0.7 },
    { name: 'Inside', genres: ['Puzzle', 'Platform'], themes: ['Horror'], pop: 0.5 },
    { name: 'Baba Is You', genres: ['Puzzle'], themes: ['Comedy'], pop: 0.3 },
    { name: 'Darkwood', genres: ['Shooter'], themes: ['Horror', 'Survival'], pop: 0.1 },
    { name: 'Limbo', genres: ['Puzzle', 'Platform'], themes: ['Horror'], pop: 0.4 },
  ];
  for (const { pop, ...game } of games) await catalog.game({ ...game, popularity: pop });
  await prisma.feature.updateMany({ data: { idf: 1 } });
  await app.get(ContentIndexService).reload();
}

describe('Experimentar sem conta (B-105)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let helpers: ReturnType<typeof sessionHelpers>;

  beforeAll(async () => {
    app = await createApp();
    prisma = app.get(PrismaService);
    helpers = sessionHelpers(app);
  });

  beforeEach(() => seedCatalog(app));

  afterAll(() => app.close());

  const origin = () => app.get(ConfigService).getOrThrow<string>('WEB_ORIGIN');
  const preview = (body: object) =>
    helpers.server().post('/api/recommendations/preview').set('Origin', origin()).send(body);

  // Linhas de todas as tabelas, para provar que a prévia não grava nada.
  const rowCounts = async () => {
    const tables = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations'`;
    const counts: Record<string, number> = {};
    for (const { table_name } of tables) {
      const [row] = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
        `SELECT count(*) AS count FROM "${table_name}"`,
      );
      counts[table_name] = Number(row!.count);
    }
    return counts;
  };

  it('sem sessão, monta a lista com os jogos escolhidos fora dela, sem gravar nenhuma linha', async () => {
    const before = await rowCounts();

    const response = await preview({ ...CHOICES, mode: 'BALANCED' });

    expect(response.status).toBe(200);
    const overview = RecommendationOverviewSchema.parse(response.body);
    expect(overview).toMatchObject({ mode: 'BALANCED', basis: 'profile' });
    const slugs = overview.main.items.map(({ game }) => game.slug);
    expect(slugs.length).toBeGreaterThan(0);
    expect(slugs).not.toContain('celeste');
    expect(slugs).not.toContain('inside');
    expect(overview.main.items.every(({ reason }) => reason !== null)).toBe(true);
    expect(await rowCounts()).toEqual(before);
  });

  it('recusa menos de 3 escolhas, gosto fora das opções e jogo fora do catálogo com 400', async () => {
    const few = await preview({ games: ['celeste'], genres: ['puzzle'], mode: 'BALANCED' });
    const unknown = await preview({
      games: ['celeste', 'nao-existe'],
      genres: ['indie-inventado'],
      mode: 'BALANCED',
    });

    expect(few.status).toBe(400);
    expect(unknown.status).toBe(400);
    expect(ApiErrorSchema.parse(unknown.body).message).toEqual([
      'genres: Opção desconhecida: indie-inventado.',
      'games: Jogo fora do catálogo: nao-existe.',
    ]);
  });

  it('as opções de gostos são públicas e iguais às da conta', async () => {
    const cookie = await helpers.register('jogadora@example.com');
    const open = await helpers.server().get('/api/preferences/options');
    const account = await helpers.as(cookie).get('/api/me/preferences/options');

    expect(open.status).toBe(200);
    expect(PreferenceOptionsSchema.parse(open.body)).toEqual(account.body);
  });

  it('salvar grava os gostos e os jogos como favoritos, e a visão geral vem deles', async () => {
    const previewed = RecommendationOverviewSchema.parse(
      (await preview({ ...CHOICES, mode: 'BALANCED' })).body,
    );
    const cookie = await helpers.register('jogadora@example.com');

    const saved = await helpers.as(cookie).put('/api/me/onboarding/choices', CHOICES);

    expect(saved.status).toBe(204);
    const user = UserSchema.parse((await helpers.as(cookie).get('/api/auth/me')).body);
    expect(user.onboardingCompletedAt).not.toBeNull();
    const preferences = PreferencesSchema.parse(
      (await helpers.as(cookie).get('/api/me/preferences')).body,
    );
    expect(preferences.genres.map(({ slug }) => slug)).toEqual(['puzzle']);
    const library = LibrarySchema.parse((await helpers.as(cookie).get('/api/me/library')).body);
    expect(library.lists.FAVORITE.map(({ game }) => game.slug).sort()).toEqual([
      'celeste',
      'inside',
    ]);
    expect(library.ratings).toEqual([]);
    const overview = RecommendationOverviewSchema.parse(
      (await helpers.as(cookie).get('/api/recommendations?mode=balanced')).body,
    );
    const previewSlugs = previewed.main.items.map(({ game }) => game.slug);
    expect(overview.basis).toBe('profile');
    for (const { game } of overview.main.items) expect(previewSlugs).toContain(game.slug);
  });

  it('salvar não tira um jogo de "ocultados" nem o põe nos favoritos ou em "quero jogar" (B-107)', async () => {
    const cookie = await helpers.register('jogadora@example.com');
    await helpers.as(cookie).put('/api/me/lists/dismissed/celeste');

    const saved = await helpers.as(cookie).put('/api/me/onboarding/choices', CHOICES);

    expect(saved.status).toBe(204);
    const library = LibrarySchema.parse((await helpers.as(cookie).get('/api/me/library')).body);
    expect(library.lists.DISMISSED.map(({ game }) => game.slug)).toEqual(['celeste']);
    expect(library.lists.FAVORITE.map(({ game }) => game.slug)).toEqual(['inside']);
    expect(library.lists.WANT_TO_PLAY).toEqual([]);
  });

  it('com a partida a frio concluída, salvar responde 409 e não muda os gostos', async () => {
    const cookie = await helpers.register('jogadora@example.com');
    await helpers
      .as(cookie)
      .put('/api/me/preferences', { genres: ['shooter', 'adventure', 'platform'] });

    const saved = await helpers.as(cookie).put('/api/me/onboarding/choices', CHOICES);

    expect(saved.status).toBe(409);
    expect(ApiErrorSchema.parse(saved.body).message).toBe(
      'Esta conta já tem gostos escolhidos; as escolhas da prévia não foram salvas.',
    );
    const preferences = PreferencesSchema.parse(
      (await helpers.as(cookie).get('/api/me/preferences')).body,
    );
    expect(preferences.genres.map(({ slug }) => slug).sort()).toEqual([
      'adventure',
      'platform',
      'shooter',
    ]);
  });
});

describe('Prévia sem o índice de conteúdo', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createApp((builder) =>
      builder
        .overrideProvider(ContentIndexRepository)
        .useValue({ loadRows: () => Promise.reject(new Error('banco fora do ar')) }),
    );
  });

  afterAll(() => app.close());

  it('responde 503 com a mensagem das recomendações', async () => {
    const origin = app.get(ConfigService).getOrThrow<string>('WEB_ORIGIN');
    const response = await request(app.getHttpServer())
      .post('/api/recommendations/preview')
      .set('Origin', origin)
      .send({ ...CHOICES, mode: 'BALANCED' });

    expect(response.status).toBe(503);
    expect(ApiErrorSchema.parse(response.body).message).toBe(
      'As recomendações ainda não estão disponíveis; tente novamente em alguns instantes.',
    );
  });
});

describe('Limite por IP da prévia', () => {
  let app: INestApplication<App>;

  // Com o throttler de verdade: a aplicação dos outros testes o desliga.
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    await contentIndexLoaded(app);
    await seedCatalog(app);
  });

  afterAll(() => app.close());

  it('a 21ª prévia no mesmo minuto recebe 429', async () => {
    const origin = app.get(ConfigService).getOrThrow<string>('WEB_ORIGIN');
    const send = () =>
      request(app.getHttpServer())
        .post('/api/recommendations/preview')
        .set('Origin', origin)
        .send({ ...CHOICES, mode: 'BALANCED' });

    for (let attempt = 0; attempt < 20; attempt++) expect((await send()).status).toBe(200);

    expect((await send()).status).toBe(429);
  });
});
