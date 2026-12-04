import { releaseStatusOf } from './release-status';

describe('releaseStatusOf', () => {
  it.each([
    ['a Steam diz acesso antecipado', 'UPCOMING', false, true, 'EARLY_ACCESS'],
    ['a Steam diz que não, mesmo com a IGDB dizendo que sim', 'UPCOMING', true, false, 'UPCOMING'],
    ['a Steam diz que não, num jogo lançado', 'RELEASED', true, false, 'RELEASED'],
    ['sem a Steam, a IGDB diz acesso antecipado', 'RELEASED', true, null, 'EARLY_ACCESS'],
    ['sem a Steam e sem a IGDB, vale a data (lançado)', 'RELEASED', false, null, 'RELEASED'],
    ['sem a Steam e sem a IGDB, vale a data (em breve)', 'UPCOMING', false, null, 'UPCOMING'],
  ] as const)('%s', (_, byDate, igdbEarlyAccess, steamEarlyAccess, expected) => {
    expect(releaseStatusOf({ releaseStatus: byDate, igdbEarlyAccess }, steamEarlyAccess)).toBe(
      expected,
    );
  });
});
