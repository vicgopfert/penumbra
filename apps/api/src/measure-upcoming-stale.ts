import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { rootEnvFile } from './config/env';
import { validateIngestionEnv } from './config/ingestion-env';
import { mulberry32, sample, seedOf } from './evaluation/random';
import { ReleaseDatePrecision, ReleaseStatus } from './generated/prisma/client';
import { IgdbClient } from './modules/ingestion/igdb/igdb.client';
import { RateLimiter } from './modules/ingestion/igdb/rate-limiter';
import { PrismaService } from './prisma/prisma.service';

// Medição dos anúncios parados (B-111), só leitura. Lê do banco do .env, numa transação READ ONLY,
// os "Em breve" sem data (o universo) e os "Em breve" com dia ou mês previsto nos próximos 6 meses
// (o controle); busca na IGDB o `created_at`, o `updated_at` e o das datas de lançamento, e na
// Steam a data da última notícia do estúdio. Tudo vai para um cache fora do repositório, e o
// relatório lê só o cache. As regras foram fixadas pelo autor antes da primeira execução
// (11/12/2026, `docs/ingestao.md`).
//
//   tsx src/measure-upcoming-stale.ts --cache <pasta> [--offline] [--regra S2:24] > relatorio.md
//
// Grava também, na pasta do cache, afetados.md (a lista dos parados pela regra proposta),
// conferencia.md (a lista cega, para o autor) e respostas.md (o que a regra decidiu, para abrir
// depois da leitura).

const STEAM_NEWS_URL = 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/';
const STEAM_NEWS_FEED = 'steam_community_announcements';
const STEAM_MAX_ATTEMPTS = 4;
const STEAM_RETRY_BASE_DELAY_MS = 2_000;
const GAMES_PER_IGDB_QUERY = 500;
const CONTROL_WINDOW_MONTHS = 6;
const LIMITS_MONTHS = [12, 18, 24, 36] as const;
const MAX_CONTROL_SHARE = 0.05;
const SAMPLE_SEED = 111;
const SAMPLE_PER_SIDE = 10;
const BAND_MONTHS = 6;
const MIN_CORRECT = 18;
const REFERENCE_GAME = 'the-last-night';
const DAYS_PER_MONTH = 365.25 / 12;
const CATALOG_READ_TIMEOUTS = { maxWait: 30_000, timeout: 60_000 };

type Group = 'universe' | 'control';

interface CatalogGame {
  igdbId: number;
  slug: string;
  name: string;
  firstReleaseDate: string | null;
  releaseDatePrecision: ReleaseDatePrecision | null;
  steamAppId: number | null;
  group: Group;
}

interface IgdbGameRow {
  id: number;
  created_at?: number;
  updated_at?: number;
  url?: string;
  release_dates?: { updated_at?: number }[];
  websites?: { url?: string }[];
}

interface SteamNews {
  appId: number;
  answered: boolean;
  lastNewsAt: number | null;
}

interface Cache {
  catalogReadAt: string;
  readOnly: string;
  lastIngestion: string;
  games: CatalogGame[];
  igdbFetchedAt: string;
  igdb: IgdbGameRow[];
  steamFetchedFrom: string;
  steamFetchedTo: string;
  requests: number;
  retries: number;
  news: SteamNews[];
}

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--cache');
  const cacheDir = at >= 0 ? args[at + 1] : undefined;
  if (!cacheDir) throw new Error('Informe a pasta do cache com --cache <pasta>.');
  const cacheFile = join(cacheDir, 'upcoming-stale.json');

  if (!args.includes('--offline')) {
    if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);
    const env = validateIngestionEnv(process.env);
    const igdb = new IgdbClient({
      credentials: { clientId: env.IGDB_CLIENT_ID, clientSecret: env.IGDB_CLIENT_SECRET },
    });
    const read = await readCatalog(env.DATABASE_URL);
    const count = (group: Group) => read.games.filter((g) => g.group === group).length;
    console.error(
      `Universo: ${count('universe')} jogos; controle: ${count('control')} (READ ONLY = ${read.readOnly})`,
    );
    const igdbFetchedAt = new Date().toISOString();
    const igdbRows = await fetchIgdb(igdb, read.games);
    console.error(`IGDB: ${igdbRows.length} jogos devolvidos`);
    const appIds = [...new Set(read.games.flatMap((g) => (g.steamAppId ? [g.steamAppId] : [])))];
    const steamFetchedFrom = new Date().toISOString();
    const fetched = await fetchSteamNews(appIds);
    const cache: Cache = {
      ...read,
      igdbFetchedAt,
      igdb: igdbRows,
      steamFetchedFrom,
      steamFetchedTo: new Date().toISOString(),
      ...fetched,
    };
    writeFileSync(cacheFile, JSON.stringify(cache));
    console.error(`Cache gravado em ${cacheFile}`);
  }

  const cache = JSON.parse(readFileSync(cacheFile, 'utf8')) as Cache;
  const { report, affected, checklist, answers } = measure(cache, chosenRuleOf(args));
  writeFileSync(join(cacheDir, 'afetados.md'), affected);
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
      const last = await tx.ingestionRun.findFirst({
        where: { status: 'SUCCEEDED' },
        orderBy: { finishedAt: 'desc' },
        select: { evaluatedAt: true },
      });
      if (!last) throw new Error('Nenhuma ingestão bem-sucedida no banco.');
      const upcoming = await tx.game.findMany({
        where: { inCatalog: true, releaseStatus: ReleaseStatus.UPCOMING },
        select: {
          igdbId: true,
          slug: true,
          name: true,
          firstReleaseDate: true,
          releaseDatePrecision: true,
          steamAppId: true,
        },
        orderBy: { igdbId: 'asc' },
      });
      const ingestion = last.evaluatedAt;
      const controlEnd = addMonths(ingestion, CONTROL_WINDOW_MONTHS);
      const games: CatalogGame[] = [];
      for (const game of upcoming) {
        const date = game.firstReleaseDate;
        const precision = game.releaseDatePrecision;
        const group: Group | null =
          date === null || precision === ReleaseDatePrecision.TBD
            ? 'universe'
            : (precision === ReleaseDatePrecision.DAY ||
                  precision === ReleaseDatePrecision.MONTH) &&
                date >= startOfDay(ingestion) &&
                date <= controlEnd
              ? 'control'
              : null;
        if (group) {
          games.push({
            ...game,
            firstReleaseDate: date?.toISOString().slice(0, 10) ?? null,
            group,
          });
        }
      }
      return {
        games,
        readOnly,
        catalogReadAt: new Date().toISOString(),
        lastIngestion: ingestion.toISOString(),
      };
    }, CATALOG_READ_TIMEOUTS);
  } finally {
    await prisma.$disconnect();
  }
}

async function fetchIgdb(igdb: IgdbClient, games: CatalogGame[]) {
  const fields = ['created_at', 'updated_at', 'url', 'release_dates.updated_at', 'websites.url'];
  const ids = games.map((g) => g.igdbId);
  const rows: IgdbGameRow[] = [];
  for (let start = 0; start < ids.length; start += GAMES_PER_IGDB_QUERY) {
    const batch = ids.slice(start, start + GAMES_PER_IGDB_QUERY);
    const page = (await igdb.query(
      'games',
      `fields ${fields.join(',')}; where id = (${batch.join(',')}); limit ${GAMES_PER_IGDB_QUERY};`,
    )) as IgdbGameRow[];
    rows.push(...page);
  }
  return rows;
}

// Duas requisições por segundo, com novas tentativas em 429 e 5xx. Jogo sem notícia no canal
// do estúdio responde com a lista vazia.
async function fetchSteamNews(appIds: number[]) {
  const limiter = new RateLimiter({ requestsPerWindow: 2, windowMs: 1000, maxConcurrent: 2 });
  let requests = 0;
  let retries = 0;
  let done = 0;
  const one = async (appId: number): Promise<SteamNews> => {
    const query = new URLSearchParams({
      appid: String(appId),
      count: '1',
      maxlength: '1',
      feeds: STEAM_NEWS_FEED,
      format: 'json',
    });
    for (let attempt = 1; ; attempt++) {
      requests++;
      const response = await limiter.schedule(() => fetch(`${STEAM_NEWS_URL}?${query.toString()}`));
      if (response.ok) {
        const body = (await response.json()) as {
          appnews?: { newsitems?: { date?: number }[] };
        };
        const date = body.appnews?.newsitems?.[0]?.date;
        return { appId, answered: true, lastNewsAt: date ?? null };
      }
      if ((response.status !== 429 && response.status < 500) || attempt === STEAM_MAX_ATTEMPTS) {
        await response.body?.cancel();
        return { appId, answered: false, lastNewsAt: null };
      }
      retries++;
      await response.body?.cancel();
      await sleep(STEAM_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  };
  const news = await Promise.all(
    appIds.map(async (appId) => {
      const result = await one(appId);
      if (++done % 250 === 0) console.error(`Steam: ${done} de ${appIds.length} ids`);
      return result;
    }),
  );
  return { news, requests, retries };
}

type Signal = 'S1' | 'S2' | 'S3' | 'último';
const SIGNALS: readonly Signal[] = ['S1', 'S2', 'S3', 'último'];
const SIGNAL_NAMES: Record<Signal, string> = {
  S1: 'S1, edição do registro na IGDB',
  S2: 'S2, edição das datas na IGDB',
  S3: 'S3, última notícia na Steam',
  último: 'último sinal (o mais recente de S1, S2 e S3)',
};

interface Measured {
  game: CatalogGame;
  links: string[];
  ageMonths: number | null;
  since: Record<Signal, number | null>;
  steamAnswered: boolean | null;
}

function measure(cache: Cache, chosenRule: { signal: Signal; limit: number } | null) {
  const reference = new Date(cache.igdbFetchedAt);
  const igdbById = new Map(cache.igdb.map((row) => [row.id, row]));
  const newsByApp = new Map(cache.news.map((n) => [n.appId, n]));
  const monthsSince = (seconds: number | undefined | null) =>
    seconds === undefined || seconds === null
      ? null
      : (reference.getTime() - seconds * 1000) / (DAYS_PER_MONTH * 86_400_000);

  const measured: Measured[] = cache.games.map((game) => {
    const row = igdbById.get(game.igdbId);
    const news = game.steamAppId ? newsByApp.get(game.steamAppId) : undefined;
    const releaseUpdates = (row?.release_dates ?? []).flatMap((d) =>
      d.updated_at === undefined ? [] : [d.updated_at],
    );
    const s1 = monthsSince(row?.updated_at);
    const s2 = releaseUpdates.length > 0 ? monthsSince(Math.max(...releaseUpdates)) : null;
    const s3 = monthsSince(news?.lastNewsAt);
    const present = [s1, s2, s3].filter((v): v is number => v !== null);
    const links = [
      ...(game.steamAppId ? [`https://store.steampowered.com/app/${game.steamAppId}`] : []),
      ...(row?.websites ?? []).flatMap((w) => (w.url ? [w.url] : [])),
    ];
    return {
      game,
      links: [...new Set(links)],
      ageMonths: monthsSince(row?.created_at),
      since: {
        S1: s1,
        S2: s2,
        S3: s3,
        último: present.length > 0 ? Math.min(...present) : null,
      },
      steamAnswered: news ? news.answered : null,
    };
  });

  const universe = measured.filter((m) => m.game.group === 'universe');
  const control = measured.filter((m) => m.game.group === 'control');
  const stalled = (m: Measured, signal: Signal, limit: number) =>
    m.ageMonths !== null &&
    m.ageMonths >= limit &&
    m.since[signal] !== null &&
    m.since[signal] > limit;

  const out: string[] = [];
  const steamIds = cache.news.length;
  const unanswered = cache.news.filter((n) => !n.answered).length;
  out.push(
    '# Medição dos anúncios parados (B-111)',
    '',
    `- Última ingestão local: ${cache.lastIngestion}; catálogo lido em ${cache.catalogReadAt} (READ ONLY = ${cache.readOnly}).`,
    `- IGDB lida em ${cache.igdbFetchedAt}; Steam de ${cache.steamFetchedFrom} a ${cache.steamFetchedTo} (${cache.requests} requisições, ${cache.retries} novas tentativas).`,
    `- Universo ("Em breve" sem data): ${universe.length} jogos. Controle (dia ou mês previsto em até ${CONTROL_WINDOW_MONTHS} meses): ${control.length}.`,
    `- IGDB devolveu ${cache.igdb.length} de ${cache.games.length}. Ids da Steam consultados: ${steamIds}, sem resposta: ${unanswered}.`,
    '',
    '## Cobertura dos sinais',
    '',
    '| sinal | universo com o sinal | controle com o sinal |',
    '|---|---|---|',
  );
  const coverage = (group: Measured[], has: (m: Measured) => boolean) => {
    const n = group.filter(has).length;
    return `${n} (${percent(n, group.length)})`;
  };
  for (const signal of SIGNALS) {
    out.push(
      `| ${SIGNAL_NAMES[signal]} | ${coverage(universe, (m) => m.since[signal] !== null)} | ${coverage(control, (m) => m.since[signal] !== null)} |`,
    );
  }
  out.push(
    `| S4, idade do registro na IGDB | ${coverage(universe, (m) => m.ageMonths !== null)} | ${coverage(control, (m) => m.ageMonths !== null)} |`,
  );

  const buckets: [string, (v: number) => boolean][] = [
    ['até 6', (v) => v <= 6],
    ['6 a 12', (v) => v > 6 && v <= 12],
    ['12 a 18', (v) => v > 12 && v <= 18],
    ['18 a 24', (v) => v > 18 && v <= 24],
    ['24 a 36', (v) => v > 24 && v <= 36],
    ['mais de 36', (v) => v > 36],
  ];
  const distribution = (title: string, valueOf: (m: Measured) => number | null) => {
    out.push('', `### ${title}`, '', '| meses | universo | controle |', '|---|---|---|');
    for (const [label, test] of buckets) {
      const cell = (group: Measured[]) => {
        const n = group.filter((m) => {
          const v = valueOf(m);
          return v !== null && test(v);
        }).length;
        return `${n} (${percent(n, group.length)})`;
      };
      out.push(`| ${label} | ${cell(universe)} | ${cell(control)} |`);
    }
    const none = (group: Measured[]) => {
      const n = group.filter((m) => valueOf(m) === null).length;
      return `${n} (${percent(n, group.length)})`;
    };
    out.push(`| sem o sinal | ${none(universe)} | ${none(control)} |`);
  };
  out.push('', '## Distribuição (meses até a leitura)');
  for (const signal of SIGNALS) distribution(SIGNAL_NAMES[signal], (m) => m.since[signal]);
  distribution('S4, idade do registro na IGDB', (m) => m.ageMonths);

  out.push(
    '',
    '## Regras candidatas',
    '',
    `Parado: registro com pelo menos L meses (S4) e o sinal com mais de L meses. Passa no controle com no máximo ${percent(MAX_CONTROL_SHARE, 1)} do controle marcado.`,
    '',
    '| sinal | L | universo parado | controle marcado | passa no controle |',
    '|---|---|---|---|---|',
  );
  const candidates: { signal: Signal; limit: number; universe: number; control: number }[] = [];
  for (const signal of SIGNALS) {
    for (const limit of LIMITS_MONTHS) {
      const u = universe.filter((m) => stalled(m, signal, limit)).length;
      const c = control.filter((m) => stalled(m, signal, limit)).length;
      const passes = control.length > 0 && c / control.length <= MAX_CONTROL_SHARE;
      if (passes) candidates.push({ signal, limit, universe: u, control: c });
      out.push(
        `| ${SIGNAL_NAMES[signal]} | ${limit} | ${u} (${percent(u, universe.length)}) | ${c} (${percent(c, control.length)}) | ${passes ? 'sim' : 'não'} |`,
      );
    }
  }

  // Exceção do autor (11/12/2026, 18:03 UTC): a regra escolhida por ele entre as já medidas
  // substitui a proposta automática, que aceitava uma regra que não marca ninguém.
  const proposal = chosenRule
    ? candidates.find((c) => c.signal === chosenRule.signal && c.limit === chosenRule.limit)
    : [...candidates].sort((a, b) => a.limit - b.limit || a.control - b.control)[0];
  const reference_ = measured.find((m) => m.game.slug === REFERENCE_GAME);
  const describe = (m: Measured) =>
    `${m.game.name} (\`${m.game.slug}\`): registro com ${fmt(m.ageMonths)} meses; S1 ${fmt(m.since.S1)}, S2 ${fmt(m.since.S2)}, S3 ${fmt(m.since.S3)}`;

  if (!proposal) {
    out.push(
      '',
      '## Resultado',
      '',
      '**Nenhuma regra candidata passa no controle: pela regra de parada, a medição para aqui.**',
    );
    if (reference_) out.push('', `The Last Night: ${describe(reference_)}.`);
    return { report: out.join('\n'), affected: '', checklist: '', answers: '' };
  }

  const isStalled = (m: Measured) => stalled(m, proposal.signal, proposal.limit);
  const affectedGames = universe.filter(isStalled);
  out.push(
    '',
    '## Regra aplicada',
    '',
    `- **${SIGNAL_NAMES[proposal.signal]}, L = ${proposal.limit} meses:** ${proposal.universe} jogos parados no universo (${percent(proposal.universe, universe.length)}), ${proposal.control} no controle (${percent(proposal.control, control.length)}).`,
  );
  if (reference_) {
    out.push(
      `- The Last Night (fora do sorteio): ${isStalled(reference_) ? 'parado' : 'não parado'} pela proposta; ${describe(reference_)}.`,
    );
  } else {
    out.push('- The Last Night não está no universo desta ingestão.');
  }

  const signalOf = (m: Measured) => m.since[proposal.signal]!;
  const inBand = (from: number, to: number) =>
    universe.filter((m) => {
      if (m.game.slug === REFERENCE_GAME || m.since[proposal.signal] === null) return false;
      const v = signalOf(m);
      return v > from && v <= to;
    });
  const above = inBand(proposal.limit, proposal.limit + BAND_MONTHS).filter(isStalled);
  const below = inBand(proposal.limit - BAND_MONTHS, proposal.limit).filter((m) => !isStalled(m));
  const random = mulberry32(seedOf(SAMPLE_SEED, proposal.signal, proposal.limit));
  const pick = (pool: Measured[]) =>
    pool.length <= SAMPLE_PER_SIDE ? pool : sample(random, pool, SAMPLE_PER_SIDE);
  const picked = [...pick(above), ...pick(below)];
  const shuffled = sample(random, picked, picked.length);
  out.push(
    `- Amostra da conferência: ${Math.min(above.length, SAMPLE_PER_SIDE)} parados com o sinal entre ${proposal.limit} e ${proposal.limit + BAND_MONTHS} meses (de ${above.length}) e ${Math.min(below.length, SAMPLE_PER_SIDE)} não parados entre ${proposal.limit - BAND_MONTHS} e ${proposal.limit} (de ${below.length}); aprovada com ${MIN_CORRECT} certos.`,
  );

  const affected = [
    `# Parados pela proposta (${SIGNAL_NAMES[proposal.signal]}, L = ${proposal.limit} meses): ${affectedGames.length} jogos`,
    '',
    '| jogo | slug | registro (meses) | sinal (meses) | S1 | S2 | S3 |',
    '|---|---|---|---|---|---|---|',
    ...[...affectedGames]
      .sort((a, b) => signalOf(a) - signalOf(b))
      .map(
        (m) =>
          `| ${m.game.name} | ${m.game.slug} | ${fmt(m.ageMonths)} | ${fmt(signalOf(m))} | ${fmt(m.since.S1)} | ${fmt(m.since.S2)} | ${fmt(m.since.S3)} |`,
      ),
  ].join('\n');

  const linksOf = (m: Measured) =>
    m.links.length > 0 ? m.links.map((l) => `<${l}>`).join(' · ') : '(nenhum link registrado)';
  const checklist = [
    '# Conferência dos anúncios parados (B-111)',
    '',
    'Para cada jogo: vivo, parado ou não confirmado, pelo gabarito de `docs/ingestao.md`. O gabarito não usa a IGDB nem as notícias da Steam.',
    '',
    ...shuffled.map(
      (m, i) => `${i + 1}. **${m.game.name}**: ${linksOf(m)}\n   - Resposta: \n   - Evidência: `,
    ),
    '',
    `Fora da amostra, só como registro: **The Last Night**${reference_ ? `: ${linksOf(reference_)}` : ''}`,
  ].join('\n');
  const answers = [
    '# O que a regra decidiu (abrir depois da conferência)',
    '',
    ...shuffled.map(
      (m, i) =>
        `${i + 1}. ${m.game.name}: ${isStalled(m) ? 'parado' : 'não parado'}; ${describe(m)}`,
    ),
  ].join('\n');

  return { report: out.join('\n'), affected, checklist, answers };
}

function percent(part: number, total: number) {
  return total === 0 ? '0%' : `${((100 * part) / total).toFixed(1).replace('.', ',')}%`;
}

function fmt(value: number | null) {
  return value === null ? '—' : value.toFixed(1).replace('.', ',');
}

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
}

function startOfDay(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});

// --regra S2:24 aplica a regra escolhida pelo autor entre as candidatas já medidas.
function chosenRuleOf(args: string[]) {
  const at = args.indexOf('--regra');
  if (at < 0) return null;
  const [signal, limit] = (args[at + 1] ?? '').split(':');
  if (!SIGNALS.includes(signal as Signal) || !LIMITS_MONTHS.some((l) => l === Number(limit))) {
    throw new Error('Use --regra <sinal>:<limite>, com um sinal e um limite já medidos.');
  }
  return { signal: signal as Signal, limit: Number(limit) };
}
