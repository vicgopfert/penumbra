import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rootEnvFile } from './config/env';
import { validateIngestionEnv } from './config/ingestion-env';
import { mulberry32, sample, seedOf } from './evaluation/random';
import { ReleaseStatus } from './generated/prisma/client';
import { IgdbClient } from './modules/ingestion/igdb/igdb.client';
import { PrismaService } from './prisma/prisma.service';

// Sonda das análises da Steam pelo PopScore da IGDB (B-108), só leitura. Lê o catálogo do banco
// do .env numa transação READ ONLY, busca na IGDB os tipos 6 (positivas), 7 (negativas) e 8
// (total) e, para a amostra, o resumo de `appreviews` da Steam; tudo vai para um cache fora do
// repositório, e o relatório lê só o cache. As regras foram fixadas pelo autor antes da primeira
// execução (03/12/2026, `docs/ingestao.md`).
//
// Com --steam, os resumos da Steam vêm do artefato do workflow "Sonda das análises da Steam", que
// roda no GitHub Actions: desta máquina, a rota `appreviews` redireciona para a página inicial.
//
//   tsx src/measure-reviews.ts --cache <pasta> [--offline] [--steam <arquivo>] > relatorio.md

const POSITIVE = 6;
const NEGATIVE = 7;
const TOTAL = 8;
const REVIEW_TYPES = [POSITIVE, NEGATIVE, TOTAL] as const;
const GAMES_PER_IGDB_QUERY = 500;
const SAMPLE_SEED = 108;
const SAMPLE_PER_QUARTILE = 5;
const QUARTILES = 4;
// A menor fração vem com 8 algarismos, então a contagem reconstruída de um jogo com milhares de
// análises erra alguns milésimos; 1e-6, a tolerância de `popularity.ts`, reprovava valores na grade
// (correção do instrumento depois da primeira medição, `docs/ingestao.md`).
const GRID_TOLERANCE = 0.01;
const RULES = {
  sumMatchesTotal: 0.95,
  releasedCoverage: 0.6,
  releasedLowestQuartileCoverage: 0.4,
  maxPercentDiff: 2,
  maxTotalDiff: 0.1,
  minCorrect: 18,
};
const CATALOG_READ_TIMEOUTS = { maxWait: 30_000, timeout: 60_000 };
const STEAM_DELAY_MS = 1_500;

interface CatalogGame {
  igdbId: number;
  slug: string;
  name: string;
  popularityCount: number;
  releaseStatus: ReleaseStatus;
  steamAppId: number | null;
}

interface Primitive {
  game_id: number;
  popularity_type: number;
  value: number;
  calculated_at?: number;
}

interface SteamSummary {
  appId: number;
  fetchedAt: string;
  positive: number | null;
  negative: number | null;
  total: number | null;
  error: string | null;
}

interface Cache {
  catalogReadAt: string;
  readOnly: string;
  lastIngestion: string | null;
  catalog: CatalogGame[];
  igdbFetchedAt: string;
  primitives: Primitive[];
  steam: SteamSummary[];
}

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--cache');
  const cacheDir = at >= 0 ? args[at + 1] : undefined;
  if (!cacheDir) throw new Error('Informe a pasta do cache com --cache <pasta>.');
  const cacheFile = join(cacheDir, 'igdb-reviews.json');

  if (!args.includes('--offline')) {
    if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);
    const env = validateIngestionEnv(process.env);
    const igdb = new IgdbClient({
      credentials: { clientId: env.IGDB_CLIENT_ID, clientSecret: env.IGDB_CLIENT_SECRET },
    });
    const read = await readCatalog(env.DATABASE_URL);
    console.error(`Catálogo: ${read.catalog.length} jogos (READ ONLY = ${read.readOnly})`);
    const primitives = await fetchPrimitives(igdb, read.catalog);
    const partial: Cache = {
      ...read,
      igdbFetchedAt: new Date().toISOString(),
      primitives,
      steam: [],
    };
    const picked = pickSample(analyse(partial));
    partial.steam = await fetchSteam(picked.map((g) => g.steamAppId!));
    writeFileSync(cacheFile, JSON.stringify(partial));
    console.error(`Cache gravado em ${cacheFile}`);
  }

  const cache = JSON.parse(readFileSync(cacheFile, 'utf8')) as Cache;
  const steamFile = args.includes('--steam') ? args[args.indexOf('--steam') + 1] : undefined;
  if (steamFile) cache.steam = JSON.parse(readFileSync(steamFile, 'utf8')) as SteamSummary[];
  const { report, samples } = measure(cache);
  writeFileSync(join(cacheDir, 'amostra.json'), JSON.stringify(samples, null, 2));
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

// Uma passada por tipo: três tipos por jogo estourariam o limite de 500 linhas por consulta.
async function fetchPrimitives(igdb: IgdbClient, catalog: CatalogGame[]) {
  const ids = catalog.map((g) => g.igdbId);
  const rows: Primitive[] = [];
  for (const type of REVIEW_TYPES) {
    for (let start = 0; start < ids.length; start += GAMES_PER_IGDB_QUERY) {
      const batch = ids.slice(start, start + GAMES_PER_IGDB_QUERY);
      const page = (await igdb.query(
        'popularity_primitives',
        `fields game_id,popularity_type,value,calculated_at; where popularity_type = ${type} & game_id = (${batch.join(',')}); limit ${GAMES_PER_IGDB_QUERY};`,
      )) as Primitive[];
      if (page.length >= GAMES_PER_IGDB_QUERY) throw new Error('Lote no limite de linhas.');
      rows.push(...page);
    }
    console.error(`Tipo ${type}: ${rows.filter((r) => r.popularity_type === type).length} linhas`);
  }
  return rows;
}

async function fetchSteam(appIds: number[]) {
  const out: SteamSummary[] = [];
  for (const appId of appIds) {
    const fetchedAt = new Date().toISOString();
    try {
      const url = `https://store.steampowered.com/appreviews/${appId}?json=1&language=all&purchase_type=all&filter=all&review_type=all&num_per_page=0`;
      const response = await fetch(url, { headers: { 'User-Agent': 'measure-script' } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = (await response.json()) as {
        success?: number;
        query_summary?: {
          total_positive?: number;
          total_negative?: number;
          total_reviews?: number;
        };
      };
      const summary = body.query_summary;
      if (body.success !== 1 || !summary) throw new Error('sem query_summary');
      out.push({
        appId,
        fetchedAt,
        positive: summary.total_positive ?? null,
        negative: summary.total_negative ?? null,
        total: summary.total_reviews ?? null,
        error: null,
      });
    } catch (error) {
      out.push({
        appId,
        fetchedAt,
        positive: null,
        negative: null,
        total: null,
        error: String(error),
      });
    }
    await new Promise((resolve) => setTimeout(resolve, STEAM_DELAY_MS));
  }
  return out;
}

interface Scale {
  type: number;
  rows: number;
  positive: number;
  unit: number | null;
  offGrid: number;
  duplicates: number;
}

interface MeasuredGame extends CatalogGame {
  quartile: number;
  positive: number;
  negative: number;
  total: number;
  hasPositiveRow: boolean;
  hasNegativeRow: boolean;
  hasTotalRow: boolean;
}

function scaleOf(type: number, rows: Primitive[]): Scale {
  const mine = rows.filter((r) => r.popularity_type === type);
  const byGame = new Set<number>();
  let duplicates = 0;
  for (const r of mine) {
    if (byGame.has(r.game_id)) duplicates++;
    byGame.add(r.game_id);
  }
  const positive = mine.map((r) => r.value).filter((v) => v > 0);
  const unit = positive.length ? Math.min(...positive) : null;
  const offGrid = unit
    ? positive.filter((v) => Math.abs(v / unit - Math.round(v / unit)) > GRID_TOLERANCE).length
    : 0;
  return { type, rows: mine.length, positive: positive.length, unit, offGrid, duplicates };
}

function analyse(cache: Omit<Cache, 'steam'> & { steam?: SteamSummary[] }) {
  const scales = new Map(REVIEW_TYPES.map((t) => [t, scaleOf(t, cache.primitives)]));
  const value = new Map<string, number>();
  for (const r of cache.primitives) value.set(`${r.game_id}:${r.popularity_type}`, r.value);
  const countOf = (gameId: number, type: number) => {
    const v = value.get(`${gameId}:${type}`);
    const unit = scales.get(type as (typeof REVIEW_TYPES)[number])!.unit;
    return v === undefined || !unit || v <= 0 ? 0 : Math.round(v / unit);
  };
  const ordered = [...cache.catalog].sort(
    (a, b) => a.popularityCount - b.popularityCount || a.igdbId - b.igdbId,
  );
  const games: MeasuredGame[] = ordered.map((g, index) => ({
    ...g,
    quartile: Math.floor((index * QUARTILES) / ordered.length) + 1,
    positive: countOf(g.igdbId, POSITIVE),
    negative: countOf(g.igdbId, NEGATIVE),
    total: countOf(g.igdbId, TOTAL),
    hasPositiveRow: value.has(`${g.igdbId}:${POSITIVE}`),
    hasNegativeRow: value.has(`${g.igdbId}:${NEGATIVE}`),
    hasTotalRow: value.has(`${g.igdbId}:${TOTAL}`),
  }));
  return { scales, games };
}

function pickSample({ games }: ReturnType<typeof analyse>) {
  return [1, 2, 3, 4].flatMap((q) =>
    sample(
      mulberry32(seedOf(SAMPLE_SEED, q)),
      games.filter((g) => g.quartile === q && g.positive + g.negative > 0 && g.steamAppId),
      SAMPLE_PER_QUARTILE,
    ),
  );
}

const pct = (n: number, d: number) => (d === 0 ? '—' : `${((100 * n) / d).toFixed(1)}%`);
const fmt = (n: number) => n.toLocaleString('pt-BR');

function measure(cache: Cache) {
  const analysed = analyse(cache);
  const { scales, games } = analysed;
  const lines: string[] = [];
  const has = (g: MeasuredGame) => g.positive + g.negative > 0;

  lines.push(
    '# Análises da Steam pelo PopScore (B-108)',
    '',
    `Catálogo lido em ${cache.catalogReadAt} (READ ONLY = ${cache.readOnly}), última ingestão ${cache.lastIngestion}; IGDB em ${cache.igdbFetchedAt}.`,
    `${fmt(games.length)} jogos no catálogo.`,
    '',
    '## R1, escala',
    '',
    '| Tipo | Linhas | Valores > 0 | Duplicadas | Menor fração | 1/menor | Fora da grade |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  );
  for (const s of scales.values()) {
    lines.push(
      `| ${s.type} | ${fmt(s.rows)} | ${fmt(s.positive)} | ${s.duplicates} | ${s.unit} | ${s.unit ? fmt(Math.round(1 / s.unit)) : '—'} | ${s.offGrid} |`,
    );
  }
  const withReviews = games.filter((g) => has(g) || g.total > 0);
  const matching = withReviews.filter((g) => Math.abs(g.positive + g.negative - g.total) <= 1);
  const gridOk = ([POSITIVE, NEGATIVE] as const).every((t) => scales.get(t)!.offGrid === 0);
  const sumOk = matching.length / withReviews.length >= RULES.sumMatchesTotal;
  lines.push(
    '',
    `Soma positivas + negativas = total (±1): ${fmt(matching.length)} de ${fmt(withReviews.length)} (${pct(matching.length, withReviews.length)}).`,
    `**R1: ${gridOk && sumOk ? 'aprovada' : 'reprovada'}** (grade ${gridOk ? 'ok' : 'falhou'}; soma ${sumOk ? 'ok' : 'falhou'}).`,
  );
  const mismatched = withReviews
    .filter((g) => Math.abs(g.positive + g.negative - g.total) > 1)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);
  if (mismatched.length) {
    lines.push('', 'Maiores divergências (positivas, negativas, total):');
    for (const g of mismatched)
      lines.push(`- ${g.name} (${g.igdbId}): ${g.positive}, ${g.negative}, ${g.total}`);
  }

  lines.push(
    '',
    '## R2, cobertura',
    '',
    '| Grupo | Jogos | Com análises | Com id da Steam | Com análises, entre os com id |',
    '| --- | --- | --- | --- | --- |',
  );
  const groups: [string, MeasuredGame[]][] = [
    ['Catálogo', games],
    ['Lançados', games.filter((g) => g.releaseStatus === ReleaseStatus.RELEASED)],
    ['"Em breve"', games.filter((g) => g.releaseStatus === ReleaseStatus.UPCOMING)],
    ...[1, 2, 3, 4].map((q): [string, MeasuredGame[]] => [
      `Lançados Q${q}`,
      games.filter((g) => g.quartile === q && g.releaseStatus === ReleaseStatus.RELEASED),
    ]),
  ];
  for (const [label, list] of groups) {
    const steam = list.filter((g) => g.steamAppId);
    lines.push(
      `| ${label} | ${fmt(list.length)} | ${pct(list.filter(has).length, list.length)} | ${pct(steam.length, list.length)} | ${pct(steam.filter(has).length, steam.length)} |`,
    );
  }
  const released = groups[1]![1];
  const releasedQ1 = groups[3]![1];
  const cov = released.filter(has).length / released.length;
  const covQ1 = releasedQ1.filter(has).length / releasedQ1.length;
  lines.push(
    '',
    `**R2: ${cov >= RULES.releasedCoverage && covQ1 >= RULES.releasedLowestQuartileCoverage ? 'aprovada' : 'reprovada'}** (lançados ${pct(cov, 1)}; lançados Q1 ${pct(covQ1, 1)}).`,
  );

  const totals = games
    .filter(has)
    .map((g) => g.positive + g.negative)
    .sort((a, b) => a - b);
  const q = (p: number) => totals[Math.floor(p * (totals.length - 1))] ?? 0;
  lines.push(
    '',
    `Só registrado: análises por jogo com análises, mediana ${fmt(q(0.5))}, p10 ${fmt(q(0.1))}, p90 ${fmt(q(0.9))}; abaixo de 10 análises: ${pct(totals.filter((t) => t < 10).length, totals.length)}.`,
    `Positivas sem linha de negativas: ${fmt(games.filter((g) => g.hasPositiveRow && !g.hasNegativeRow).length)}; negativas sem positivas: ${fmt(games.filter((g) => !g.hasPositiveRow && g.hasNegativeRow).length)}.`,
  );
  const calc = cache.primitives
    .filter((r) => r.popularity_type !== TOTAL && r.calculated_at)
    .map((r) => new Date(r.calculated_at! * 1000).toISOString().slice(0, 10));
  const byDay = new Map<string, number>();
  for (const d of calc) byDay.set(d, (byDay.get(d) ?? 0) + 1);
  lines.push(
    `Data do cálculo na IGDB (tipos 6 e 7): ${[...byDay.entries()]
      .sort()
      .map(([d, n]) => `${d}: ${fmt(n)}`)
      .join('; ')}.`,
  );

  lines.push(
    '',
    '## R3, conferência com a Steam',
    '',
    '| Q | Jogo | appid | IGDB: % (total) | Steam: % (total) | Diferença | Total | Certo |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
  );
  const steamById = new Map(cache.steam.map((s) => [s.appId, s]));
  const picked = pickSample(analysed);
  const samples = picked.map((g) => {
    const s = steamById.get(g.steamAppId!);
    const igdbTotal = g.positive + g.negative;
    const igdbPct = (100 * g.positive) / igdbTotal;
    const steamTotal = s?.positive != null && s.negative != null ? s.positive + s.negative : null;
    const steamPct = steamTotal ? (100 * s!.positive!) / steamTotal : null;
    const pctDiff = steamPct === null ? null : Math.abs(igdbPct - steamPct);
    const totalDiff = steamTotal ? Math.abs(igdbTotal - steamTotal) / steamTotal : null;
    const correct =
      pctDiff !== null &&
      totalDiff !== null &&
      pctDiff <= RULES.maxPercentDiff &&
      totalDiff <= RULES.maxTotalDiff;
    return {
      quartile: g.quartile,
      name: g.name,
      slug: g.slug,
      igdbId: g.igdbId,
      steamAppId: g.steamAppId,
      steamUrl: `https://store.steampowered.com/app/${g.steamAppId}`,
      igdb: { positive: g.positive, negative: g.negative },
      steam: s ?? null,
      pctDiff,
      totalDiff,
      correct,
    };
  });
  for (const r of samples) {
    const it = r.igdb.positive + r.igdb.negative;
    const st = r.steam?.positive != null ? r.steam.positive + r.steam.negative! : null;
    lines.push(
      `| ${r.quartile} | ${r.name} | ${r.steamAppId} | ${((100 * r.igdb.positive) / it).toFixed(1)}% (${fmt(it)}) | ${st ? `${((100 * r.steam!.positive!) / st).toFixed(1)}% (${fmt(st)})` : (r.steam?.error ?? '—')} | ${r.pctDiff === null ? '—' : `${r.pctDiff.toFixed(1)} pp`} | ${r.totalDiff === null ? '—' : pct(r.totalDiff, 1)} | ${r.correct ? 'sim' : 'não'} |`,
    );
  }
  const correct = samples.filter((r) => r.correct).length;
  lines.push(
    '',
    `**R3: ${correct >= RULES.minCorrect ? 'aprovada' : 'reprovada'}** (${correct} de ${samples.length} certos).`,
  );

  return { report: lines.join('\n'), samples };
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
