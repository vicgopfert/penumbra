import { backdropsBySlug } from './backdrop';
import type { BackdropMediaRow } from './recommendation.repository';

const row = (
  slug: string,
  kind: BackdropMediaRow['kind'],
  position: number,
  externalId: string,
): BackdropMediaRow => ({ kind, position, externalId, game: { slug } });

describe('backdropsBySlug', () => {
  it('põe a arte antes das capturas e as capturas na ordem da ingestão, até quatro', () => {
    const rows = [
      row('hades', 'SCREENSHOT', 2, 'sc3'),
      row('hades', 'SCREENSHOT', 0, 'sc1'),
      row('hades', 'ARTWORK', 0, 'ar1'),
      row('hades', 'SCREENSHOT', 4, 'sc5'),
      row('hades', 'SCREENSHOT', 1, 'sc2'),
      row('hades', 'SCREENSHOT', 3, 'sc4'),
    ];
    expect(backdropsBySlug(rows).get('hades')).toEqual(['ar1', 'sc1', 'sc2', 'sc3', 'sc4']);
  });

  it('separa os jogos e aceita jogo só com capturas', () => {
    const backdrops = backdropsBySlug([
      row('celeste', 'SCREENSHOT', 0, 'c1'),
      row('hades', 'ARTWORK', 0, 'h1'),
    ]);
    expect(backdrops.get('celeste')).toEqual(['c1']);
    expect(backdrops.get('hades')).toEqual(['h1']);
    expect(backdrops.has('tunic')).toBe(false);
  });

  it('deixa de fora o id fora do formato da CDN', () => {
    const backdrops = backdropsBySlug([
      row('hades', 'ARTWORK', 0, '../x'),
      row('hades', 'SCREENSHOT', 0, 'ok1'),
    ]);
    expect(backdrops.get('hades')).toEqual(['ok1']);
  });
});
