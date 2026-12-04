import { describe, expect, it } from 'vitest';
import { releaseLabel } from './release-label';

describe('releaseLabel', () => {
  it.each([
    ['RELEASED', '2018-01-25', 'DAY', 'Lançado em 25 de jan. de 2018'],
    ['RELEASED', '1998-12-31', 'YEAR', 'Lançado em 1998'],
    ['RELEASED', '2021-06-01', 'MONTH', 'Lançado em jun. de 2021'],
    ['RELEASED', '2021-09-30', 'QUARTER', 'Lançado no 3º tri. de 2021'],
    ['EARLY_ACCESS', '2023-03-03', 'DAY', 'Em acesso antecipado desde 3 de mar. de 2023'],
    ['EARLY_ACCESS', '2023-12-31', 'YEAR', 'Em acesso antecipado desde 2023'],
    ['EARLY_ACCESS', '2023-03-31', 'QUARTER', 'Em acesso antecipado desde o 1º tri. de 2023'],
    ['UPCOMING', '2027-03-12', 'DAY', 'Previsto para 12 de mar. de 2027'],
    ['UPCOMING', '2027-06-01', 'MONTH', 'Previsto para jun. de 2027'],
    ['UPCOMING', '2027-03-31', 'QUARTER', 'Previsto para o 1º tri. de 2027'],
    ['UPCOMING', '2027-12-31', 'YEAR', 'Previsto para 2027'],
  ] as const)(
    '%s em %s com precisão %s: "%s"',
    (releaseStatus, firstReleaseDate, precision, label) => {
      expect(
        releaseLabel({ releaseStatus, firstReleaseDate, releaseDatePrecision: precision }),
      ).toBe(label);
    },
  );

  it('sem precisão conhecida, mostra o dia', () => {
    expect(
      releaseLabel({
        releaseStatus: 'UPCOMING',
        firstReleaseDate: '2027-12-31',
        releaseDatePrecision: null,
      }),
    ).toBe('Previsto para 31 de dez. de 2027');
  });

  it.each([
    ['UPCOMING', 'Sem data prevista'],
    ['RELEASED', 'Data não informada'],
    ['EARLY_ACCESS', 'Em acesso antecipado'],
  ] as const)('%s sem data: "%s"', (releaseStatus, label) => {
    expect(
      releaseLabel({ releaseStatus, firstReleaseDate: null, releaseDatePrecision: null }),
    ).toBe(label);
  });
});
