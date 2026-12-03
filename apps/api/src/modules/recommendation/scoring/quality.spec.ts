import { adjustedQuality, positiveReviews, reviewCounts } from './quality';

describe('positiveReviews', () => {
  it('calcula as positivas pelo total e pela porcentagem arredondada', () => {
    expect(positiveReviews({ total: 230, percentPositive: 87 })).toBe(200);
    expect(positiveReviews({ total: 11448, percentPositive: 94 })).toBe(10761);
    expect(positiveReviews({ total: 7, percentPositive: 14 })).toBe(1);
  });

  it('fica a no máximo meio ponto percentual do total, qualquer que seja a porcentagem', () => {
    for (const total of [1, 7, 29, 351, 9702]) {
      for (let percent = 0; percent <= 100; percent++) {
        const positive = positiveReviews({ total, percentPositive: percent });
        expect(Math.abs(positive - (total * percent) / 100)).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('separa as negativas como o resto do total', () => {
    expect(reviewCounts({ total: 230, percentPositive: 87 })).toEqual({
      positive: 200,
      negative: 30,
    });
    expect(reviewCounts({ total: 10, percentPositive: 100 })).toEqual({
      positive: 10,
      negative: 0,
    });
  });
});

describe('adjustedQuality', () => {
  const prior = { mean: 0.8, weight: 10 };

  it('sem análises, vale a média do catálogo', () => {
    expect(adjustedQuality({ positive: 0, negative: 0 }, prior)).toBe(0.8);
    expect(adjustedQuality({ positive: 0, negative: 0 }, { mean: 0.8, weight: 0 })).toBe(0.8);
  });

  it('com poucas análises, fica perto da média; com muitas, perto da proporção do jogo', () => {
    const few = adjustedQuality({ positive: 2, negative: 0 }, prior);
    const many = adjustedQuality({ positive: 2000, negative: 0 }, prior);
    expect(few).toBeCloseTo((2 + 8) / 12);
    expect(few).toBeLessThan(many);
    expect(many).toBeGreaterThan(0.99);
  });

  it('não pune o jogo pouco conhecido abaixo da média só por ter poucas análises', () => {
    expect(adjustedQuality({ positive: 3, negative: 0 }, prior)).toBeGreaterThan(prior.mean);
  });

  it('com peso zero, é a proporção do próprio jogo', () => {
    expect(adjustedQuality({ positive: 87, negative: 13 }, { mean: 0.5, weight: 0 })).toBe(0.87);
  });

  it('recusa média fora de 0 a 1 e peso negativo', () => {
    expect(() => adjustedQuality({ positive: 1, negative: 0 }, { mean: 1.2, weight: 1 })).toThrow(
      RangeError,
    );
    expect(() => adjustedQuality({ positive: 1, negative: 0 }, { mean: 0.5, weight: -1 })).toThrow(
      RangeError,
    );
  });
});
