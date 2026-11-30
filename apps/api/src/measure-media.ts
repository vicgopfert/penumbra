import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rootEnvFile } from './config/env';
import { validateIngestionEnv } from './config/ingestion-env';
import { mulberry32, sample, seedOf } from './evaluation/random';
import { ReleaseStatus } from './generated/prisma/client';
import { IGDB_GAME_FIELDS } from './modules/ingestion/igdb/igdb-game.schema';
import { IgdbClient, IgdbRequestError } from './modules/ingestion/igdb/igdb.client';
import { readIngestionConfig } from './modules/ingestion/ingestion-config';
import { PrismaService } from './prisma/prisma.service';

// Sonda de cobertura da mídia da ficha (B-134), só leitura. A coleta lê o catálogo num banco
// indicado por um arquivo com a chave NEON_DATABASE_URL, numa transação READ ONLY, e busca na IGDB
// as capturas, as artes e os vídeos de cada jogo; tudo vai para um cache fora do repositório, e o
// relatório lê só o cache. As regras foram fixadas pelo autor antes da primeira execução
// (28/11/2026). Com --catalog, o catálogo vem de um JSON já lido (catalogReadAt, readOnly,
// catalog), para quando a porta do banco não está acessível.
//
//   tsx src/measure-media.ts --cache <pasta> (--db-env <arquivo> | --catalog <arquivo>)
//     [--offline] > relatorio.md
//
// Grava também <pasta>/amostra.json, com os jogos sorteados para a conferência à mão.

const GAMES_PER_IGDB_QUERY = 500;
const SAMPLE_SEED = 134;
const SAMPLE_PER_QUARTILE = 5;
const QUARTILES = 4;
const LIMITS = { screenshots: 8, artworks: 1, videos: 2 };
const RULES = { gallery: 0.6, galleryLowestQuartile: 0.4, artwork: 0.3, trailer: 0.15 };
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const TRAILER_NAME = /trailer/i;
const DB_ENV_KEY = 'NEON_DATABASE_URL=';
// O Neon suspenso leva alguns segundos para acordar; o padrão do Prisma (2 s para abrir) não basta.
const CATALOG_READ_TIMEOUTS = { maxWait: 30_000, timeout: 60_000 };
const ARTWORK_TYPE_FIELD = 'artworks.artwork_type';
const MEDIA_FIELDS = [
  'screenshots.image_id',
  'screenshots.width',
  'screenshots.height',
  'artworks.image_id',
  ARTWORK_TYPE_FIELD,
  'videos.video_id',
  'videos.name',
];

interface CatalogGame {
  igdbId: number;
  slug: string;
  name: string;
  popularityCount: number;
  releaseStatus: ReleaseStatus;
}

interface IgdbImage {
  id: number;
  image_id?: string;
  width?: number;
  height?: number;
  artwork_type?: number;
}

interface IgdbVideo {
  id: number;
  video_id?: string;
  name?: string;
}

interface IgdbMediaRecord {
  id: number;
  screenshots?: IgdbImage[];
  artworks?: IgdbImage[];
  videos?: IgdbVideo[];
}

interface PayloadCost {
  pages: number;
  games: number;
  withoutMediaBytes: number;
  withMediaBytes: number;
  withoutMediaMs: number;
  withMediaMs: number;
}

interface CatalogRead {
  catalogReadAt: string;
  readOnly: string;
  catalog: CatalogGame[];
}

interface Cache extends CatalogRead {
  mediaFetchedAt: string;
  mediaFields: string[];
  artworkTypeRejected: string | null;
  media: IgdbMediaRecord[];
  payload: PayloadCost;
}

interface GameMedia {
  screenshots: string[];
  artworks: { imageId: string; type: number | null }[];
  videos: { youtubeId: string; name: string | null }[];
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name: string) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const cacheDir = option('--cache');
  if (!cacheDir) throw new Error('Informe a pasta do cache com --cache <pasta>.');
  const cacheFile = join(cacheDir, 'igdb-media.json');

  if (!args.includes('--offline')) {
    const catalogFile = option('--catalog');
    const dbEnv = option('--db-env');
    if (!catalogFile && !dbEnv) {
      throw new Error(
        'Informe --catalog <arquivo> ou o arquivo da conexão com --db-env <arquivo>.',
      );
    }
    const catalog = catalogFile
      ? (JSON.parse(readFileSync(catalogFile, 'utf8')) as CatalogRead)
      : await readCatalog(databaseUrlFrom(dbEnv!));
    writeFileSync(cacheFile, JSON.stringify(await collect(catalog)));
    console.error(`Cache gravado em ${cacheFile}`);
  }
  const cache = JSON.parse(readFileSync(cacheFile, 'utf8')) as Cache;
  const { report, samples } = measure(cache);
  writeFileSync(join(cacheDir, 'amostra.json'), JSON.stringify(samples, null, 2));
  process.stdout.write(`${report}\n`);
}

// Só a linha da chave; o valor nunca é impresso.
function databaseUrlFrom(file: string) {
  const line = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.startsWith(DB_ENV_KEY));
  if (!line) throw new Error(`O arquivo da conexão não tem a chave ${DB_ENV_KEY.slice(0, -1)}.`);
  return line.slice(DB_ENV_KEY.length).trim();
}

async function collect({ catalog, readOnly, catalogReadAt }: CatalogRead): Promise<Cache> {
  console.error(`Catálogo: ${catalog.length} jogos (transaction_read_only = ${readOnly})`);

  if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);
  const env = validateIngestionEnv(process.env);
  const igdb = new IgdbClient({
    credentials: { clientId: env.IGDB_CLIENT_ID, clientSecret: env.IGDB_CLIENT_SECRET },
  });

  const artworkTypeRejected = await rejectedField(igdb, catalog[0]!.igdbId, ARTWORK_TYPE_FIELD);
  const mediaFields = MEDIA_FIELDS.filter(
    (field) => field !== ARTWORK_TYPE_FIELD || artworkTypeRejected === null,
  );
  const media: IgdbMediaRecord[] = [];
  for (let start = 0; start < catalog.length; start += GAMES_PER_IGDB_QUERY) {
    const ids = catalog.slice(start, start + GAMES_PER_IGDB_QUERY).map((g) => g.igdbId);
    media.push(
      ...((await igdb.query(
        'games',
        `fields ${mediaFields.join(',')}; where id = (${ids.join(',')}); limit ${GAMES_PER_IGDB_QUERY};`,
      )) as IgdbMediaRecord[]),
    );
    console.error(`IGDB: ${Math.min(start + GAMES_PER_IGDB_QUERY, catalog.length)} jogos`);
  }
  const mediaFetchedAt = new Date().toISOString();
  const payload = await payloadCost(igdb, mediaFields);
  return {
    catalogReadAt,
    readOnly,
    catalog,
    mediaFetchedAt,
    mediaFields,
    artworkTypeRejected,
    media,
    payload,
  };
}

async function readCatalog(databaseUrl: string): Promise<CatalogRead> {
  const prisma = new PrismaService(databaseUrl);
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
      const rows = await tx.$queryRawUnsafe<{ transaction_read_only: string }[]>(
        'SHOW transaction_read_only',
      );
      const readOnly = rows[0]?.transaction_read_only;
      if (readOnly !== 'on') throw new Error('A transação de leitura não ficou READ ONLY.');
      const catalog = await tx.game.findMany({
        where: { inCatalog: true },
        select: {
          igdbId: true,
          slug: true,
          name: true,
          popularityCount: true,
          releaseStatus: true,
        },
        orderBy: { igdbId: 'asc' },
      });
      return { catalog, readOnly, catalogReadAt: new Date().toISOString() };
    }, CATALOG_READ_TIMEOUTS);
  } finally {
    await prisma.$disconnect();
  }
}

async function rejectedField(igdb: IgdbClient, igdbId: number, field: string) {
  try {
    await igdb.query('games', `fields ${field}; where id = ${igdbId}; limit 1;`);
    return null;
  } catch (error) {
    if (error instanceof IgdbRequestError) return error.reason;
    throw error;
  }
}

// Duas páginas do conjunto candidato, como a ingestão as pede, sem e com os campos de mídia.
async function payloadCost(igdb: IgdbClient, mediaFields: string[]): Promise<PayloadCost> {
  const { candidateFilter } = readIngestionConfig();
  const cost: PayloadCost = {
    pages: 2,
    games: 0,
    withoutMediaBytes: 0,
    withMediaBytes: 0,
    withoutMediaMs: 0,
    withMediaMs: 0,
  };
  let lastId = 0;
  for (let page = 0; page < cost.pages; page++) {
    const where = `where (${candidateFilter}) & id > ${lastId}; sort id asc; limit ${GAMES_PER_IGDB_QUERY};`;
    const timed = async (fields: string) => {
      const start = Date.now();
      const rows = (await igdb.query('games', `fields ${fields}; ${where}`)) as { id: number }[];
      return { rows, ms: Date.now() - start, bytes: Buffer.byteLength(JSON.stringify(rows)) };
    };
    const without = await timed(IGDB_GAME_FIELDS);
    const withMedia = await timed([IGDB_GAME_FIELDS, ...mediaFields].join(','));
    cost.games += without.rows.length;
    cost.withoutMediaBytes += without.bytes;
    cost.withMediaBytes += withMedia.bytes;
    cost.withoutMediaMs += without.ms;
    cost.withMediaMs += withMedia.ms;
    lastId = without.rows[without.rows.length - 1]!.id;
  }
  return cost;
}

// Os limites e a ordem da decisão 8: pelo id na IGDB; nos vídeos, os trailers primeiro.
function mediaOf(record: IgdbMediaRecord | undefined): GameMedia {
  const byId = <T extends { id: number }>(items: T[] | undefined) =>
    [...(items ?? [])].sort((a, b) => a.id - b.id);
  const videos = byId(record?.videos).filter((v) => YOUTUBE_ID.test(v.video_id ?? ''));
  return {
    screenshots: byId(record?.screenshots).flatMap((s) => (s.image_id ? [s.image_id] : [])),
    artworks: byId(record?.artworks).flatMap((a) =>
      a.image_id ? [{ imageId: a.image_id, type: a.artwork_type ?? null }] : [],
    ),
    videos: [
      ...videos.filter((v) => TRAILER_NAME.test(v.name ?? '')),
      ...videos.filter((v) => !TRAILER_NAME.test(v.name ?? '')),
    ].map((v) => ({ youtubeId: v.video_id!, name: v.name?.trim() || null })),
  };
}

interface MeasuredGame extends CatalogGame {
  quartile: number;
  media: GameMedia;
}

function measure(cache: Cache) {
  const records = new Map(cache.media.map((record) => [record.id, record]));
  const ordered = [...cache.catalog].sort(
    (a, b) => a.popularityCount - b.popularityCount || a.igdbId - b.igdbId,
  );
  const games: MeasuredGame[] = ordered.map((game, index) => ({
    ...game,
    quartile: Math.floor((index * QUARTILES) / ordered.length) + 1,
    media: mediaOf(records.get(game.igdbId)),
  }));
  const quartile = (q: number) => games.filter((g) => g.quartile === q);
  const released = games.filter((g) => g.releaseStatus === ReleaseStatus.RELEASED);
  const upcoming = games.filter((g) => g.releaseStatus === ReleaseStatus.UPCOMING);
  const groups: [string, MeasuredGame[]][] = [
    ['Catálogo', games],
    ...[1, 2, 3, 4].map((q): [string, MeasuredGame[]] => [`Q${q}`, quartile(q)]),
    ['Lançados', released],
    ['"Em breve"', upcoming],
  ];

  const lines: string[] = [];
  const out = (line = '') => lines.push(line);
  out(`# Mídia na ficha (B-134): sonda de ${new Date().toISOString()}`);
  out();
  out(
    `Catálogo lido em ${cache.catalogReadAt} (transaction_read_only = ${cache.readOnly}): ${games.length} jogos (${released.length} lançados, ${upcoming.length} "Em breve"). IGDB consultada até ${cache.mediaFetchedAt}; ${records.size} jogos devolvidos; ${games.filter((g) => !records.has(g.igdbId)).length} do catálogo não voltaram e contam como sem mídia.`,
  );
  out();
  out(`Campos pedidos: \`${cache.mediaFields.join(',')}\`.`);
  out(
    cache.artworkTypeRejected === null
      ? 'O campo `artworks.artwork_type` foi aceito pela IGDB.'
      : `O campo \`artworks.artwork_type\` foi recusado pela IGDB e saiu da consulta: ${cache.artworkTypeRejected}.`,
  );
  out();

  out('## Quartis de popularidade');
  out();
  out('| Quartil | Jogos | `popularityCount` mínimo | máximo |');
  out('|---|---|---|---|');
  for (let q = 1; q <= QUARTILES; q++) {
    const counts = quartile(q).map((g) => g.popularityCount);
    out(`| Q${q} | ${counts.length} | ${counts[0]} | ${counts[counts.length - 1]} |`);
  }
  out();
  for (let q = 1; q < QUARTILES; q++) {
    const boundary = quartile(q + 1)[0]!.popularityCount;
    const below = quartile(q).filter((g) => g.popularityCount === boundary).length;
    const above = quartile(q + 1).filter((g) => g.popularityCount === boundary).length;
    out(
      `- Fronteira Q${q}/Q${q + 1}: ${below > 0 ? `${below} jogos em Q${q} e ${above} em Q${q + 1} com \`popularityCount\` = ${boundary} (empate decidido pelo \`igdbId\`)` : 'sem empate'}.`,
    );
  }
  out();

  out('## Cobertura');
  out();
  out('| Grupo | Jogos | 1+ captura | 3+ capturas | 1+ arte | 1+ vídeo |');
  out('|---|---|---|---|---|---|');
  for (const [label, group] of groups) {
    const share = (test: (g: MeasuredGame) => boolean) => {
      const n = group.filter(test).length;
      return `${n} (${percent(n, group.length)})`;
    };
    out(
      `| ${label} | ${group.length} | ${share((g) => g.media.screenshots.length >= 1)} | ${share((g) => g.media.screenshots.length >= 3)} | ${share((g) => g.media.artworks.length >= 1)} | ${share((g) => g.media.videos.length >= 1)} |`,
    );
  }
  out();

  const ratio = (group: MeasuredGame[], test: (g: MeasuredGame) => boolean) =>
    group.length === 0 ? 0 : group.filter(test).length / group.length;
  const gallery = ratio(games, (g) => g.media.screenshots.length >= 1);
  const galleryQ1 = ratio(quartile(1), (g) => g.media.screenshots.length >= 1);
  const artwork = ratio(games, (g) => g.media.artworks.length >= 1);
  const trailer = ratio(games, (g) => g.media.videos.length >= 1);
  const verdict = (met: boolean) => (met ? '**cumprida**' : '**não cumprida**');
  out('## Regras fixadas antes da medição');
  out();
  out(
    `- Galeria como bloco: 1+ captura em pelo menos ${RULES.gallery * 100}% do catálogo (${pct(gallery)}) e em pelo menos ${RULES.galleryLowestQuartile * 100}% do Q1 (${pct(galleryQ1)}): ${verdict(gallery >= RULES.gallery && galleryQ1 >= RULES.galleryLowestQuartile)}.`,
  );
  out(
    `- Arte como fundo de destaque: 1+ arte em pelo menos ${RULES.artwork * 100}% do catálogo (${pct(artwork)}): ${verdict(artwork >= RULES.artwork)}.`,
  );
  out(
    `- Trailer: 1+ vídeo em pelo menos ${RULES.trailer * 100}% do catálogo (${pct(trailer)}): ${verdict(trailer >= RULES.trailer)}.`,
  );
  out();

  out('## Contagens por jogo (só registradas)');
  out();
  out('| Tipo | Mediana | p90 | Máximo | Linhas com o limite |');
  out('|---|---|---|---|---|');
  for (const [label, countOf, limit] of [
    ['Capturas', (g: MeasuredGame) => g.media.screenshots.length, LIMITS.screenshots],
    ['Artes', (g: MeasuredGame) => g.media.artworks.length, LIMITS.artworks],
    ['Vídeos', (g: MeasuredGame) => g.media.videos.length, LIMITS.videos],
  ] as const) {
    const counts = games.map(countOf).sort((a, b) => a - b);
    const rows = counts.reduce((sum, n) => sum + Math.min(n, limit), 0);
    out(
      `| ${label} | ${quantile(counts, 0.5)} | ${quantile(counts, 0.9)} | ${counts[counts.length - 1]} | ${rows} (limite ${limit}) |`,
    );
  }
  out();
  const invalidVideos = cache.media
    .flatMap((r) => r.videos ?? [])
    .filter((v) => !YOUTUBE_ID.test(v.video_id ?? '')).length;
  out(`- Vídeos com id fora do formato do YouTube, descartados: ${invalidVideos}.`);
  const withTrailer = games.filter((g) =>
    g.media.videos.some((v) => TRAILER_NAME.test(v.name ?? '')),
  ).length;
  out(
    `- Jogos com pelo menos 1 vídeo de nome com "trailer": ${withTrailer} (${percent(withTrailer, games.length)}).`,
  );
  const sizes = new Map<string, number>();
  for (const record of cache.media) {
    for (const s of record.screenshots ?? []) {
      const key = `${s.width ?? '?'}×${s.height ?? '?'}`;
      sizes.set(key, (sizes.get(key) ?? 0) + 1);
    }
  }
  out(`- Tamanhos originais das capturas mais comuns: ${top(sizes, 8)}.`);
  const artworkTypes = new Map<string, number>();
  for (const g of games)
    for (const a of g.media.artworks) {
      const key = a.type === null ? 'sem tipo' : String(a.type);
      artworkTypes.set(key, (artworkTypes.get(key) ?? 0) + 1);
    }
  out(`- Artes por \`artwork_type\`: ${top(artworkTypes, 20)}.`);
  const videoNames = new Map<string, number>();
  for (const g of games)
    for (const v of g.media.videos) {
      const key = v.name ?? '(sem nome)';
      videoNames.set(key, (videoNames.get(key) ?? 0) + 1);
    }
  out(`- Nomes de vídeo mais comuns: ${top(videoNames, 15)}.`);
  out();

  const { payload } = cache;
  out('## Custo de pôr os campos de mídia na consulta de candidatos (só registrado)');
  out();
  out(
    `${payload.pages} páginas, ${payload.games} candidatos: JSON de ${kb(payload.withoutMediaBytes)} sem os campos e ${kb(payload.withMediaBytes)} com eles (${percent(payload.withMediaBytes - payload.withoutMediaBytes, payload.withoutMediaBytes)} a mais); ${payload.withoutMediaMs} ms e ${payload.withMediaMs} ms. A consulta separada (decisão 6) pediu ${Math.ceil(games.length / GAMES_PER_IGDB_QUERY)} páginas, só dos jogos do catálogo.`,
  );
  out();

  out(
    `## Amostra da conferência à mão (semente ${SAMPLE_SEED}, ${SAMPLE_PER_QUARTILE} por quartil)`,
  );
  out();
  const hasMedia = (g: MeasuredGame) =>
    g.media.screenshots.length + g.media.artworks.length + g.media.videos.length > 0;
  const samples = [1, 2, 3, 4].flatMap((q) => {
    const eligible = quartile(q).filter(hasMedia);
    out(`- Q${q}: ${SAMPLE_PER_QUARTILE} de ${eligible.length} jogos com mídia.`);
    return sample(mulberry32(seedOf(SAMPLE_SEED, q)), eligible, SAMPLE_PER_QUARTILE).map((g) => ({
      quartile: q,
      igdbId: g.igdbId,
      slug: g.slug,
      name: g.name,
      popularityCount: g.popularityCount,
      releaseStatus: g.releaseStatus,
      screenshots: g.media.screenshots.slice(0, LIMITS.screenshots),
      artworks: g.media.artworks.slice(0, LIMITS.artworks),
      videos: g.media.videos.slice(0, LIMITS.videos),
    }));
  });
  return { report: lines.join('\n'), samples };
}

function quantile(sorted: number[], q: number) {
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
}

function top(counts: Map<string, number>, n: number) {
  return (
    [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([key, count]) => `${key} (${count})`)
      .join(', ') || 'nenhum'
  );
}

function percent(part: number, whole: number) {
  return whole === 0 ? '—' : `${((100 * part) / whole).toFixed(1)}%`;
}

const pct = (ratio: number) => `${(100 * ratio).toFixed(1)}%`;
const kb = (bytes: number) => `${(bytes / 1024).toFixed(0)} KB`;

void main();
