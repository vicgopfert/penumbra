import type { SimilarGame } from '@indie/contracts';

// Exemplo fixo da página inicial (B-104): os 5 primeiros semelhantes da ficha de Celeste, lidos em
// produção (GET /api/games/celeste/similar) em 30/11/2026 às 14:24 UTC, depois da ingestão do dia.
// É uma foto dessa data: depois de uma ingestão, a ficha pode mostrar outros jogos ou outro motivo.
// Fixo para a página não depender da API acordada. A capa de Celeste foi lida em produção
// (GET /api/games/celeste) em 01/12/2026.
export const HOME_EXAMPLE_SOURCE = { slug: 'celeste', name: 'Celeste', coverImageId: 'cob9dh' };

export const HOME_EXAMPLE_GAMES: SimilarGame[] = [
  {
    game: {
      slug: 'wings-of-vi',
      name: 'Wings of Vi',
      coverImageId: 'co3wsg',
      releaseStatus: 'RELEASED',
      firstReleaseDate: '2014-11-28',
      releaseDatePrecision: 'DAY',
      genres: [
        { slug: 'adventure', name: 'Aventura' },
        { slug: 'platform', name: 'Plataforma' },
      ],
      steamReviews: null,
    },
    reason: {
      kind: 'features',
      features: [
        { slug: 'precision-platformer', name: 'Plataforma de Precisão' },
        { slug: 'difficult', name: 'Difícil' },
        { slug: 'platformer', name: 'Plataforma' },
      ],
      anchors: [],
    },
  },
  {
    game: {
      slug: 'archaeogem',
      name: 'Archaeogem',
      coverImageId: 'co5eck',
      releaseStatus: 'RELEASED',
      firstReleaseDate: '2024-05-17',
      releaseDatePrecision: 'DAY',
      genres: [
        { slug: 'adventure', name: 'Aventura' },
        { slug: 'platform', name: 'Plataforma' },
      ],
      steamReviews: null,
    },
    reason: {
      kind: 'features',
      features: [
        { slug: 'precision-platformer', name: 'Plataforma de Precisão' },
        { slug: 'puzzle-platformer', name: 'Puzzle Platformer' },
        { slug: '2d-platformer', name: 'Plataforma 2D' },
      ],
      anchors: [],
    },
  },
  {
    game: {
      slug: 'the-pogo-witch',
      name: 'The Pogo Witch',
      coverImageId: 'cod5dx',
      releaseStatus: 'RELEASED',
      firstReleaseDate: '2026-11-26',
      releaseDatePrecision: 'DAY',
      genres: [
        { slug: 'adventure', name: 'Aventura' },
        { slug: 'platform', name: 'Plataforma' },
      ],
      steamReviews: null,
    },
    reason: {
      kind: 'features',
      features: [
        { slug: 'precision-platformer', name: 'Plataforma de Precisão' },
        { slug: '2d-platformer', name: 'Plataforma 2D' },
        { slug: 'difficult', name: 'Difícil' },
      ],
      anchors: [],
    },
  },
  {
    game: {
      slug: 'pullywog',
      name: 'Pullywog',
      coverImageId: 'co6e81',
      releaseStatus: 'RELEASED',
      firstReleaseDate: '2021-10-26',
      releaseDatePrecision: 'DAY',
      genres: [
        { slug: 'adventure', name: 'Aventura' },
        { slug: 'platform', name: 'Plataforma' },
      ],
      steamReviews: null,
    },
    reason: {
      kind: 'features',
      features: [
        { slug: 'precision-platformer', name: 'Plataforma de Precisão' },
        { slug: '2d-platformer', name: 'Plataforma 2D' },
        { slug: 'difficult', name: 'Difícil' },
      ],
      anchors: [],
    },
  },
  {
    game: {
      slug: 'miras-brush',
      name: "Mira's Brush",
      coverImageId: 'co399q',
      releaseStatus: 'RELEASED',
      firstReleaseDate: '2021-07-08',
      releaseDatePrecision: 'DAY',
      genres: [
        { slug: 'adventure', name: 'Aventura' },
        { slug: 'platform', name: 'Plataforma' },
      ],
      steamReviews: null,
    },
    reason: {
      kind: 'features',
      features: [
        { slug: 'precision-platformer', name: 'Plataforma de Precisão' },
        { slug: 'puzzle-platformer', name: 'Puzzle Platformer' },
        { slug: '2d-platformer', name: 'Plataforma 2D' },
      ],
      anchors: [],
    },
  },
];
