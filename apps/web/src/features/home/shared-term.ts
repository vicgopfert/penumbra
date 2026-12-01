import type { FeatureLabel, SimilarGame } from '@indie/contracts';

const termsOf = (games: readonly SimilarGame[]) =>
  games.map(({ reason }) => reason?.features ?? []);

// O termo que todos os jogos do exemplo têm em comum, na ordem do primeiro; sem nenhum, undefined.
export function sharedTerm(games: readonly SimilarGame[]): FeatureLabel | undefined {
  const [first, ...rest] = termsOf(games);
  return first?.find(({ slug }) => rest.every((terms) => terms.some((t) => t.slug === slug)));
}

// Os termos que mais aparecem no exemplo, do mais frequente ao menos; no empate, a ordem em que
// aparecem.
export function commonTerms(games: readonly SimilarGame[], count: number): FeatureLabel[] {
  const tally = new Map<string, { term: FeatureLabel; times: number }>();
  for (const term of termsOf(games).flat()) {
    const seen = tally.get(term.slug);
    tally.set(term.slug, { term, times: (seen?.times ?? 0) + 1 });
  }
  return [...tally.values()]
    .sort((a, b) => b.times - a.times)
    .slice(0, count)
    .map(({ term }) => term);
}
