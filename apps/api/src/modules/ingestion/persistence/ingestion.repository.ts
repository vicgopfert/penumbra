import {
  FeatureType,
  IngestionStatus,
  MediaKind,
  type Prisma,
  type ReleaseStatus,
  StudioCountrySource,
  TagSource,
} from '../../../generated/prisma/client';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { CollectionWrite } from '../collections/collections';
import type { GameMedia } from '../igdb/game-media';
import type { StoreLink } from '../igdb/store-links';
import type { MappedGame } from '../model/mapped-game';
import type { ReviewFlag } from '../model/review-flag';
import type { StoredGame } from '../model/stored-game';
import type { StudioCountry } from '../studio-country/studio-country';
import type { FeatureKey } from '../../recommendation/tfidf';
import { positiveReviews } from '../../recommendation/scoring/quality';
import type { SteamReviews } from '../../tags/steam-store.client';
import type { AssignedTags } from '../../tags/tags';

export interface CatalogGame {
  game: MappedGame;
  verdict: unknown;
  // A situação gravada (R1 do B-110), com o acesso antecipado; a do `game` é só pela data.
  releaseStatus: ReleaseStatus;
  steamEarlyAccess: boolean | null;
  popularityCount: number;
  popularityNorm: number;
  studioCountry: StudioCountry;
  steamAppId: number | null;
  tagSource: TagSource | null;
  steamReviews: SteamReviews | null;
  storeLinks: StoreLink[];
  // null quando a consulta de mídia falhou: a mídia gravada fica como está.
  media: GameMedia | null;
}

export interface OutOfCatalogGame {
  igdbId: number;
  verdict: unknown;
  firstReleaseDate?: Date | null;
  releaseDatePrecision?: MappedGame['releaseDatePrecision'];
  releaseStatus?: ReleaseStatus;
}

export interface CatalogWrite {
  criteriaVersion: string;
  evaluatedAt: Date;
  catalog: CatalogGame[];
  outOfCatalog: OutOfCatalogGame[];
  idf: ReadonlyMap<FeatureKey, number>;
  collections: CollectionWrite[];
  flags: ReviewFlag[];
}

export interface RunOutcome {
  status: IngestionStatus;
  gamesFetched: number;
  gamesUpserted: number;
  gamesRejected: number;
  gamesInvalid: number;
  gamesDeactivated: number;
  flagsRaised: number;
  popularityUnit?: number | null;
  popularityMax?: number | null;
  popularityMedian?: number | null;
  errorSummary?: string | null;
}

export interface PreviousRun {
  gamesFetched: number;
  evaluatedAt: Date;
}

// Lotes por comando: arrays enormes num único parâmetro pesam no banco remoto.
const ROWS_PER_STATEMENT = 5000;
const GAMES_PER_LINK_STATEMENT = 2000;

// A transação cobre só a gravação, que leva cerca de um minuto para o catálogo inteiro; a busca e
// o cálculo acontecem antes dela. O padrão do Prisma (5 s) não comporta essa gravação.
export const WRITE_TIMEOUT_MS = 5 * 60_000;
// Antes da gravação, o banco fica minutos parado durante a busca das etiquetas, e o Neon suspende
// depois de 5 min; acordar e reconectar passa do padrão do Prisma (2 s) para abrir a transação.
export const WRITE_MAX_WAIT_MS = 30_000;

const day = (date: Date | null | undefined) => date?.toISOString().slice(0, 10) ?? null;

// Cada execução reavalia o catálogo inteiro, mas só regrava a linha que mudou: no PostgreSQL,
// toda atualização deixa uma linha morta, e o banco gratuito tem 1 GB.
export class IngestionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async startRun(criteriaVersion: string, evaluatedAt: Date) {
    const run = await this.prisma.ingestionRun.create({ data: { criteriaVersion, evaluatedAt } });
    return run.id;
  }

  async finishRun(runId: string, outcome: RunOutcome) {
    await this.prisma.ingestionRun.update({
      where: { id: runId },
      data: { ...outcome, finishedAt: new Date() },
    });
  }

  async lastSucceededRun(): Promise<PreviousRun | null> {
    return this.prisma.ingestionRun.findFirst({
      where: { status: IngestionStatus.SUCCEEDED },
      orderBy: { startedAt: 'desc' },
      select: { gamesFetched: true, evaluatedAt: true },
    });
  }

  // Todo jogo gravado foi avaliado pela última execução bem-sucedida, então a data dela é a da
  // avaliação anterior de cada um.
  // Países que vieram do Wikidata na última gravação, para manter quando ele estiver fora do ar.
  async wikidataCountries() {
    const rows = await this.prisma.game.findMany({
      where: { studioCountrySource: StudioCountrySource.WIKIDATA },
      select: { igdbId: true, studioCountryCode: true },
    });
    return new Map(rows.map((r) => [r.igdbId, r.studioCountryCode!]));
  }

  // As etiquetas da Steam dos jogos do catálogo, para manter quando a loja estiver fora do ar.
  async storedSteamTags(): Promise<Map<number, AssignedTags>> {
    const rows = await this.prisma.game.findMany({
      where: { inCatalog: true, tagSource: TagSource.STEAM },
      select: {
        igdbId: true,
        steamAppId: true,
        features: {
          where: { feature: { type: FeatureType.TAG } },
          select: { rank: true, feature: { select: { igdbId: true } } },
        },
      },
    });
    return new Map(
      rows.map(({ igdbId, steamAppId, features }) => [
        igdbId,
        {
          steamAppId,
          source: TagSource.STEAM,
          tags: features
            .map(({ rank, feature }) => ({ tagid: feature.igdbId, rank }))
            .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity)),
        },
      ]),
    );
  }

  async storedSteamReviews(): Promise<Map<number, SteamReviews>> {
    const rows = await this.prisma.game.findMany({
      where: {
        inCatalog: true,
        steamReviewTotal: { not: null },
        steamReviewPercent: { not: null },
      },
      select: { igdbId: true, steamReviewTotal: true, steamReviewPercent: true },
    });
    return new Map(
      rows.map(({ igdbId, steamReviewTotal, steamReviewPercent }) => [
        igdbId,
        { total: steamReviewTotal!, percentPositive: steamReviewPercent! },
      ]),
    );
  }

  async storedSteamEarlyAccess() {
    const rows = await this.prisma.game.findMany({
      where: { inCatalog: true, steamEarlyAccess: { not: null } },
      select: { igdbId: true, steamEarlyAccess: true },
    });
    return new Map(rows.map(({ igdbId, steamEarlyAccess }) => [igdbId, steamEarlyAccess!]));
  }

  async storedGames(previous: PreviousRun | null) {
    const rows = await this.prisma.game.findMany({
      select: {
        igdbId: true,
        name: true,
        inCatalog: true,
        firstReleaseDate: true,
        releaseStatus: true,
        criteriaVersion: true,
        syncedAt: true,
        popularityCount: true,
      },
    });
    return new Map<number, StoredGame>(
      rows.map(({ syncedAt, ...row }) => [
        row.igdbId,
        { ...row, evaluatedAt: previous?.evaluatedAt ?? syncedAt },
      ]),
    );
  }

  // Tudo numa transação: se um comando falhar, o banco fica como estava e a próxima execução refaz.
  async writeCatalog(runId: string, write: CatalogWrite) {
    await this.prisma.$transaction(
      [
        ...this.upsertCompanies(write.catalog),
        ...this.upsertPlatforms(write.catalog),
        ...this.upsertFeatures(write),
        ...this.upsertCatalogGames(write),
        ...this.markOutOfCatalog(write),
        ...this.syncGameCompanies(write.catalog),
        ...this.syncGameFeatures(write.catalog),
        ...this.syncGameLanguages(write.catalog),
        ...this.syncGamePlatforms(write.catalog),
        ...this.syncGameStoreLinks(write.catalog),
        ...this.syncGameMedia(write.catalog),
        ...this.syncCollections(write.collections),
        ...this.insertFlags(runId, write.flags),
      ],
      { maxWait: WRITE_MAX_WAIT_MS, timeout: WRITE_TIMEOUT_MS },
    );
  }

  private upsertCompanies(catalog: CatalogGame[]) {
    const companies = new Map(
      catalog.flatMap(({ game }) => game.companies.map((c) => [c.igdbId, c] as const)),
    );
    return chunked(
      [...companies.values()],
      (rows) => this.prisma.$executeRaw`
      INSERT INTO "Company" AS co ("id", "igdbId", "name", "countryCode")
      SELECT gen_random_uuid(), t.igdb_id, t.name, c."code"
      FROM unnest(
        ${rows.map((r) => r.igdbId)}::int[],
        ${rows.map((r) => r.name)}::text[],
        ${rows.map((r) => r.countryCode)}::int[]
      ) AS t(igdb_id, name, country_code)
      LEFT JOIN "Country" c ON c."code" = t.country_code
      ON CONFLICT ("igdbId") DO UPDATE
      SET "name" = EXCLUDED."name", "countryCode" = EXCLUDED."countryCode"
      WHERE (co."name", co."countryCode") IS DISTINCT FROM (EXCLUDED."name", EXCLUDED."countryCode")`,
    );
  }

  private upsertPlatforms(catalog: CatalogGame[]) {
    const platforms = new Map(
      catalog.flatMap(({ game }) => game.platforms.map((p) => [p.igdbId, p] as const)),
    );
    return chunked(
      [...platforms.values()],
      (rows) => this.prisma.$executeRaw`
      INSERT INTO "Platform" AS p ("id", "igdbId", "slug", "name", "abbreviation")
      SELECT gen_random_uuid(), t.igdb_id, t.slug, t.name, t.abbreviation
      FROM unnest(
        ${rows.map((r) => r.igdbId)}::int[],
        ${rows.map((r) => r.slug)}::text[],
        ${rows.map((r) => r.name)}::text[],
        ${rows.map((r) => r.abbreviation)}::text[]
      ) AS t(igdb_id, slug, name, abbreviation)
      ON CONFLICT ("igdbId") DO UPDATE
      SET "slug" = EXCLUDED."slug", "name" = EXCLUDED."name", "abbreviation" = EXCLUDED."abbreviation"
      WHERE (p."slug", p."name", p."abbreviation") IS DISTINCT FROM
        (EXCLUDED."slug", EXCLUDED."name", EXCLUDED."abbreviation")`,
    );
  }

  private upsertFeatures({ catalog, idf }: CatalogWrite) {
    const features = new Map(
      catalog.flatMap(({ game }) =>
        game.features.map((f) => [`${f.type}:${f.igdbId}`, f] as const),
      ),
    );
    const rows = [...features].map(([key, f]) => ({ ...f, idf: idf.get(key) ?? 0 }));
    return [
      this.prisma.$executeRaw`
        UPDATE "Feature" f SET "idf" = 0
        WHERE f."idf" <> 0 AND NOT EXISTS (
          SELECT 1 FROM unnest(
            ${rows.map((r) => r.type)}::text[],
            ${rows.map((r) => r.igdbId)}::int[]
          ) AS t(type, igdb_id)
          WHERE f."type" = t.type::"FeatureType" AND f."igdbId" = t.igdb_id
        )`,
      ...chunked(
        rows,
        (batch) => this.prisma.$executeRaw`
        INSERT INTO "Feature" AS fe ("id", "type", "igdbId", "name", "slug", "idf")
        SELECT gen_random_uuid(), t.type::"FeatureType", t.igdb_id, t.name, t.slug, t.idf
        FROM unnest(
          ${batch.map((f) => f.type)}::text[],
          ${batch.map((f) => f.igdbId)}::int[],
          ${batch.map((f) => f.name)}::text[],
          ${batch.map((f) => f.slug)}::text[],
          ${batch.map((f) => f.idf)}::float8[]
        ) AS t(type, igdb_id, name, slug, idf)
        ON CONFLICT ("type", "igdbId") DO UPDATE
        SET "name" = EXCLUDED."name", "slug" = EXCLUDED."slug", "idf" = EXCLUDED."idf"
        WHERE (fe."name", fe."slug", fe."idf") IS DISTINCT FROM
          (EXCLUDED."name", EXCLUDED."slug", EXCLUDED."idf")`,
      ),
    ];
  }

  // syncedAt é a data da última mudança da linha, não da última avaliação.
  private upsertCatalogGames({ catalog, criteriaVersion, evaluatedAt }: CatalogWrite) {
    return chunked(
      catalog,
      (rows) => this.prisma.$executeRaw`
      INSERT INTO "Game" AS g (
        "id", "igdbId", "slug", "name", "summary", "coverImageId", "firstReleaseDate",
        "releaseDatePrecision", "releaseStatus", "steamEarlyAccess", "popularityCount", "popularityNorm", "inCatalog", "storeUrl",
        "studioCountryCode", "studioCountrySource", "steamAppId", "tagSource",
        "steamReviewTotal", "steamReviewPercent", "steamReviewPositive", "syncedAt",
        "criteriaVerdict", "criteriaVersion"
      )
      SELECT gen_random_uuid(), t.igdb_id, t.slug, t.name, t.summary, t.cover, t.released::date,
        t.precision::"ReleaseDatePrecision", t.status::"ReleaseStatus", t.steam_early_access, t.raw, t.norm, true, t.store, c."code",
        CASE WHEN c."code" IS NULL THEN NULL ELSE t.country_source::"StudioCountrySource" END,
        t.steam_app_id, t.tag_source::"TagSource", t.review_total, t.review_percent,
        t.review_positive, ${evaluatedAt}, t.verdict::jsonb, ${criteriaVersion}
      FROM unnest(
        ${rows.map((r) => r.game.igdbId)}::int[],
        ${rows.map((r) => r.game.slug)}::text[],
        ${rows.map((r) => r.game.name)}::text[],
        ${rows.map((r) => r.game.summary)}::text[],
        ${rows.map((r) => r.game.coverImageId)}::text[],
        ${rows.map((r) => day(r.game.firstReleaseDate))}::text[],
        ${rows.map((r) => r.game.releaseDatePrecision)}::text[],
        ${rows.map((r) => r.releaseStatus)}::text[],
        ${rows.map((r) => r.steamEarlyAccess)}::bool[],
        ${rows.map((r) => r.popularityCount)}::int[],
        ${rows.map((r) => r.popularityNorm)}::float8[],
        ${rows.map((r) => r.game.storeUrl)}::text[],
        ${rows.map((r) => r.studioCountry.code)}::int[],
        ${rows.map((r) => r.studioCountry.source)}::text[],
        ${rows.map((r) => r.steamAppId)}::int[],
        ${rows.map((r) => r.tagSource)}::text[],
        ${rows.map((r) => r.steamReviews?.total ?? null)}::int[],
        ${rows.map((r) => r.steamReviews?.percentPositive ?? null)}::int[],
        ${rows.map((r) => (r.steamReviews ? positiveReviews(r.steamReviews) : null))}::int[],
        ${rows.map((r) => JSON.stringify(r.verdict))}::text[]
      ) AS t(igdb_id, slug, name, summary, cover, released, precision, status, steam_early_access, raw, norm, store, country, country_source, steam_app_id, tag_source, review_total, review_percent, review_positive, verdict)
      LEFT JOIN "Country" c ON c."code" = t.country
      ON CONFLICT ("igdbId") DO UPDATE SET
        "slug" = EXCLUDED."slug", "name" = EXCLUDED."name", "summary" = EXCLUDED."summary",
        "coverImageId" = EXCLUDED."coverImageId", "firstReleaseDate" = EXCLUDED."firstReleaseDate",
        "releaseDatePrecision" = EXCLUDED."releaseDatePrecision",
        "releaseStatus" = EXCLUDED."releaseStatus", "steamEarlyAccess" = EXCLUDED."steamEarlyAccess",
        "popularityCount" = EXCLUDED."popularityCount",
        "popularityNorm" = EXCLUDED."popularityNorm", "inCatalog" = true,
        "storeUrl" = EXCLUDED."storeUrl", "studioCountryCode" = EXCLUDED."studioCountryCode",
        "studioCountrySource" = EXCLUDED."studioCountrySource", "steamAppId" = EXCLUDED."steamAppId",
        "tagSource" = EXCLUDED."tagSource", "steamReviewTotal" = EXCLUDED."steamReviewTotal",
        "steamReviewPercent" = EXCLUDED."steamReviewPercent",
        "steamReviewPositive" = EXCLUDED."steamReviewPositive", "syncedAt" = EXCLUDED."syncedAt",
        "criteriaVerdict" = EXCLUDED."criteriaVerdict", "criteriaVersion" = EXCLUDED."criteriaVersion"
      WHERE (
        g."slug", g."name", g."summary", g."coverImageId", g."firstReleaseDate",
        g."releaseDatePrecision", g."releaseStatus", g."steamEarlyAccess", g."popularityCount", g."popularityNorm", g."inCatalog", g."storeUrl", g."studioCountryCode",
        g."studioCountrySource", g."steamAppId", g."tagSource", g."steamReviewTotal",
        g."steamReviewPercent", g."steamReviewPositive", g."criteriaVerdict", g."criteriaVersion"
      ) IS DISTINCT FROM (
        EXCLUDED."slug", EXCLUDED."name", EXCLUDED."summary", EXCLUDED."coverImageId",
        EXCLUDED."firstReleaseDate", EXCLUDED."releaseDatePrecision", EXCLUDED."releaseStatus",
        EXCLUDED."steamEarlyAccess", EXCLUDED."popularityCount",
        EXCLUDED."popularityNorm", true, EXCLUDED."storeUrl", EXCLUDED."studioCountryCode",
        EXCLUDED."studioCountrySource", EXCLUDED."steamAppId", EXCLUDED."tagSource",
        EXCLUDED."steamReviewTotal", EXCLUDED."steamReviewPercent", EXCLUDED."steamReviewPositive",
        EXCLUDED."criteriaVerdict", EXCLUDED."criteriaVersion"
      )`,
    );
  }

  // Jogo que sai do catálogo não é apagado: avaliações e listas de usuários apontam para ele.
  private markOutOfCatalog({ outOfCatalog, criteriaVersion, evaluatedAt }: CatalogWrite) {
    return chunked(
      outOfCatalog,
      (rows) => this.prisma.$executeRaw`
      UPDATE "Game" g SET
        "inCatalog" = false,
        "criteriaVerdict" = n.verdict,
        "criteriaVersion" = ${criteriaVersion},
        "syncedAt" = ${evaluatedAt},
        "firstReleaseDate" = n.released,
        "releaseDatePrecision" = n.precision,
        "releaseStatus" = n.status
      FROM (
        SELECT t.igdb_id, t.verdict::jsonb AS verdict,
          CASE WHEN t.refreshed THEN t.released::date ELSE g2."firstReleaseDate" END AS released,
          CASE WHEN t.refreshed THEN t.precision::"ReleaseDatePrecision"
            ELSE g2."releaseDatePrecision" END AS precision,
          COALESCE(t.status::"ReleaseStatus", g2."releaseStatus") AS status
        FROM unnest(
          ${rows.map((r) => r.igdbId)}::int[],
          ${rows.map((r) => JSON.stringify(r.verdict))}::text[],
          ${rows.map((r) => r.firstReleaseDate !== undefined)}::bool[],
          ${rows.map((r) => day(r.firstReleaseDate))}::text[],
          ${rows.map((r) => r.releaseDatePrecision ?? null)}::text[],
          ${rows.map((r) => r.releaseStatus ?? null)}::text[]
        ) AS t(igdb_id, verdict, refreshed, released, precision, status)
        JOIN "Game" g2 ON g2."igdbId" = t.igdb_id
      ) AS n
      WHERE g."igdbId" = n.igdb_id
        AND (g."inCatalog", g."criteriaVerdict", g."criteriaVersion", g."firstReleaseDate",
          g."releaseDatePrecision", g."releaseStatus")
          IS DISTINCT FROM (false, n.verdict, ${criteriaVersion}, n.released, n.precision, n.status)`,
    );
  }

  // Ligações por diferença: apaga a que saiu, insere a que falta e atualiza a que mudou.
  private syncGameCompanies(catalog: CatalogGame[]) {
    return chunked(
      catalog,
      (games) => {
        const ids = games.map(({ game }) => game.igdbId);
        const rows = games.flatMap(({ game }) =>
          game.companies.map((c) => ({ gameId: game.igdbId, ...c })),
        );
        const gameIds = rows.map((r) => r.gameId);
        const companyIds = rows.map((r) => r.igdbId);
        return [
          this.prisma.$executeRaw`
          DELETE FROM "GameCompany" gc USING "Game" g, "Company" c
          WHERE gc."gameId" = g."id" AND gc."companyId" = c."id" AND g."igdbId" = ANY(${ids}::int[])
            AND NOT EXISTS (
              SELECT 1 FROM unnest(${gameIds}::int[], ${companyIds}::int[]) AS t(game_id, company_id)
              WHERE t.game_id = g."igdbId" AND t.company_id = c."igdbId"
            )`,
          this.prisma.$executeRaw`
          INSERT INTO "GameCompany" AS gc ("gameId", "companyId", "isDeveloper", "isPublisher")
          SELECT g."id", c."id", t.developer, t.publisher
          FROM unnest(
            ${gameIds}::int[],
            ${companyIds}::int[],
            ${rows.map((r) => r.isDeveloper)}::bool[],
            ${rows.map((r) => r.isPublisher)}::bool[]
          ) AS t(game_id, company_id, developer, publisher)
          JOIN "Game" g ON g."igdbId" = t.game_id
          JOIN "Company" c ON c."igdbId" = t.company_id
          ON CONFLICT ("gameId", "companyId") DO UPDATE
          SET "isDeveloper" = EXCLUDED."isDeveloper", "isPublisher" = EXCLUDED."isPublisher"
          WHERE (gc."isDeveloper", gc."isPublisher") IS DISTINCT FROM
            (EXCLUDED."isDeveloper", EXCLUDED."isPublisher")`,
        ];
      },
      GAMES_PER_LINK_STATEMENT,
    );
  }

  private syncGameFeatures(catalog: CatalogGame[]) {
    return chunked(
      catalog,
      (games) => {
        const ids = games.map(({ game }) => game.igdbId);
        const rows = games.flatMap(({ game }) =>
          game.features.map((f) => ({ gameId: game.igdbId, ...f })),
        );
        const gameIds = rows.map((r) => r.gameId);
        const types = rows.map((r) => r.type);
        const featureIds = rows.map((r) => r.igdbId);
        return [
          this.prisma.$executeRaw`
          DELETE FROM "GameFeature" gf USING "Game" g, "Feature" f
          WHERE gf."gameId" = g."id" AND gf."featureId" = f."id" AND g."igdbId" = ANY(${ids}::int[])
            AND NOT EXISTS (
              SELECT 1 FROM unnest(${gameIds}::int[], ${types}::text[], ${featureIds}::int[])
                AS t(game_id, type, feature_id)
              WHERE t.game_id = g."igdbId" AND t.type::"FeatureType" = f."type"
                AND t.feature_id = f."igdbId"
            )`,
          this.prisma.$executeRaw`
          INSERT INTO "GameFeature" AS gf ("gameId", "featureId", "rank")
          SELECT g."id", f."id", t.rank
          FROM unnest(
            ${gameIds}::int[],
            ${types}::text[],
            ${featureIds}::int[],
            ${rows.map((r) => r.rank ?? null)}::int[]
          ) AS t(game_id, type, feature_id, rank)
          JOIN "Game" g ON g."igdbId" = t.game_id
          JOIN "Feature" f ON f."type" = t.type::"FeatureType" AND f."igdbId" = t.feature_id
          ON CONFLICT ("gameId", "featureId") DO UPDATE SET "rank" = EXCLUDED."rank"
          WHERE gf."rank" IS DISTINCT FROM EXCLUDED."rank"`,
        ];
      },
      GAMES_PER_LINK_STATEMENT,
    );
  }

  private syncGamePlatforms(catalog: CatalogGame[]) {
    return chunked(
      catalog,
      (games) => {
        const ids = games.map(({ game }) => game.igdbId);
        const rows = games.flatMap(({ game }) =>
          game.platforms.map((p) => ({ gameId: game.igdbId, platformId: p.igdbId })),
        );
        const gameIds = rows.map((r) => r.gameId);
        const platformIds = rows.map((r) => r.platformId);
        return [
          this.prisma.$executeRaw`
          DELETE FROM "GamePlatform" gp USING "Game" g, "Platform" p
          WHERE gp."gameId" = g."id" AND gp."platformId" = p."id" AND g."igdbId" = ANY(${ids}::int[])
            AND NOT EXISTS (
              SELECT 1 FROM unnest(${gameIds}::int[], ${platformIds}::int[]) AS t(game_id, platform_id)
              WHERE t.game_id = g."igdbId" AND t.platform_id = p."igdbId"
            )`,
          this.prisma.$executeRaw`
          INSERT INTO "GamePlatform" ("gameId", "platformId")
          SELECT g."id", p."id"
          FROM unnest(${gameIds}::int[], ${platformIds}::int[]) AS t(game_id, platform_id)
          JOIN "Game" g ON g."igdbId" = t.game_id
          JOIN "Platform" p ON p."igdbId" = t.platform_id
          ON CONFLICT ("gameId", "platformId") DO NOTHING`,
        ];
      },
      GAMES_PER_LINK_STATEMENT,
    );
  }

  private syncGameStoreLinks(catalog: CatalogGame[]) {
    return chunked(
      catalog,
      (games) => {
        const ids = games.map(({ game }) => game.igdbId);
        const rows = games.flatMap(({ game, storeLinks }) =>
          storeLinks.map((link) => ({ gameId: game.igdbId, ...link })),
        );
        const gameIds = rows.map((r) => r.gameId);
        const stores = rows.map((r) => r.store);
        return [
          this.prisma.$executeRaw`
          DELETE FROM "GameStoreLink" gs USING "Game" g
          WHERE gs."gameId" = g."id" AND g."igdbId" = ANY(${ids}::int[])
            AND NOT EXISTS (
              SELECT 1 FROM unnest(${gameIds}::int[], ${stores}::text[]) AS t(game_id, store)
              WHERE t.game_id = g."igdbId" AND t.store::"Store" = gs."store"
            )`,
          this.prisma.$executeRaw`
          INSERT INTO "GameStoreLink" AS gs ("gameId", "store", "url")
          SELECT g."id", t.store::"Store", t.url
          FROM unnest(${gameIds}::int[], ${stores}::text[], ${rows.map((r) => r.url)}::text[])
            AS t(game_id, store, url)
          JOIN "Game" g ON g."igdbId" = t.game_id
          ON CONFLICT ("gameId", "store") DO UPDATE SET "url" = EXCLUDED."url"
          WHERE gs."url" IS DISTINCT FROM EXCLUDED."url"`,
        ];
      },
      GAMES_PER_LINK_STATEMENT,
    );
  }

  private syncGameMedia(catalog: CatalogGame[]) {
    return chunked(
      catalog.filter(({ media }) => media !== null),
      (games) => {
        const ids = games.map(({ game }) => game.igdbId);
        const rows = games.flatMap(({ game, media }) =>
          mediaRows(media!).map((row) => ({ gameId: game.igdbId, ...row })),
        );
        const gameIds = rows.map((r) => r.gameId);
        const kinds = rows.map((r) => r.kind);
        const positions = rows.map((r) => r.position);
        return [
          this.prisma.$executeRaw`
          DELETE FROM "GameMedia" gm USING "Game" g
          WHERE gm."gameId" = g."id" AND g."igdbId" = ANY(${ids}::int[])
            AND NOT EXISTS (
              SELECT 1 FROM unnest(${gameIds}::int[], ${kinds}::text[], ${positions}::int[])
                AS t(game_id, kind, position)
              WHERE t.game_id = g."igdbId" AND t.kind::"MediaKind" = gm."kind"
                AND t.position = gm."position"
            )`,
          this.prisma.$executeRaw`
          INSERT INTO "GameMedia" AS gm ("gameId", "kind", "position", "externalId", "name")
          SELECT g."id", t.kind::"MediaKind", t.position, t.external_id, t.name
          FROM unnest(
            ${gameIds}::int[],
            ${kinds}::text[],
            ${positions}::int[],
            ${rows.map((r) => r.externalId)}::text[],
            ${rows.map((r) => r.name)}::text[]
          ) AS t(game_id, kind, position, external_id, name)
          JOIN "Game" g ON g."igdbId" = t.game_id
          ON CONFLICT ("gameId", "kind", "position") DO UPDATE
          SET "externalId" = EXCLUDED."externalId", "name" = EXCLUDED."name"
          WHERE (gm."externalId", gm."name") IS DISTINCT FROM (EXCLUDED."externalId", EXCLUDED."name")`,
        ];
      },
      GAMES_PER_LINK_STATEMENT,
    );
  }

  // Idioma fora do seed fica de fora: a ficha só mostra idiomas conhecidos.
  private syncGameLanguages(catalog: CatalogGame[]) {
    return chunked(
      catalog,
      (games) => {
        const ids = games.map(({ game }) => game.igdbId);
        const rows = games.flatMap(({ game }) =>
          game.languages.map((l) => ({ gameId: game.igdbId, ...l })),
        );
        const gameIds = rows.map((r) => r.gameId);
        const languageIds = rows.map((r) => r.languageIgdbId);
        return [
          this.prisma.$executeRaw`
          DELETE FROM "GameLanguage" gl USING "Game" g, "Language" l
          WHERE gl."gameId" = g."id" AND gl."languageId" = l."id" AND g."igdbId" = ANY(${ids}::int[])
            AND NOT EXISTS (
              SELECT 1 FROM unnest(${gameIds}::int[], ${languageIds}::int[]) AS t(game_id, language_id)
              WHERE t.game_id = g."igdbId" AND t.language_id = l."igdbId"
            )`,
          this.prisma.$executeRaw`
          INSERT INTO "GameLanguage" AS gl ("gameId", "languageId", "interface", "subtitles", "audio")
          SELECT g."id", l."id", t.interface, t.subtitles, t.audio
          FROM unnest(
            ${gameIds}::int[],
            ${languageIds}::int[],
            ${rows.map((r) => r.interface)}::bool[],
            ${rows.map((r) => r.subtitles)}::bool[],
            ${rows.map((r) => r.audio)}::bool[]
          ) AS t(game_id, language_id, interface, subtitles, audio)
          JOIN "Game" g ON g."igdbId" = t.game_id
          JOIN "Language" l ON l."igdbId" = t.language_id
          ON CONFLICT ("gameId", "languageId") DO UPDATE
          SET "interface" = EXCLUDED."interface", "subtitles" = EXCLUDED."subtitles",
            "audio" = EXCLUDED."audio"
          WHERE (gl."interface", gl."subtitles", gl."audio") IS DISTINCT FROM
            (EXCLUDED."interface", EXCLUDED."subtitles", EXCLUDED."audio")`,
        ];
      },
      GAMES_PER_LINK_STATEMENT,
    );
  }

  // Depois dos jogos, na mesma transação: o vínculo é resolvido pelo igdbId, e o jogo aprovado que
  // nunca foi gravado fica sem vínculo (o alerta da coleção já aponta).
  private syncCollections(collections: CollectionWrite[]) {
    const links = collections.flatMap((c) =>
      c.gameIgdbIds.map((igdbId) => ({ slug: c.slug, igdbId })),
    );
    return [
      this.prisma.$executeRaw`
        DELETE FROM "Collection" WHERE "slug" <> ALL(${collections.map((c) => c.slug)}::text[])`,
      this.prisma.$executeRaw`
        INSERT INTO "Collection" AS co ("id", "slug", "name", "description", "sortOrder")
        SELECT gen_random_uuid(), t.slug, t.name, t.description, t.sort_order
        FROM unnest(
          ${collections.map((c) => c.slug)}::text[],
          ${collections.map((c) => c.name)}::text[],
          ${collections.map((c) => c.description)}::text[],
          ${collections.map((c) => c.sortOrder)}::int[]
        ) AS t(slug, name, description, sort_order)
        ON CONFLICT ("slug") DO UPDATE
        SET "name" = EXCLUDED."name", "description" = EXCLUDED."description",
          "sortOrder" = EXCLUDED."sortOrder"
        WHERE (co."name", co."description", co."sortOrder") IS DISTINCT FROM
          (EXCLUDED."name", EXCLUDED."description", EXCLUDED."sortOrder")`,
      this.prisma.$executeRaw`
        DELETE FROM "CollectionGame" cg
        WHERE NOT EXISTS (
          SELECT 1 FROM unnest(
            ${links.map((l) => l.slug)}::text[],
            ${links.map((l) => l.igdbId)}::int[]
          ) AS t(slug, igdb_id)
          JOIN "Collection" co ON co."slug" = t.slug
          JOIN "Game" g ON g."igdbId" = t.igdb_id
          WHERE co."id" = cg."collectionId" AND g."id" = cg."gameId"
        )`,
      this.prisma.$executeRaw`
        INSERT INTO "CollectionGame" ("collectionId", "gameId")
        SELECT co."id", g."id"
        FROM unnest(
          ${links.map((l) => l.slug)}::text[],
          ${links.map((l) => l.igdbId)}::int[]
        ) AS t(slug, igdb_id)
        JOIN "Collection" co ON co."slug" = t.slug
        JOIN "Game" g ON g."igdbId" = t.igdb_id
        ON CONFLICT DO NOTHING`,
    ];
  }

  private insertFlags(runId: string, flags: ReviewFlag[]) {
    return chunked(
      flags,
      (rows) => this.prisma.$executeRaw`
      INSERT INTO "IngestionReviewFlag" ("id", "runId", "kind", "igdbId", "gameName", "detail")
      SELECT gen_random_uuid(), ${runId}::uuid, t.kind::"ReviewFlagKind", t.igdb_id, t.name, t.detail::jsonb
      FROM unnest(
        ${rows.map((r) => r.kind)}::text[],
        ${rows.map((r) => r.igdbId)}::int[],
        ${rows.map((r) => r.gameName)}::text[],
        ${rows.map((r) => JSON.stringify(r.detail))}::text[]
      ) AS t(kind, igdb_id, name, detail)`,
    );
  }
}

function mediaRows({ screenshots, artwork, videos }: GameMedia) {
  return [
    ...screenshots.map((externalId, position) => ({
      kind: MediaKind.SCREENSHOT,
      position,
      externalId,
      name: null,
    })),
    ...(artwork === null
      ? []
      : [{ kind: MediaKind.ARTWORK, position: 0, externalId: artwork, name: null }]),
    ...videos.map(({ youtubeId, name }, position) => ({
      kind: MediaKind.VIDEO,
      position,
      externalId: youtubeId,
      name,
    })),
  ];
}

type Statement = Prisma.PrismaPromise<number>;

function chunked<T>(
  rows: T[],
  statement: (batch: T[]) => Statement | Statement[],
  size = ROWS_PER_STATEMENT,
) {
  const statements: Statement[] = [];
  for (let start = 0; start < rows.length; start += size) {
    statements.push(...[statement(rows.slice(start, start + size))].flat());
  }
  return statements;
}
