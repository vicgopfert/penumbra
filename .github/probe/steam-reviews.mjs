import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

// Sonda do B-108, só leitura: pede o resumo de `appreviews` da Steam para os 20 jogos da R3
// (semente 108) e registra, de cada um, o status HTTP, o redirecionamento e os números. Roda no
// GitHub Actions porque, da máquina de desenvolvimento, a rota redireciona para a página inicial.
//
//   node .github/probe/steam-reviews.mjs <amostra.json> <saida.json>

const DELAY_MS = 1_500;
const QUERY = 'json=1&language=all&purchase_type=all&filter=all&review_type=all&num_per_page=0';

const [sampleFile, outFile] = process.argv.slice(2);
const sample = JSON.parse(readFileSync(sampleFile, 'utf8'));
const results = [];

for (const { quartile, name, appId } of sample) {
  const url = `https://store.steampowered.com/appreviews/${appId}?${QUERY}`;
  const fetchedAt = new Date().toISOString();
  const row = {
    quartile,
    name,
    appId,
    fetchedAt,
    status: null,
    redirect: null,
    positive: null,
    negative: null,
    total: null,
    error: null,
  };
  try {
    const response = await fetch(url, {
      redirect: 'manual',
      headers: { 'User-Agent': 'measure-script' },
    });
    row.status = response.status;
    row.redirect = response.headers.get('location');
    if (response.status === 200) {
      const body = await response.json();
      const summary = body.query_summary;
      if (body.success === 1 && summary) {
        row.positive = summary.total_positive ?? null;
        row.negative = summary.total_negative ?? null;
        row.total = summary.total_reviews ?? null;
      } else {
        row.error = `success=${body.success}, sem query_summary`;
      }
    }
  } catch (error) {
    row.error = String(error);
  }
  results.push(row);
  await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
}

writeFileSync(outFile, `${JSON.stringify(results, null, 2)}\n`);

const lines = [
  '## Sonda das análises da Steam (B-108)',
  '',
  '| Q | Jogo | appid | Status | Redirecionamento | Positivas | Negativas | Total |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...results.map(
    (r) =>
      `| ${r.quartile} | ${r.name} | ${r.appId} | ${r.status ?? r.error} | ${r.redirect ?? '—'} | ${r.positive ?? '—'} | ${r.negative ?? '—'} | ${r.total ?? '—'} |`,
  ),
  '',
  `Respostas 200 com números: ${results.filter((r) => r.total !== null).length} de ${results.length}.`,
];
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
