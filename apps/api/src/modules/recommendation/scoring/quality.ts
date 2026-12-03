// A qualidade pelas análises da Steam (seção 12 da proposta técnica, regra planejada 1). A nota
// ajustada entra no ranking só no B-109, com μ, m e os limites fixados antes da rodada 4 (D6).

export interface ReviewSummary {
  total: number;
  percentPositive: number;
}

export interface ReviewCounts {
  positive: number;
  negative: number;
}

export interface QualityPrior {
  // μ: a proporção média de positivas no catálogo, entre 0 e 1.
  mean: number;
  // m: quantas análises "de média" o jogo recebe antes das próprias.
  weight: number;
}

// A loja devolve a porcentagem arredondada para inteiro: as positivas calculadas erram até meio
// ponto percentual do total.
export function positiveReviews({ total, percentPositive }: ReviewSummary) {
  return Math.round((total * percentPositive) / 100);
}

export function reviewCounts(summary: ReviewSummary): ReviewCounts {
  const positive = positiveReviews(summary);
  return { positive, negative: summary.total - positive };
}

// q_j = (pos_j + m · μ) / (pos_j + neg_j + m): a média ajustada puxa o jogo com poucas análises
// para a média do catálogo, sem puni-lo como o limite inferior de Wilson.
export function adjustedQuality(
  { positive, negative }: ReviewCounts,
  { mean, weight }: QualityPrior,
) {
  if (mean < 0 || mean > 1) throw new RangeError('A média μ fica entre 0 e 1.');
  if (weight < 0) throw new RangeError('O peso m não pode ser negativo.');
  const total = positive + negative;
  if (total + weight === 0) return mean;
  return (positive + weight * mean) / (total + weight);
}
