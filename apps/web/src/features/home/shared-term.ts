import type { FeatureLabel, SimilarGame } from '@indie/contracts';

// O termo que todos os jogos do exemplo têm em comum, na ordem do primeiro; sem nenhum, undefined.
export function sharedTerm(games: readonly SimilarGame[]): FeatureLabel | undefined {
  const [first, ...rest] = games.map(({ reason }) => reason?.features ?? []);
  return first?.find(({ slug }) => rest.every((terms) => terms.some((t) => t.slug === slug)));
}
