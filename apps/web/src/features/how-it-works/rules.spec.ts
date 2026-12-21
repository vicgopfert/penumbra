import { describe, expect, it } from 'vitest';
import indieCriteria from '../../../../api/config/indie-criteria.json';
import { INDIE_RULES, RECOMMENDATION_NUMBERS, toIndieRules } from './rules';

describe('regras do "Como funciona"', () => {
  it('leva as listas inteiras do arquivo de critério em vigor', () => {
    expect(INDIE_RULES.majorCompanies).toHaveLength(indieCriteria.majorCompanies.length);
    expect(INDIE_RULES.controlledStudios).toHaveLength(indieCriteria.controlledStudios.length);
    expect(INDIE_RULES.alwaysInclude).toHaveLength(indieCriteria.overrides.alwaysInclude.length);
    expect(INDIE_RULES.alwaysExclude).toHaveLength(indieCriteria.overrides.alwaysExclude.length);
  });

  it('não deixa passar os ids da IGDB nem os textos internos do arquivo', () => {
    const published = JSON.stringify(INDIE_RULES);

    expect(published).not.toMatch(/igdbId|ownerIgdbId|Rationale|"via"|principle/);
    expect(published).not.toContain(indieCriteria.interestSignals.postLaunchGraceRationale);
    expect(published).not.toContain(indieCriteria.majorCompaniesRule);
    for (const { note } of indieCriteria.controlledStudios) expect(published).not.toContain(note);
  });

  it('troca o id da dona do estúdio pelo nome dela e deixa a nota de pesquisa de fora', () => {
    const rules = toIndieRules({
      ...indieCriteria,
      majorCompanies: [{ igdbId: 7, name: 'Dona', via: 'platform' }],
      controlledStudios: [
        {
          igdbId: 1,
          name: 'Estúdio',
          ownerIgdbId: 7,
          control: 'majority',
          acquiredAt: '2020-01-02',
          source: 'https://exemplo.com/compra',
          note: 'Nota de pesquisa',
        },
      ],
    });

    expect(rules.controlledStudios).toEqual([
      {
        name: 'Estúdio',
        owner: 'Dona',
        control: 'majority',
        since: '2020-01-02',
        until: undefined,
        source: 'https://exemplo.com/compra',
      },
    ]);
  });

  it('recusa um arquivo de critério fora do formato', () => {
    expect(() => toIndieRules({ ...indieCriteria, controlledStudios: [{ name: 'X' }] })).toThrow();
  });

  it('leva o mínimo do motivo ancorado em jogos (B-106)', () => {
    expect(RECOMMENDATION_NUMBERS.anchors).toEqual({ likedMinScore: 4, minSimilarity: 0.5 });
  });

  it('leva os números da recomendação, com os três modos', () => {
    expect(Object.keys(RECOMMENDATION_NUMBERS.popularityWeight)).toEqual([
      'POPULAR',
      'BALANCED',
      'DISCOVERY',
    ]);
  });
});
