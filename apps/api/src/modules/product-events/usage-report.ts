import { Prisma } from '../../generated/prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';

// Relatório das métricas de uso (B-100), com as definições do docs/metricas-de-uso.md. Os eventos
// de quem está na conta só existem com o consentimento dela; os números de conta vêm das datas
// já guardadas no User.

const RETURN_DAYS = 7;
// O consentimento dado no cadastro grava a mesma hora do pedido; a conta é criada no mesmo instante.
const SIGNUP_CONSENT_WINDOW = "interval '1 minute'";

type Count = { count: bigint };

export type Bound = { label: string; at: Date };

// A posição na lista inteira: no "ver mais", a posição conta dentro da página, e o clique leva o
// número dela; pageSize é o tamanho da página na configuração da API (lists.pageSize).
export async function usageReport(
  prisma: PrismaService,
  from: Bound,
  to: Bound,
  now: Date,
  pageSize: number,
) {
  const inPeriod = Prisma.sql`"occurredAt" >= ${from.at} AND "occurredAt" < ${to.at}`;
  const lines: string[] = [];
  const out = (line = '') => lines.push(line);
  const count = async (query: Prisma.Sql) =>
    Number((await prisma.$queryRaw<Count[]>(query))[0]?.count ?? 0);

  out(`# Métricas de uso de ${from.label} a ${to.label} (fim exclusivo, horário de Brasília)`);
  out();
  out(`Gerado em ${now.toISOString()}.`);
  out();

  const origins = await prisma.$queryRaw<{ origin: string | null; count: bigint }[]>`
    SELECT "origin", count(*) AS count FROM "ProductEvent"
    WHERE "kind" = 'PAGE_VIEW' AND "visitStart" AND ${inPeriod}
    GROUP BY "origin" ORDER BY count DESC`;
  const visits = origins.reduce((sum, row) => sum + Number(row.count), 0);
  out('## Visitas por origem');
  out();
  out('| Origem | Visitas |');
  out('| --- | ---: |');
  for (const { origin, count } of origins) out(`| ${origin ?? '(sem origem)'} | ${count} |`);
  out(`| **Total** | **${visits}** |`);
  out();

  const pages = await prisma.$queryRaw<{ page: string; count: bigint }[]>`
    SELECT "page", count(*) AS count FROM "ProductEvent"
    WHERE "kind" = 'PAGE_VIEW' AND ${inPeriod}
    GROUP BY "page" ORDER BY count DESC`;
  out('## Páginas vistas');
  out();
  out('| Página | Vistas |');
  out('| --- | ---: |');
  for (const { page, count } of pages) out(`| ${page} | ${count} |`);
  out();

  const createdInPeriod = Prisma.sql`"createdAt" >= ${from.at} AND "createdAt" < ${to.at}`;
  const signups = await count(Prisma.sql`
    SELECT count(*) AS count FROM "User" WHERE ${createdInPeriod}`);
  const onboarded = await count(Prisma.sql`
    SELECT count(*) AS count FROM "User"
    WHERE ${createdInPeriod} AND "onboardingCompletedAt" IS NOT NULL`);
  const consentAtSignup = Prisma.sql`
    "usageMetricsConsentAt" IS NOT NULL
    AND "usageMetricsConsentAt" - "createdAt" < ${Prisma.raw(SIGNUP_CONSENT_WINDOW)}`;
  const windowClosed = Prisma.sql`
    "createdAt" <= ${new Date(now.getTime() - RETURN_DAYS * 86_400_000)}`;
  const cohort = await count(Prisma.sql`
    SELECT count(*) AS count FROM "User"
    WHERE ${createdInPeriod} AND ${consentAtSignup} AND ${windowClosed}`);
  const returned = await count(Prisma.sql`
    SELECT count(*) AS count FROM "User" u
    WHERE ${createdInPeriod} AND ${consentAtSignup} AND ${windowClosed}
    AND EXISTS (
      SELECT 1 FROM "ProductEvent" e
      WHERE e."userId" = u."id"
      AND (e."occurredAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date
        > (u."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date
      AND e."occurredAt" <= u."createdAt" + ${Prisma.raw(`interval '${RETURN_DAYS} days'`)}
    )`);
  // O "experimentar sem conta" (B-105): vistas da página, prévias mostradas e cliques em salvar.
  const tryCount = (condition: Prisma.Sql) =>
    count(
      Prisma.sql`SELECT count(*) AS count FROM "ProductEvent" WHERE ${condition} AND ${inPeriod}`,
    );
  const tryViews = await tryCount(Prisma.sql`"kind" = 'PAGE_VIEW' AND "page" = 'TRY'`);
  const previews = await tryCount(Prisma.sql`"kind" = 'TRY_PREVIEW'`);
  const saves = await tryCount(Prisma.sql`"kind" = 'TRY_SAVE'`);
  out('## Funil');
  out();
  out('| Etapa | Número | Sobre a etapa anterior |');
  out('| --- | ---: | ---: |');
  out(`| Visitas | ${visits} | |`);
  out(`| Vistas de /experimentar | ${tryViews} | ${percent(tryViews, visits)} |`);
  out(`| Prévias mostradas | ${previews} | ${percent(previews, tryViews)} |`);
  out(`| Clique em "Salvar e ver tudo" | ${saves} | ${percent(saves, previews)} |`);
  out(`| Cadastros | ${signups} | ${percent(signups, visits)} das visitas |`);
  out(`| Partida a frio concluída | ${onboarded} | ${percent(onboarded, signups)} |`);
  out(`| Volta em ${RETURN_DAYS} dias | ${returned} de ${cohort} | ${percent(returned, cohort)} |`);
  out();
  out(
    `A volta conta só as contas com consentimento desde o cadastro e com os ${RETURN_DAYS} dias já ` +
      'passados: um evento num dia seguinte ao do cadastro, até 7 dias depois dele. Os cadastros ' +
      'contam sobre as visitas, porque o cadastro também começa fora do "experimentar".',
  );
  out();
  // As datas de AccountDeletion já estão no dia de Brasília (B-52).
  const deletions = await count(Prisma.sql`
    SELECT count(*) AS count FROM "AccountDeletion"
    WHERE "deletedOn" >= ${from.label}::date AND "deletedOn" < ${to.label}::date`);
  out(
    `Contas excluídas no período: ${deletions}. Os cadastros acima contam só as contas que ainda ` +
      'existem, e a exclusão não guarda a data do cadastro.',
  );
  out();

  const listRows = await prisma.$queryRaw<
    { list: string; mode: string | null; shown: bigint; clicks: bigint; wants: bigint }[]
  >`
    SELECT "list", "mode",
      sum(cardinality("gameIds")) FILTER (WHERE "kind" = 'LIST_IMPRESSION') AS shown,
      count(*) FILTER (WHERE "kind" = 'RECOMMENDATION_CLICK') AS clicks,
      count(*) FILTER (WHERE "kind" = 'WANT_TO_PLAY') AS wants
    FROM "ProductEvent"
    WHERE "list" IS NOT NULL AND ${inPeriod}
    GROUP BY "list", "mode" ORDER BY "list", "mode"`;
  out('## Recomendações por lista e modo');
  out();
  out('| Lista | Modo | Jogos exibidos | Cliques | Por mil | "Quero jogar" | Por mil |');
  out('| --- | --- | ---: | ---: | ---: | ---: | ---: |');
  for (const { list, mode, shown, clicks, wants } of listRows) {
    const exhibitions = Number(shown ?? 0);
    out(
      `| ${list} | ${mode ?? '—'} | ${exhibitions} | ${clicks} | ${perThousand(Number(clicks), exhibitions)} | ` +
        `${wants} | ${perThousand(Number(wants), exhibitions)} |`,
    );
  }
  const unattributed = await count(Prisma.sql`
    SELECT count(*) AS count FROM "ProductEvent"
    WHERE "kind" = 'WANT_TO_PLAY' AND "list" IS NULL AND ${inPeriod}`);
  out();
  out(`"Quero jogar" sem recomendação antes, na mesma aba: ${unattributed}.`);
  out();

  // As ações no card das recomendações (B-107). O "Quero jogar" do card é o WANT_TO_PLAY com a
  // lista, já contado acima; aqui ficam as outras duas e as desfeitas, pela ação.
  const cardRows = await prisma.$queryRaw<
    {
      list: string;
      dismissed: bigint;
      played: bigint;
      undoneWant: bigint;
      undoneDismissed: bigint;
      undonePlayed: bigint;
    }[]
  >`
    SELECT "list",
      count(*) FILTER (WHERE "kind" = 'NOT_INTERESTED') AS dismissed,
      count(*) FILTER (WHERE "kind" = 'PLAYED') AS played,
      count(*) FILTER (WHERE "undoneKind" = 'WANT_TO_PLAY') AS "undoneWant",
      count(*) FILTER (WHERE "undoneKind" = 'NOT_INTERESTED') AS "undoneDismissed",
      count(*) FILTER (WHERE "undoneKind" = 'PLAYED') AS "undonePlayed"
    FROM "ProductEvent"
    WHERE "kind" IN ('NOT_INTERESTED', 'PLAYED', 'ACTION_UNDONE') AND ${inPeriod}
    GROUP BY "list" ORDER BY "list"`;
  out('## Ações no card das recomendações');
  out();
  out(
    '| Lista | "Não me interessa" | "Já joguei" | "Quero jogar" desfeito | ' +
      '"Não me interessa" desfeito | "Já joguei" desfeito |',
  );
  out('| --- | ---: | ---: | ---: | ---: | ---: |');
  for (const row of cardRows) {
    out(
      `| ${row.list} | ${row.dismissed} | ${row.played} | ${row.undoneWant} | ` +
        `${row.undoneDismissed} | ${row.undonePlayed} |`,
    );
  }
  out();

  // A principal aparece na prévia da página inicial e na visão geral, com os mesmos primeiros jogos.
  const mainByPage = await prisma.$queryRaw<
    { page: string | null; shown: bigint | null; clicks: bigint }[]
  >`
    SELECT "page",
      sum(cardinality("gameIds")) FILTER (WHERE "kind" = 'LIST_IMPRESSION') AS shown,
      count(*) FILTER (WHERE "kind" = 'RECOMMENDATION_CLICK') AS clicks
    FROM "ProductEvent"
    WHERE "list" = 'MAIN' AND "kind" IN ('LIST_IMPRESSION', 'RECOMMENDATION_CLICK') AND ${inPeriod}
    GROUP BY "page" ORDER BY "page" NULLS LAST`;
  out('## Lista principal por página');
  out();
  out('| Página | Jogos exibidos | Cliques | Por mil |');
  out('| --- | ---: | ---: | ---: |');
  for (const { page, shown, clicks } of mainByPage) {
    const exhibitions = Number(shown ?? 0);
    out(
      `| ${page ?? '(sem página, antes do B-104)'} | ${exhibitions} | ${clicks} | ` +
        `${perThousand(Number(clicks), exhibitions)} |`,
    );
  }
  out();

  const homeViews = await count(Prisma.sql`
    SELECT count(*) AS count FROM "ProductEvent"
    WHERE "kind" = 'PAGE_VIEW' AND "page" = 'HOME' AND ${inPeriod}`);
  const homeClicks = await prisma.$queryRaw<{ target: string; count: bigint }[]>`
    SELECT "homeTarget" AS target, count(*) AS count FROM "ProductEvent"
    WHERE "kind" = 'HOME_CLICK' AND ${inPeriod}
    GROUP BY "homeTarget" ORDER BY count DESC`;
  out('## Cliques na página inicial');
  out();
  out(`Por destino, por mil vistas da página inicial (${homeViews} no período).`);
  out();
  out('| Destino | Cliques | Por mil |');
  out('| --- | ---: | ---: |');
  for (const { target, count } of homeClicks) {
    out(`| ${target} | ${count} | ${perThousand(Number(count), homeViews)} |`);
  }
  out();

  const previewsByMode = await prisma.$queryRaw<
    { mode: string; count: bigint; games: number; tastes: number }[]
  >`
    SELECT "mode", count(*) AS count,
      round(avg("tryGames"), 1)::float AS games, round(avg("tryTastes"), 1)::float AS tastes
    FROM "ProductEvent" WHERE "kind" = 'TRY_PREVIEW' AND ${inPeriod}
    GROUP BY "mode" ORDER BY count DESC`;
  out('## Prévias do "experimentar"');
  out();
  out('| Modo | Prévias | Jogos escolhidos, em média | Gostos escolhidos, em média |');
  out('| --- | ---: | ---: | ---: |');
  for (const { mode, count, games, tastes } of previewsByMode) {
    out(`| ${mode} | ${count} | ${games} | ${tastes} |`);
  }
  out();

  const positions = await prisma.$queryRaw<{ list: string; bucket: string; count: bigint }[]>`
    SELECT "list",
      CASE WHEN absolute <= 5 THEN '1 a 5' WHEN absolute <= 10 THEN '6 a 10'
        WHEN absolute <= 20 THEN '11 a 20' WHEN absolute <= 50 THEN '21 a 50'
        ELSE '51 ou mais' END AS bucket,
      count(*) AS count
    FROM (
      SELECT "list", (coalesce("listPage", 1) - 1) * ${pageSize} + "position" AS absolute
      FROM "ProductEvent" WHERE "kind" = 'RECOMMENDATION_CLICK' AND ${inPeriod}
    ) clicks
    GROUP BY "list", bucket ORDER BY "list", min(absolute)`;
  out('## Cliques por posição na lista');
  out();
  out(`Posição na lista inteira, com páginas de ${pageSize} jogos no "ver mais".`);
  out();
  out('| Lista | Posição | Cliques |');
  out('| --- | --- | ---: |');
  for (const { list, bucket, count } of positions) out(`| ${list} | ${bucket} | ${count} |`);
  out();

  const exits = await prisma.$queryRaw<{ exit: string; store: string | null; count: bigint }[]>`
    SELECT "exit", "store", count(*) AS count FROM "ProductEvent"
    WHERE "kind" = 'EXIT_CLICK' AND ${inPeriod}
    GROUP BY "exit", "store" ORDER BY count DESC`;
  out('## Cliques de saída');
  out();
  out('| Tipo | Loja | Cliques |');
  out('| --- | --- | ---: |');
  for (const { exit, store, count } of exits) out(`| ${exit} | ${store ?? '—'} | ${count} |`);
  out();

  const perDay = await prisma.$queryRaw<{ day: Date; count: bigint }[]>`
    SELECT ("occurredAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date AS day,
      count(*) AS count
    FROM "ProductEvent" WHERE ${inPeriod} GROUP BY day ORDER BY day`;
  const total = await count(Prisma.sql`SELECT count(*) AS count FROM "ProductEvent"`);
  const linked = await count(Prisma.sql`
    SELECT count(*) AS count FROM "ProductEvent" WHERE "userId" IS NOT NULL`);
  const consenting = await count(Prisma.sql`
    SELECT count(*) AS count FROM "User" WHERE "usageMetricsConsentAt" IS NOT NULL`);
  const accounts = await count(Prisma.sql`SELECT count(*) AS count FROM "User"`);
  const byVersion = await prisma.$queryRaw<{ version: number; count: bigint }[]>`
    SELECT "usageMetricsConsentVersion" AS version, count(*) AS count FROM "User"
    WHERE "usageMetricsConsentAt" IS NOT NULL
    GROUP BY "usageMetricsConsentVersion" ORDER BY "usageMetricsConsentVersion"`;
  const [size] = await prisma.$queryRaw<{ size: string }[]>`
    SELECT pg_size_pretty(pg_total_relation_size('"ProductEvent"')) AS size`;
  out('## Volume');
  out();
  out('| Dia | Linhas |');
  out('| --- | ---: |');
  for (const { day, count } of perDay) out(`| ${day.toISOString().slice(0, 10)} | ${count} |`);
  out();
  out(`- Linhas na tabela: ${total}, das quais ${linked} ligadas a uma conta.`);
  out(`- Tamanho da tabela com os índices: ${size?.size ?? '—'}.`);
  out(`- Contas com consentimento: ${consenting} de ${accounts}.`);
  const versions = byVersion.map(({ version, count }) => `texto ${version}: ${count}`);
  out(`- Consentimentos por versão do texto: ${versions.join('; ') || '—'}.`);

  return lines.join('\n');
}

function percent(part: number, whole: number) {
  return whole === 0 ? '—' : `${((100 * part) / whole).toFixed(1)}%`;
}

function perThousand(part: number, whole: number) {
  return whole === 0 ? '—' : ((1000 * part) / whole).toFixed(1);
}
