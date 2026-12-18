// A qualidade pelas análises da Steam (seção 12 da proposta técnica, regra planejada 1). No
// B-109, a nota ajustada vira o piso dos candidatos e a pérola escondida, com μ, m e os limites
// fixados antes da rodada 4 (D6).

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

// Os parâmetros do piso e da pérola escondida (B-109), fixados antes da rodada 4 (D6).
export interface QualityConfig {
  // Abaixo disso, o jogo não tem análises suficientes: não é cortado e não vira pérola.
  minReviews: number;
  // μ e m da nota ajustada.
  mean: number;
  weight: number;
  // Nota ajustada abaixo do piso tira o jogo dos candidatos.
  floor: number;
  // A pérola pede o limite na nota ajustada e na porcentagem da própria loja.
  gem: number;
}

// A nota ajustada do jogo; null sem análises suficientes ("Em breve", fora da Steam, poucas).
export function qualityOf(
  { reviews }: { reviews: ReviewSummary | null },
  { minReviews, mean, weight }: QualityConfig,
): number | null {
  if (reviews === null || reviews.total < minReviews) return null;
  return adjustedQuality(reviewCounts(reviews), { mean, weight });
}

export function belowQualityFloor(game: { reviews: ReviewSummary | null }, config: QualityConfig) {
  const quality = qualityOf(game, config);
  return quality !== null && quality < config.floor;
}

// Com μ perto do limite, a nota ajustada levaria ao selo jogos de poucas análises abaixo dele: a
// porcentagem da loja também precisa chegar lá.
export function hasGemReviews(game: { reviews: ReviewSummary | null }, config: QualityConfig) {
  const quality = qualityOf(game, config);
  return (
    quality !== null && quality >= config.gem && game.reviews!.percentPositive / 100 >= config.gem
  );
}
