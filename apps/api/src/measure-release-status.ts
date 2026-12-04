import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { rootEnvFile } from './config/env';
import { validateIngestionEnv } from './config/ingestion-env';
import { mulberry32, sample, seedOf } from './evaluation/random';
import { ReleaseStatus } from './generated/prisma/client';
import { IgdbClient } from './modules/ingestion/igdb/igdb.client';
import { RateLimiter } from './modules/ingestion/igdb/rate-limiter';
import { PrismaService } from './prisma/prisma.service';

// Medição da situação "jogável agora" e da precisão da data (B-110), só leitura. Lê o catálogo do
// banco do .env numa transação READ ONLY, busca na IGDB o `game_status` e as datas de lançamento
// com o `date_format` e, na `GetItems` da Steam, o bloco `release` dos ids gravados; tudo vai para
// um cache fora do repositório, e o relatório lê só o cache. As regras foram fixadas pelo autor
// antes da primeira execução (03/12/2026, `docs/ingestao.md`).
//
//   tsx src/measure-release-status.ts --cache <pasta> [--offline] > relatorio.md
//
// Grava também, na pasta do cache, conferencia.md (a lista cega da R2, para o autor) e
// respostas.md (o que as fontes e a regra disseram, para abrir depois da leitura).

const STEAM_API_URL = 'https://api.steampowered.com/IStoreBrowseService/GetItems/v1/';
const STEAM_ITEMS_PER_REQUEST = 50;
const STEAM_MAX_ATTEMPTS = 4;
const STEAM_RETRY_BASE_DELAY_MS = 2_000;
const GAMES_PER_IGDB_QUERY = 500;
const SAMPLE_SEED = 110;
const SAMPLE_PER_GROUP = 5;
const EXCEPTION_SAMPLE = 10;
const RULES = { minCorrect: 18, minPrecisionMatch: 0.95 };
const MANDATORY = ["Friday Night Funkin'", 'Voices of the Void'];
const CATALOG_READ_TIMEOUTS = { maxWait: 30_000, timeout: 60_000 };
// Códigos de `websites` da IGDB, os mesmos de `igdb.mapper.ts`: o link da conferência sem a Steam.
const WEBSITE_LINKS_BY_PREFERENCE = [15, 16, 17, 1]; // itch.io, Epic, GOG, site oficial

interface CatalogGame {
  igdbId: number;
  slug: string;
  name: string;
  releaseStatus: ReleaseStatus;
  firstReleaseDate: string | null;
  steamAppId: number | null;
}

interface IgdbReleaseDate {
  date?: number;
  date_format?: number;
  category?: number;
  status?: number;
}

interface IgdbGameRow {
  id: number;
  game_status?: number;
  first_release_date?: number;
  release_dates?: IgdbReleaseDate[];
  websites?: { type?: number; url?: string }[];
}

interface Lookups {
  gameStatuses: { id: number; status?: string }[];
  dateFormats: { id: number; format?: string }[];
  releaseDateStatuses: { id: number; name?: string; description?: string }[];
}

interface SteamRelease {
  steam_release_date?: number;
  original_release_date?: number;
  is_coming_soon?: boolean;
  is_early_access?: boolean;
  coming_soon_display?: string;
  custom_release_date_message?: string;
  is_abridged_release_date?: boolean;
}

interface SteamItem {
  appid?: number;
  success?: number;
  is_early_access?: boolean;
  release?: SteamRelease;
}

interface Cache {
  catalogReadAt: string;
  readOnly: string;
  lastIngestion: string | null;
  catalog: CatalogGame[];
  igdbFetchedAt: string;
  lookups: Lookups;
  games: IgdbGameRow[];
  storeFetchedFrom: string;
  storeFetchedTo: string;
  requests: number;
  retries: number;
  items: SteamItem[];
}

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--cache');
  const cacheDir = at >= 0 ? args[at + 1] : undefined;
  if (!cacheDir) throw new Error('Informe a pasta do cache com --cache <pasta>.');
  const cacheFile = join(cacheDir, 'release-status.json');

  if (!args.includes('--offline')) {
    if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);
    const env = validateIngestionEnv(process.env);
    const igdb = new IgdbClient({
      credentials: { clientId: env.IGDB_CLIENT_ID, clientSecret: env.IGDB_CLIENT_SECRET },
    });
    const read = await readCatalog(env.DATABASE_URL);
    console.error(`Catálogo: ${read.catalog.length} jogos (READ ONLY = ${read.readOnly})`);
    const igdbFetchedAt = new Date().toISOString();
    const lookups = await fetchLookups(igdb);
    const games = await fetchGames(igdb, read.catalog);
    console.error(`IGDB: ${games.length} jogos devolvidos`);
    const appIds = [...new Set(read.catalog.flatMap((g) => (g.steamAppId ? [g.steamAppId] : [])))];
    const storeFetchedFrom = new Date().toISOString();
    const fetched = await fetchSteamItems(appIds);
    const cache: Cache = {
      ...read,
      igdbFetchedAt,
      lookups,
      games,
      storeFetchedFrom,
      storeFetchedTo: new Date().toISOString(),
      ...fetched,
    };
    writeFileSync(cacheFile, JSON.stringify(cache));
    console.error(`Cache gravado em ${cacheFile}`);
  }

  const cache = JSON.parse(readFileSync(cacheFile, 'utf8')) as Cache;
  const { report, checklist, answers } = measure(cache);
  writeFileSync(join(cacheDir, 'conferencia.md'), checklist);
  writeFileSync(join(cacheDir, 'respostas.md'), answers);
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
          releaseStatus: true,
          firstReleaseDate: true,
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
        catalog: catalog.map((g) => ({
          ...g,
          firstReleaseDate: g.firstReleaseDate?.toISOString().slice(0, 10) ?? null,
        })),
        readOnly,
        catalogReadAt: new Date().toISOString(),
        lastIngestion: last?.finishedAt?.toISOString() ?? null,
      };
    }, CATALOG_READ_TIMEOUTS);
  } finally {
    await prisma.$disconnect();
  }
}

// M0: os códigos vêm da própria IGDB, e não escritos à mão.
async function fetchLookups(igdb: IgdbClient): Promise<Lookups> {
  const all = async <T>(endpoint: string, fields: string) =>
    (await igdb.query(endpoint, `fields ${fields}; limit ${GAMES_PER_IGDB_QUERY};`)) as T[];
  return {
    gameStatuses: await all('game_statuses', 'id,status'),
    dateFormats: await all('date_formats', 'id,format'),
    releaseDateStatuses: await all('release_date_statuses', 'id,name,description'),
  };
}

async function fetchGames(igdb: IgdbClient, catalog: CatalogGame[]) {
  const fields = [
    'game_status',
    'first_release_date',
    'release_dates.date',
    'release_dates.date_format',
    'release_dates.category',
    'release_dates.status',
    'websites.type',
    'websites.url',
  ].join(',');
  const ids = catalog.map((g) => g.igdbId);
  const rows: IgdbGameRow[] = [];
  for (let start = 0; start < ids.length; start += GAMES_PER_IGDB_QUERY) {
    const batch = ids.slice(start, start + GAMES_PER_IGDB_QUERY);
    const page = (await igdb.query(
      'games',
      `fields ${fields}; where id = (${batch.join(',')}); limit ${GAMES_PER_IGDB_QUERY};`,
    )) as IgdbGameRow[];
    rows.push(...page);
  }
  return rows;
}

// No ritmo da ingestão: uma requisição por segundo, com novas tentativas em 429 e 5xx.
async function fetchSteamItems(appIds: number[]) {
  const limiter = new RateLimiter({ requestsPerWindow: 1, windowMs: 1000, maxConcurrent: 1 });
  const items: SteamItem[] = [];
  let requests = 0;
  let retries = 0;
  for (let start = 0; start < appIds.length; start += STEAM_ITEMS_PER_REQUEST) {
    const input = {
      ids: appIds.slice(start, start + STEAM_ITEMS_PER_REQUEST).map((appid) => ({ appid })),
      context: { language: 'brazilian', country_code: 'BR' },
      data_request: { include_release: true },
    };
    const url = `${STEAM_API_URL}?${new URLSearchParams({ input_json: JSON.stringify(input) }).toString()}`;
    for (let attempt = 1; ; attempt++) {
      requests++;
      const response = await limiter.schedule(() => fetch(url));
      if (response.ok) {
        const body = (await response.json()) as { response?: { store_items?: SteamItem[] } };
        // O item inteiro: a sonda (M0) mostra onde a loja põe o acesso antecipado.
        items.push(...(body.response?.store_items ?? []));
        break;
      }
      if ((response.status !== 429 && response.status < 500) || attempt === STEAM_MAX_ATTEMPTS) {
        throw new Error(`GetItems: HTTP ${response.status} no lote que começa em ${start}`);
      }
      retries++;
      await response.body?.cancel();
      await sleep(STEAM_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
    }
    if ((start / STEAM_ITEMS_PER_REQUEST) % 50 === 0) {
      console.error(`${start} de ${appIds.length} ids`);
    }
  }
  return { items, requests, retries };
}

type Situation = 'RELEASED' | 'UPCOMING' | 'EARLY_ACCESS' | 'CANCELLED';
type Precision = 'DAY' | 'MONTH' | 'QUARTER' | 'YEAR' | 'TBD';
const PRECISION_ORDER: readonly Precision[] = ['DAY', 'MONTH', 'QUARTER', 'YEAR', 'TBD'];

function precisionOf(format: string | undefined): Precision | null {
  if (format === undefined) return null;
  // A IGDB devolve `YYYYMMDD` e `YYYYMM`; a primeira leitura esperava o mês em quatro letras
  // (correção do instrumento, `docs/ingestao.md`).
  if (/^YYYYMMDD$/i.test(format)) return 'DAY';
  if (/^YYYYMM$/i.test(format)) return 'MONTH';
  if (/^YYYYQ[1-4]$/i.test(format)) return 'QUARTER';
  if (/^YYYY$/i.test(format)) return 'YEAR';
  if (/^TBD$/i.test(format)) return 'TBD';
  return null;
}

interface Codes {
  earlyAccessGameStatus: number;
  cancelledGameStatus: number;
  earlyAccessReleaseStatus: number;
  fullReleaseStatus: number | null;
  alphaBetaGameStatuses: number[];
  alphaBetaReleaseStatuses: number[];
  precisionByFormat: Map<number, Precision>;
}

function codesOf({ gameStatuses, dateFormats, releaseDateStatuses }: Lookups): Codes {
  const find = <T extends { id: number }>(
    rows: T[],
    label: (row: T) => string | undefined,
    re: RegExp,
  ) => rows.find((row) => re.test(label(row) ?? ''))?.id;
  const earlyAccessGameStatus = find(gameStatuses, (r) => r.status, /^early access$/i);
  const cancelledGameStatus = find(gameStatuses, (r) => r.status, /^cancel+ed$/i);
  const earlyAccessReleaseStatus = find(releaseDateStatuses, (r) => r.name, /^early access$/i);
  const fullReleaseStatus = find(releaseDateStatuses, (r) => r.name, /^full release$/i) ?? null;
  if (
    earlyAccessGameStatus === undefined ||
    cancelledGameStatus === undefined ||
    earlyAccessReleaseStatus === undefined
  ) {
    throw new Error('Código de acesso antecipado ou de cancelado não encontrado na IGDB.');
  }
  const alphaBeta = /^(alpha|beta)$/i;
  const alphaBetaGameStatuses = gameStatuses
    .filter((r) => alphaBeta.test(r.status ?? ''))
    .map((r) => r.id);
  const alphaBetaReleaseStatuses = releaseDateStatuses
    .filter((r) => alphaBeta.test(r.name ?? ''))
    .map((r) => r.id);
  if (alphaBetaGameStatuses.length !== 2 || alphaBetaReleaseStatuses.length !== 2) {
    throw new Error('Códigos de alfa e beta não encontrados na IGDB.');
  }
  const precisionByFormat = new Map<number, Precision>();
  for (const { id, format } of dateFormats) {
    const precision = precisionOf(format);
    if (precision) precisionByFormat.set(id, precision);
  }
  return {
    earlyAccessGameStatus,
    cancelledGameStatus,
    earlyAccessReleaseStatus,
    fullReleaseStatus,
    alphaBetaGameStatuses,
    alphaBetaReleaseStatuses,
    precisionByFormat,
  };
}

interface SteamSignal {
  answered: boolean;
  topLevelEarlyAccess: boolean;
  releaseEarlyAccess: boolean;
  comingSoon: boolean;
  display: string | null;
}

interface MeasuredGame extends CatalogGame {
  igdb: IgdbGameRow | null;
  steam: SteamSignal;
  steamEarlyAccess: boolean;
  igdbEarlyAccess: boolean;
  datesEarlyAccess: boolean;
  publicAlphaBeta: boolean;
  situation: Situation;
  extendedSituation: Situation;
  precision: Precision | null;
  onlyCategory: boolean;
  link: string;
}

const NO_STEAM: SteamSignal = {
  answered: false,
  topLevelEarlyAccess: false,
  releaseEarlyAccess: false,
  comingSoon: false,
  display: null,
};

// R1: a Steam decide onde há id gravado e item devolvido; sem ela, o `game_status` da IGDB; nos
// outros casos, a data. Acesso antecipado ainda "em breve" na loja não é jogável.
function situationOf(
  game: Omit<MeasuredGame, 'situation' | 'extendedSituation'>,
  codes: Codes,
  now: number,
): Situation {
  if (game.igdb?.game_status === codes.cancelledGameStatus) return 'CANCELLED';
  const byDate = (): Situation => {
    const date = game.igdb?.first_release_date;
    return date !== undefined && date <= now ? 'RELEASED' : 'UPCOMING';
  };
  if (game.steam.answered) return game.steamEarlyAccess ? 'EARLY_ACCESS' : byDate();
  return game.igdbEarlyAccess ? 'EARLY_ACCESS' : byDate();
}

// R1', exceção decidida pelo autor (03/12/2026): sem a Steam, também é acesso antecipado o jogo
// que a IGDB marca como alfa ou beta e que tem versão alfa ou beta pública com data já passada.
function extendedSituationOf(game: Omit<MeasuredGame, 'extendedSituation'>): Situation {
  const byDate = game.situation === 'UPCOMING' || game.situation === 'RELEASED';
  return byDate && game.publicAlphaBeta ? 'EARLY_ACCESS' : game.situation;
}

function isPublicAlphaBeta(row: IgdbGameRow | null, steam: SteamSignal, codes: Codes, now: number) {
  return (
    !steam.answered &&
    row?.game_status !== undefined &&
    codes.alphaBetaGameStatuses.includes(row.game_status) &&
    (row.release_dates ?? []).some(
      (d) =>
        d.status !== undefined &&
        codes.alphaBetaReleaseStatuses.includes(d.status) &&
        d.date !== undefined &&
        d.date <= now,
    )
  );
}

// R3: o `date_format` da data de lançamento igual ao `first_release_date`; a mais precisa vence.
function precisionMatch(row: IgdbGameRow | null, codes: Codes) {
  const first = row?.first_release_date;
  if (first === undefined) return { precision: null, onlyCategory: false };
  const same = (row!.release_dates ?? []).filter((d) => d.date === first);
  const found = same.flatMap((d) => {
    const precision =
      d.date_format === undefined ? undefined : codes.precisionByFormat.get(d.date_format);
    return precision ? [precision] : [];
  });
  if (found.length === 0) {
    return {
      precision: null,
      onlyCategory: same.some((d) => d.date_format === undefined && d.category !== undefined),
    };
  }
  return {
    precision: PRECISION_ORDER.find((p) => found.includes(p)) ?? null,
    onlyCategory: false,
  };
}

function linkOf(game: CatalogGame, row: IgdbGameRow | null) {
  if (game.steamAppId) return `https://store.steampowered.com/app/${game.steamAppId}`;
  for (const type of WEBSITE_LINKS_BY_PREFERENCE) {
    const site = row?.websites?.find((w) => w.type === type && w.url);
    if (site?.url) return site.url;
  }
  return `https://www.igdb.com/games/${game.slug}`;
}

const normalizeName = (name: string) => name.replace(/[’‘]/g, "'").trim().toLowerCase();
const pct = (n: number, d: number) => (d === 0 ? '—' : `${((100 * n) / d).toFixed(1)}%`);
const fmt = (n: number) => n.toLocaleString('pt-BR');
const yes = (b: boolean) => (b ? 'sim' : 'não');
const day = (seconds: number | undefined) =>
  seconds === undefined ? '—' : new Date(seconds * 1000).toISOString().slice(0, 10);

// Grupo com menos jogos que o pedido entra inteiro.
function pick<T>(pool: readonly T[], count: number, label: string) {
  if (pool.length <= count) return [...pool];
  return sample(mulberry32(seedOf(SAMPLE_SEED, label)), pool, count);
}

function shuffled<T>(items: readonly T[]) {
  const random = mulberry32(seedOf(SAMPLE_SEED, 'ordem'));
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function countBy<T>(items: readonly T[], keyOf: (item: T) => string) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function measure(cache: Cache) {
  const codes = codesOf(cache.lookups);
  const now = Math.floor(Date.parse(cache.igdbFetchedAt) / 1000);
  const igdbById = new Map(cache.games.map((row) => [row.id, row]));
  const steamById = new Map<number, SteamSignal>();
  for (const item of cache.items) {
    if (item.success !== 1 || item.appid === undefined) continue;
    steamById.set(item.appid, {
      answered: true,
      topLevelEarlyAccess: item.is_early_access === true,
      releaseEarlyAccess: item.release?.is_early_access === true,
      comingSoon: item.release?.is_coming_soon === true,
      display: item.release?.coming_soon_display ?? null,
    });
  }

  const games: MeasuredGame[] = cache.catalog.map((g) => {
    const igdb = igdbById.get(g.igdbId) ?? null;
    const steam = (g.steamAppId && steamById.get(g.steamAppId)) || NO_STEAM;
    const anySteamEarlyAccess = steam.topLevelEarlyAccess || steam.releaseEarlyAccess;
    const partial = {
      ...g,
      igdb,
      steam,
      steamEarlyAccess: steam.answered && anySteamEarlyAccess && !steam.comingSoon,
      igdbEarlyAccess: igdb?.game_status === codes.earlyAccessGameStatus,
      datesEarlyAccess: (igdb?.release_dates ?? []).some(
        (d) => d.status === codes.earlyAccessReleaseStatus,
      ),
      publicAlphaBeta: isPublicAlphaBeta(igdb, steam, codes, now),
      ...precisionMatch(igdb, codes),
      link: linkOf(g, igdb),
    };
    const withSituation = { ...partial, situation: situationOf(partial, codes, now) };
    return { ...withSituation, extendedSituation: extendedSituationOf(withSituation) };
  });

  const lines: string[] = [
    '# Situação "jogável agora" e precisão da data (B-110)',
    '',
    `Catálogo lido em ${cache.catalogReadAt} (READ ONLY = ${cache.readOnly}), última ingestão ${cache.lastIngestion}; IGDB em ${cache.igdbFetchedAt}.`,
    `Loja de ${cache.storeFetchedFrom} a ${cache.storeFetchedTo}: ${fmt(cache.requests)} requisições, ${cache.retries} novas tentativas, ${fmt(cache.items.length)} itens devolvidos.`,
    `${fmt(games.length)} jogos no catálogo; ${fmt(games.filter((g) => !g.igdb).length)} sem resposta da IGDB.`,
  ];

  lines.push(...m0(cache, codes, games));
  lines.push(...signals(games));
  const { checklistLines, answerLines, mandatoryOk } = r2(games);
  lines.push(
    '',
    '## R2, conferência à mão',
    '',
    `Lista cega em conferencia.md, para o autor; respostas em respostas.md. Obrigatórios: ${mandatoryOk.original ? 'os dois como acesso antecipado pela R1' : '**pelo menos um não sai como acesso antecipado pela R1**'}; pela R1': ${mandatoryOk.extended ? 'os dois como acesso antecipado' : '**pelo menos um não sai como acesso antecipado**'} (detalhe em respostas.md).`,
    `Exceção R1': ${fmt(games.filter((g) => g.publicAlphaBeta).length)} jogos sem a Steam, marcados como alfa ou beta, com versão pública já lançada; a R1' muda a situação de ${fmt(games.filter((g) => g.situation !== g.extendedSituation).length)} em relação à R1.`,
    '**R2: aguardando a conferência.**',
  );
  lines.push(...r3(games));
  lines.push(...registered(games, codes, now));

  return {
    report: lines.join('\n'),
    checklist: checklistLines.join('\n'),
    answers: answerLines.join('\n'),
  };
}

function m0(cache: Cache, codes: Codes, games: MeasuredGame[]) {
  const { gameStatuses, dateFormats, releaseDateStatuses } = cache.lookups;
  const answered = games.filter((g) => g.steam.answered);
  const lines = [
    '',
    '## M0, sonda',
    '',
    `- \`game_statuses\`: ${gameStatuses.map((s) => `${s.id} ${s.status}`).join('; ')}.`,
    `- \`date_formats\`: ${dateFormats.map((f) => `${f.id} ${f.format} (${precisionOf(f.format) ?? 'sem precisão'})`).join('; ')}.`,
    `- \`release_date_statuses\`: ${releaseDateStatuses.map((s) => `${s.id} ${s.name}`).join('; ')}.`,
    `- Códigos usados: acesso antecipado ${codes.earlyAccessGameStatus} (\`game_status\`) e ${codes.earlyAccessReleaseStatus} (\`status\` das datas); cancelado ${codes.cancelledGameStatus}; lançamento completo ${codes.fullReleaseStatus ?? 'não encontrado'}.`,
    `- Steam, entre ${fmt(answered.length)} jogos com item devolvido: \`is_early_access\` no item ${fmt(answered.filter((g) => g.steam.topLevelEarlyAccess).length)}; \`release.is_early_access\` ${fmt(answered.filter((g) => g.steam.releaseEarlyAccess).length)}; os dois discordam em ${fmt(answered.filter((g) => g.steam.topLevelEarlyAccess !== g.steam.releaseEarlyAccess).length)}; \`release.is_coming_soon\` ${fmt(answered.filter((g) => g.steam.comingSoon).length)}.`,
  ];
  const examples = games.filter((g) => g.steamEarlyAccess).slice(0, 3);
  const itemsById = new Map(cache.items.map((i) => [i.appid, i]));
  for (const g of examples) {
    lines.push(
      `- Exemplo: ${g.name} (${g.steamAppId}): \`${JSON.stringify(itemsById.get(g.steamAppId!))}\`.`,
    );
  }

  // Que dia o timestamp traz em cada precisão.
  lines.push('', 'Dia (MM-DD, UTC) do `first_release_date` por precisão (os 5 mais comuns):', '');
  for (const precision of PRECISION_ORDER) {
    const list = games.filter((g) => g.precision === precision);
    const top = countBy(list, (g) => day(g.igdb?.first_release_date).slice(5))
      .slice(0, 5)
      .map(([k, n]) => `${k}: ${fmt(n)}`)
      .join('; ');
    lines.push(`- ${precision}: ${fmt(list.length)} jogos; ${top || '—'}.`);
  }

  // Data do acesso antecipado ou do lançamento completo no `first_release_date` (decisão 13).
  if (codes.fullReleaseStatus !== null) {
    let earlyFirst = 0;
    let fullFirst = 0;
    let other = 0;
    for (const g of games) {
      const dates = g.igdb?.release_dates ?? [];
      const minOf = (status: number) => {
        const list = dates.filter((d) => d.status === status && d.date !== undefined);
        return list.length ? Math.min(...list.map((d) => d.date!)) : undefined;
      };
      const early = minOf(codes.earlyAccessReleaseStatus);
      const full = minOf(codes.fullReleaseStatus);
      if (early === undefined || full === undefined || early >= full) continue;
      const first = g.igdb?.first_release_date;
      if (first === early) earlyFirst++;
      else if (first === full) fullFirst++;
      else other++;
    }
    const total = earlyFirst + fullFirst + other;
    lines.push(
      '',
      `Jogos com data de acesso antecipado anterior à do lançamento completo: ${fmt(total)}. O \`first_release_date\` é a do acesso antecipado em ${fmt(earlyFirst)} (${pct(earlyFirst, total)}), a do lançamento completo em ${fmt(fullFirst)} (${pct(fullFirst, total)}) e outra em ${fmt(other)}.`,
      `**Frase do "Como funciona": ${total > 0 && earlyFirst / total > 0.5 ? 'corrigir' : 'manter'}** (regra: corrigir se for a do acesso antecipado em mais da metade).`,
    );
  } else {
    lines.push(
      '',
      'Status "lançamento completo" não encontrado: a frase do "Como funciona" volta ao autor.',
    );
  }
  return lines;
}

function signals(games: MeasuredGame[]) {
  const steamLabel = (g: MeasuredGame) =>
    !g.steam.answered ? 'sem Steam' : g.steamEarlyAccess ? 'sim' : 'não';
  const lines = [
    '',
    '## Sinais (só registrado)',
    '',
    '| Steam | `game_status` | `status` das datas | Jogos | Situação pela R1 |',
    '| --- | --- | --- | --- | --- |',
  ];
  const combos = countBy(
    games,
    (g) => `${steamLabel(g)}|${yes(g.igdbEarlyAccess)}|${yes(g.datesEarlyAccess)}`,
  );
  for (const [key, n] of combos) {
    const [steam, status, dates] = key.split('|');
    const list = games.filter(
      (g) =>
        steamLabel(g) === steam &&
        yes(g.igdbEarlyAccess) === status &&
        yes(g.datesEarlyAccess) === dates,
    );
    const bySituation = countBy(list, (g) => g.situation)
      .map(([s, c]) => `${s} ${fmt(c)}`)
      .join(', ');
    lines.push(`| ${steam} | ${status} | ${dates} | ${fmt(n)} | ${bySituation} |`);
  }

  lines.push(
    '',
    'Situação gravada hoje × situação pela R1 (estimativa da primeira leva de `RELEASE_STATUS_CHANGED`):',
    '',
    '| Gravada | Pela R1 | Jogos |',
    '| --- | --- | --- |',
  );
  for (const [key, n] of countBy(games, (g) => `${g.releaseStatus}|${g.situation}`)) {
    const [stored, situation] = key.split('|');
    lines.push(`| ${stored} | ${situation} | ${fmt(n)} |`);
  }
  const changed = games.filter((g) => g.releaseStatus !== g.situation).length;
  lines.push('', `Mudam de situação: ${fmt(changed)} (${pct(changed, games.length)}).`);
  return lines;
}

function r2(games: MeasuredGame[]) {
  const mandatory = MANDATORY.map((name) => ({
    name,
    matches: games.filter((g) => normalizeName(g.name) === normalizeName(name)),
  }));
  const mandatoryIds = new Set(mandatory.flatMap((m) => m.matches.map((g) => g.igdbId)));
  const eligible = games.filter((g) => !mandatoryIds.has(g.igdbId));
  const pools: [string, MeasuredGame[]][] = [
    ['G1', eligible.filter((g) => g.steamEarlyAccess && !g.igdbEarlyAccess)],
    ['G2', eligible.filter((g) => g.igdbEarlyAccess && !g.steamEarlyAccess)],
    ['G3', eligible.filter((g) => g.steamEarlyAccess && g.igdbEarlyAccess)],
    [
      'G4',
      eligible.filter(
        (g) =>
          g.situation === 'UPCOMING' &&
          !g.steam.topLevelEarlyAccess &&
          !g.steam.releaseEarlyAccess &&
          !g.igdbEarlyAccess &&
          !g.datesEarlyAccess,
      ),
    ],
  ];
  const picked = new Map<string, MeasuredGame[]>();
  let shortfall = 0;
  for (const [label, pool] of pools.slice(0, 3)) {
    const chosen = pick(pool, SAMPLE_PER_GROUP, label);
    shortfall += SAMPLE_PER_GROUP - chosen.length;
    picked.set(label, chosen);
  }
  picked.set('G4', pick(pools[3]![1], SAMPLE_PER_GROUP + shortfall, 'G4'));
  const original = [...picked.entries()].flatMap(([group, list]) =>
    list.map((game) => ({ group, game })),
  );
  // Exceção R1': os 10 sorteados fora dos 20 e dos obrigatórios, depois do registro da regra.
  const inOriginal = new Set(original.map(({ game }) => game.igdbId));
  const exceptionPool = eligible.filter((g) => g.publicAlphaBeta && !inOriginal.has(g.igdbId));
  const exception = pick(exceptionPool, EXCEPTION_SAMPLE, 'G5').map((game) => ({
    group: 'G5',
    game,
  }));
  const found = mandatory.flatMap(({ matches }) =>
    matches.map((game) => ({ group: 'Obrigatório', game })),
  );
  const missing = mandatory.filter(({ matches }) => matches.length === 0).map(({ name }) => name);
  const sampleGames = shuffled([...original, ...found, ...exception]);

  const checklistLines = [
    '# R2, conferência à mão (semente 110)',
    '',
    'Para cada jogo, abrir o link e anotar se a página mostra o jogo em acesso antecipado, com a hora da leitura. Se não estiver, anotar se já foi lançado ou se ainda vai sair.',
    '',
    '| # | Jogo | Página | Acesso antecipado? | Se não: lançado ou em breve | Lido às (UTC) |',
    '| --- | --- | --- | --- | --- | --- |',
    ...sampleGames.map(({ game }, i) => `| ${i + 1} | ${game.name} | ${game.link} | | | |`),
    '',
    ...(missing.length ? [`Obrigatórios fora do catálogo local: ${missing.join(', ')}.`, ''] : []),
  ];

  const row = (g: MeasuredGame) =>
    `${g.situation} | ${g.extendedSituation} | ${g.steam.answered ? `${yes(g.steamEarlyAccess)}${g.steam.comingSoon ? ' (em breve na loja)' : ''}` : 'sem Steam'} | ${yes(g.igdbEarlyAccess)} | ${yes(g.datesEarlyAccess)} | ${yes(g.publicAlphaBeta)} | ${day(g.igdb?.first_release_date)} (${g.precision ?? '—'}) | ${g.releaseStatus}`;
  const answerLines = [
    '# R2, respostas (abrir depois da leitura)',
    '',
    `Grupos sorteados: ${pools.map(([label, pool]) => `${label} ${picked.get(label)!.length} de ${fmt(pool.length)}`).join('; ')}; G5 (exceção) ${exception.length} de ${fmt(exceptionPool.length)}.`,
    "Os 20 (G1 a G4) contam pela R1; os obrigatórios e o G5, pela R1'.",
    '',
    "| # | Grupo | Jogo | R1 | R1' | Steam | `game_status` | `status` das datas | Alfa ou beta pública | Data da IGDB (precisão) | Gravada hoje |",
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...sampleGames.map(
      ({ group, game }, i) => `| ${i + 1} | ${group} | ${game.name} | ${row(game)} |`,
    ),
    '',
  ];
  const mandatoryOk = {
    original: mandatory.every(
      ({ matches }) => matches.length > 0 && matches.every((g) => g.situation === 'EARLY_ACCESS'),
    ),
    extended: mandatory.every(
      ({ matches }) =>
        matches.length > 0 && matches.every((g) => g.extendedSituation === 'EARLY_ACCESS'),
    ),
  };
  return { checklistLines, answerLines, mandatoryOk };
}

function r3(games: MeasuredGame[]) {
  const dated = games.filter((g) => g.igdb?.first_release_date !== undefined);
  const matched = dated.filter((g) => g.precision !== null);
  const rate = dated.length === 0 ? 0 : matched.length / dated.length;
  const lines = [
    '',
    '## R3, precisão da data',
    '',
    `Com \`first_release_date\` na IGDB: ${fmt(dated.length)}; com data de lançamento igual e \`date_format\` conhecido: ${fmt(matched.length)} (${pct(matched.length, dated.length)}).`,
    `Sem correspondência: ${fmt(dated.length - matched.length)}, dos quais ${fmt(dated.filter((g) => g.onlyCategory).length)} só com o \`category\` antigo.`,
    `**R3: ${rate >= RULES.minPrecisionMatch ? 'aprovada' : 'reprovada'}** (corte de ${pct(RULES.minPrecisionMatch, 1)}).`,
    '',
    '| Situação pela R1 | Jogos | Dia | Mês | Trimestre | Ano | A definir | Sem correspondência | Sem data |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const situation of ['RELEASED', 'EARLY_ACCESS', 'UPCOMING', 'CANCELLED'] as const) {
    const list = games.filter((g) => g.situation === situation);
    if (list.length === 0) continue;
    const count = (p: Precision) => fmt(list.filter((g) => g.precision === p).length);
    const withDate = list.filter((g) => g.igdb?.first_release_date !== undefined);
    lines.push(
      `| ${situation} | ${fmt(list.length)} | ${PRECISION_ORDER.map(count).join(' | ')} | ${fmt(withDate.filter((g) => g.precision === null).length)} | ${fmt(list.length - withDate.length)} |`,
    );
  }
  return lines;
}

function registered(games: MeasuredGame[], codes: Codes, now: number) {
  const future = (g: MeasuredGame) => {
    const date = g.igdb?.first_release_date;
    return date === undefined || date > now;
  };
  const steamReleased = games.filter(
    (g) =>
      g.steam.answered &&
      !g.steamEarlyAccess &&
      !g.steam.comingSoon &&
      !g.steam.topLevelEarlyAccess &&
      !g.steam.releaseEarlyAccess,
  );
  const lines = [
    '',
    '## Só registrado',
    '',
    `- Acesso antecipado pelo \`game_status\` sem data ou com data futura: ${fmt(games.filter((g) => g.igdbEarlyAccess && future(g)).length)} de ${fmt(games.filter((g) => g.igdbEarlyAccess).length)}.`,
    `- Steam lançado (nem acesso antecipado, nem "em breve") com data da IGDB futura ou sem data: ${fmt(steamReleased.filter(future).length)}.`,
    `- Acesso antecipado anunciado na Steam e ainda "em breve" na loja: ${fmt(games.filter((g) => g.steam.answered && (g.steam.topLevelEarlyAccess || g.steam.releaseEarlyAccess) && g.steam.comingSoon).length)}.`,
    `- Cancelados hoje na IGDB (código ${codes.cancelledGameStatus}), ainda no catálogo local: ${fmt(games.filter((g) => g.situation === 'CANCELLED').length)}.`,
    '',
    'Precisão da IGDB × `coming_soon_display` da Steam, nos "Em breve" pela R1 com item da Steam:',
    '',
    '| IGDB | Steam | Jogos |',
    '| --- | --- | --- |',
  ];
  const upcoming = games.filter((g) => g.situation === 'UPCOMING' && g.steam.answered);
  for (const [key, n] of countBy(
    upcoming,
    (g) => `${g.precision ?? '—'}|${g.steam.display ?? '—'}`,
  )) {
    const [igdb, steam] = key.split('|');
    lines.push(`| ${igdb} | ${steam} | ${fmt(n)} |`);
  }
  return lines;
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
