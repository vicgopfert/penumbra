import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { rootEnvFile } from './config/env';
import { validateIngestionEnv } from './config/ingestion-env';
import { mulberry32, sample, seedOf } from './evaluation/random';
import { ReleaseStatus } from './generated/prisma/client';
import { RateLimiter } from './modules/ingestion/igdb/rate-limiter';
import { PrismaService } from './prisma/prisma.service';

// Sonda das análises da Steam pela rota da loja que a ingestão já usa para as etiquetas
// (`IStoreBrowseService/GetItems`, B-78), com `include_reviews` (B-108), só leitura. Lê o catálogo
// do banco do .env numa transação READ ONLY e pede o resumo das análises de cada id da Steam, nos
// lotes e no ritmo da ingestão; tudo vai para um cache fora do repositório, e o relatório lê só o
// cache. As regras foram fixadas pelo autor antes da primeira execução (03/12/2026,
// `docs/ingestao.md`).
//
//   tsx src/measure-store-reviews.ts --cache <pasta> [--offline] > relatorio.md
//
// Grava também <pasta>/conferencia.md, com os 20 jogos da R3' para a conferência à mão.

const API_URL = 'https://api.steampowered.com/IStoreBrowseService/GetItems/v1/';
const ITEMS_PER_REQUEST = 50;
const MAX_ATTEMPTS = 4;
const RETRY_BASE_DELAY_MS = 2_000;
const SAMPLE_SEED = 1108;
const SAMPLE_PER_QUARTILE = 5;
const QUARTILES = 4;
const RULES = { releasedCoverage: 0.6, releasedLowestQuartileCoverage: 0.4 };
const CATALOG_READ_TIMEOUTS = { maxWait: 30_000, timeout: 60_000 };
// Os 20 jogos da comparação anterior com a IGDB, que a R3' não repete.
const PREVIOUS_SAMPLE = new Set([
  589870, 705250, 4599480, 424280, 710760, 265630, 5182720, 704640, 698540, 317360, 695970, 700820,
  690370, 1782210, 715680, 774181, 2138710, 3244220, 245170, 335670,
]);

interface CatalogGame {
  igdbId: number;
  slug: string;
  name: string;
  popularityCount: number;
  releaseStatus: ReleaseStatus;
  steamAppId: number | null;
}

interface ReviewSummary {
  review_count?: number;
  percent_positive?: number;
  review_score?: number;
  review_score_label?: string;
}

interface StoreItem {
  appid?: number;
  success?: number;
  reviews?: { summary_filtered?: ReviewSummary };
}

interface Cache {
  catalogReadAt: string;
  readOnly: string;
  lastIngestion: string | null;
  catalog: CatalogGame[];
  storeFetchedFrom: string;
  storeFetchedTo: string;
  requests: number;
  retries: number;
  items: StoreItem[];
}

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--cache');
  const cacheDir = at >= 0 ? args[at + 1] : undefined;
  if (!cacheDir) throw new Error('Informe a pasta do cache com --cache <pasta>.');
  const cacheFile = join(cacheDir, 'store-reviews.json');

  if (!args.includes('--offline')) {
    if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);
    const env = validateIngestionEnv(process.env);
    const read = await readCatalog(env.DATABASE_URL);
    console.error(`Catálogo: ${read.catalog.length} jogos (READ ONLY = ${read.readOnly})`);
    const appIds = [...new Set(read.catalog.flatMap((g) => (g.steamAppId ? [g.steamAppId] : [])))];
    const storeFetchedFrom = new Date().toISOString();
    const fetched = await fetchItems(appIds);
    const cache: Cache = {
      ...read,
      storeFetchedFrom,
      storeFetchedTo: new Date().toISOString(),
      ...fetched,
    };
    writeFileSync(cacheFile, JSON.stringify(cache));
    console.error(`Cache gravado em ${cacheFile}`);
  }

  const cache = JSON.parse(readFileSync(cacheFile, 'utf8')) as Cache;
  const { report, checklist } = measure(cache);
  writeFileSync(join(cacheDir, 'conferencia.md'), checklist);
  process.stdout.write(`${report}\n`);
}

async function readCatalog(databaseUrl: string) {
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
          steamAppId: true,
        },
        orderBy: { igdbId: 'asc' },
      });
      const last = await tx.ingestionRun.findFirst({
        where: { finishedAt: { not: null } },
        orderBy: { finishedAt: 'desc' },
        select: { finishedAt: true },
      });
      return {
        catalog,
        readOnly,
        catalogReadAt: new Date().toISOString(),
        lastIngestion: last?.finishedAt?.toISOString() ?? null,
      };
    }, CATALOG_READ_TIMEOUTS);
  } finally {
    await prisma.$disconnect();
  }
}

// No ritmo da ingestão: uma requisição por segundo, com novas tentativas em 429 e 5xx.
async function fetchItems(appIds: number[]) {
  const limiter = new RateLimiter({ requestsPerWindow: 1, windowMs: 1000, maxConcurrent: 1 });
  const items: StoreItem[] = [];
  let requests = 0;
  let retries = 0;
  for (let start = 0; start < appIds.length; start += ITEMS_PER_REQUEST) {
    const input = {
      ids: appIds.slice(start, start + ITEMS_PER_REQUEST).map((appid) => ({ appid })),
      context: { language: 'brazilian', country_code: 'BR' },
      data_request: { include_reviews: true },
    };
    const url = `${API_URL}?${new URLSearchParams({ input_json: JSON.stringify(input) }).toString()}`;
    for (let attempt = 1; ; attempt++) {
      requests++;
      const response = await limiter.schedule(() => fetch(url));
      if (response.ok) {
        const body = (await response.json()) as { response?: { store_items?: StoreItem[] } };
        items.push(...(body.response?.store_items ?? []));
        break;
      }
      if ((response.status !== 429 && response.status < 500) || attempt === MAX_ATTEMPTS) {
        throw new Error(`GetItems: HTTP ${response.status} no lote que começa em ${start}`);
      }
      retries++;
      await response.body?.cancel();
      await sleep(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
    }
    if ((start / ITEMS_PER_REQUEST) % 50 === 0) console.error(`${start} de ${appIds.length} ids`);
  }
  return { items, requests, retries };
}

interface MeasuredGame extends CatalogGame {
  quartile: number;
  summary: ReviewSummary | null;
}

const pct = (n: number, d: number) => (d === 0 ? '—' : `${((100 * n) / d).toFixed(1)}%`);
const fmt = (n: number) => n.toLocaleString('pt-BR');

function measure(cache: Cache) {
  const byAppId = new Map<number, ReviewSummary>();
  for (const item of cache.items) {
    const summary = item.reviews?.summary_filtered;
    if (item.success === 1 && item.appid !== undefined && summary) byAppId.set(item.appid, summary);
  }
  const ordered = [...cache.catalog].sort(
    (a, b) => a.popularityCount - b.popularityCount || a.igdbId - b.igdbId,
  );
  const games: MeasuredGame[] = ordered.map((g, index) => ({
    ...g,
    quartile: Math.floor((index * QUARTILES) / ordered.length) + 1,
    summary: g.steamAppId ? (byAppId.get(g.steamAppId) ?? null) : null,
  }));
  const has = (g: MeasuredGame) => (g.summary?.review_count ?? 0) > 0;
  const released = (g: MeasuredGame) => g.releaseStatus === ReleaseStatus.RELEASED;

  const lines = [
    '# Análises da Steam pela rota da loja (B-108)',
    '',
    `Catálogo lido em ${cache.catalogReadAt} (READ ONLY = ${cache.readOnly}), última ingestão ${cache.lastIngestion}.`,
    `Loja de ${cache.storeFetchedFrom} a ${cache.storeFetchedTo}: ${fmt(cache.requests)} requisições, ${cache.retries} novas tentativas, ${fmt(cache.items.length)} itens devolvidos.`,
    '',
    "## R2', cobertura",
    '',
    '| Grupo | Jogos | Com análises | Com id da Steam | Com análises, entre os com id |',
    '| --- | --- | --- | --- | --- |',
  ];
  const groups: [string, MeasuredGame[]][] = [
    ['Catálogo', games],
    ['Lançados', games.filter(released)],
    ['"Em breve"', games.filter((g) => !released(g))],
    ...[1, 2, 3, 4].map((q): [string, MeasuredGame[]] => [
      `Lançados Q${q}`,
      games.filter((g) => g.quartile === q && released(g)),
    ]),
    ...[1, 2, 3, 4].map((q): [string, MeasuredGame[]] => [
      `"Em breve" Q${q}`,
      games.filter((g) => g.quartile === q && !released(g)),
    ]),
  ];
  for (const [label, list] of groups) {
    const steam = list.filter((g) => g.steamAppId);
    lines.push(
      `| ${label} | ${fmt(list.length)} | ${pct(list.filter(has).length, list.length)} | ${pct(steam.length, list.length)} | ${pct(steam.filter(has).length, steam.length)} |`,
    );
  }
  const releasedGames = groups[1]![1];
  const releasedQ1 = groups[3]![1];
  const cov = releasedGames.filter(has).length / releasedGames.length;
  const covQ1 = releasedQ1.filter(has).length / releasedQ1.length;
  const r2 = cov >= RULES.releasedCoverage && covQ1 >= RULES.releasedLowestQuartileCoverage;
  lines.push(
    '',
    `**R2': ${r2 ? 'aprovada' : 'reprovada'}** (lançados ${pct(cov, 1)}; lançados Q1 ${pct(covQ1, 1)}).`,
  );

  const totals = games
    .filter(has)
    .map((g) => g.summary!.review_count!)
    .sort((a, b) => a - b);
  const q = (p: number) => totals[Math.floor(p * (totals.length - 1))] ?? 0;
  const withId = games.filter((g) => g.steamAppId);
  lines.push(
    '',
    `Só registrado: ${fmt(withId.filter((g) => !byAppId.has(g.steamAppId!)).length)} ids sem resumo devolvido; ${fmt(withId.filter((g) => byAppId.has(g.steamAppId!) && !has(g)).length)} com resumo e zero análises.`,
    `Análises por jogo com análises: mediana ${fmt(q(0.5))}, p10 ${fmt(q(0.1))}, p90 ${fmt(q(0.9))}; abaixo de 10 análises: ${pct(totals.filter((t) => t < 10).length, totals.length)}.`,
  );

  const picked = [1, 2, 3, 4].flatMap((quartile) =>
    sample(
      mulberry32(seedOf(SAMPLE_SEED, quartile)),
      games.filter(
        (g) =>
          g.quartile === quartile && released(g) && has(g) && !PREVIOUS_SAMPLE.has(g.steamAppId!),
      ),
      SAMPLE_PER_QUARTILE,
    ),
  );
  const checklist = [
    "# R3', conferência à mão (semente 1108)",
    '',
    `Números da rota da loja lidos de ${cache.storeFetchedFrom} a ${cache.storeFetchedTo}. Certo: a porcentagem igual à da página e o total dentro de ±2%.`,
    '',
    '| # | Q | Jogo | Página da loja | Positivas (API) | Análises (API) | Total ±2% | Na página | Certo |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...picked.map((g, i) => {
      const total = g.summary!.review_count!;
      return `| ${i + 1} | ${g.quartile} | ${g.name} | https://store.steampowered.com/app/${g.steamAppId} | ${g.summary!.percent_positive}% | ${fmt(total)} | ${fmt(Math.ceil(total * 0.98))} a ${fmt(Math.floor(total * 1.02))} | | |`;
    }),
    '',
  ].join('\n');
  lines.push('', "## R3', conferência", '', 'Lista em conferencia.md, para o autor.');

  return { report: lines.join('\n'), checklist };
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
