import {
  LibrarySchema,
  LIST_TYPES,
  ListParamSchema,
  ListTypeSchema,
  PreferencesInputSchema,
  RatingInputSchema,
  RatingScoreSchema,
  RecommendationPreviewInputSchema,
  TryChoicesSchema,
} from '@indie/contracts';
import { ListType } from '../../generated/prisma/client';

describe('RatingScoreSchema', () => {
  it('aceita notas inteiras de 1 a 5', () => {
    for (const score of [1, 2, 3, 4, 5]) {
      expect(RatingScoreSchema.parse(score)).toBe(score);
    }
  });

  it.each([
    [0, 'A nota vai de 1 a 5.'],
    [6, 'A nota vai de 1 a 5.'],
    [3.5, 'A nota deve ser um número inteiro.'],
    ['4', 'A nota deve ser um número.'],
  ])('recusa %p', (score, message) => {
    const result = RatingScoreSchema.safeParse(score);

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([message]);
  });
});

describe('ListTypeSchema', () => {
  it('tem as mesmas listas do banco', () => {
    expect([...LIST_TYPES].sort()).toEqual(Object.values(ListType).sort());
  });

  it('recusa uma lista desconhecida', () => {
    expect(ListTypeSchema.safeParse('WISHLIST').error?.issues[0]?.message).toBe(
      'Lista deve ser FAVORITE, COMPLETED, WANT_TO_PLAY ou DISMISSED.',
    );
  });
});

describe('ListParamSchema', () => {
  it('converte a lista da URL no valor do banco', () => {
    expect(
      ['favorite', 'completed', 'want-to-play'].map((list) => ListParamSchema.parse(list)),
    ).toEqual(['FAVORITE', 'COMPLETED', 'WANT_TO_PLAY']);
  });

  it('recusa o valor do banco e listas desconhecidas na URL', () => {
    for (const list of ['FAVORITE', 'want_to_play', 'wishlist']) {
      expect(ListParamSchema.safeParse(list).error?.issues[0]?.message).toBe(
        'Lista deve ser favorite, completed, want-to-play ou dismissed.',
      );
    }
  });
});

describe('PreferencesInputSchema', () => {
  const messages = (input: unknown) =>
    PreferencesInputSchema.safeParse(input).error?.issues.map((issue) => issue.message) ?? [];

  it('aceita gêneros e temas somando pelo menos 3, sem repetir', () => {
    expect(
      PreferencesInputSchema.parse({
        genres: ['puzzle', ' puzzle ', 'platform'],
        themes: ['horror'],
      }),
    ).toEqual({ genres: ['puzzle', 'platform'], themes: ['horror'], tags: [] });
  });

  it('aceita só gêneros, só temas ou só etiquetas', () => {
    expect(PreferencesInputSchema.parse({ themes: ['horror', 'fantasy', 'comedy'] })).toEqual({
      genres: [],
      themes: ['horror', 'fantasy', 'comedy'],
      tags: [],
    });
    expect(
      PreferencesInputSchema.parse({ tags: ['roguelike', 'metroidvania', 'difficult'] }),
    ).toEqual({ genres: [], themes: [], tags: ['roguelike', 'metroidvania', 'difficult'] });
  });

  it('soma os três grupos para o mínimo de 3', () => {
    expect(
      PreferencesInputSchema.parse({ genres: ['puzzle'], themes: ['horror'], tags: ['roguelike'] }),
    ).toEqual({ genres: ['puzzle'], themes: ['horror'], tags: ['roguelike'] });
  });

  it('recusa menos de 3 no total, contando repetidos uma vez', () => {
    expect(messages({ genres: ['puzzle', 'puzzle'], tags: ['roguelike', 'roguelike'] })).toEqual([
      'Escolha pelo menos 3 gêneros, temas ou etiquetas.',
    ]);
  });

  it('recusa mais de 50 de um tipo e slug vazio', () => {
    expect(messages({ genres: Array.from({ length: 51 }, (_, i) => `g${i}`) })).toContain(
      'Até 50 gêneros.',
    );
    expect(messages({ tags: Array.from({ length: 51 }, (_, i) => `t${i}`) })).toContain(
      'Até 50 etiquetas.',
    );
    expect(messages({ genres: ['puzzle', ' ', 'platform'] })).toContain('Slug vazio.');
  });
});

describe('RatingInputSchema', () => {
  it('exige a nota', () => {
    expect(RatingInputSchema.safeParse({}).error?.issues[0]?.message).toBe(
      'A nota deve ser um número.',
    );
  });
});

describe('escolhas do "experimentar" (B-105)', () => {
  const choices = (games: number, genres: number) => ({
    games: Array.from({ length: games }, (_, i) => `jogo-${i}`),
    genres: Array.from({ length: genres }, (_, i) => `genero-${i}`),
  });
  const RANGE = 'Escolha de 3 a 10 jogos, gêneros, temas ou etiquetas.';

  it('aceita de 3 a 10 escolhas no total, em qualquer grupo, e completa os vazios', () => {
    expect(TryChoicesSchema.parse(choices(3, 0))).toEqual({
      ...choices(3, 0),
      themes: [],
      tags: [],
    });
    expect(TryChoicesSchema.safeParse(choices(4, 6)).success).toBe(true);
  });

  it('recusa menos de 3 e mais de 10, contando a repetição uma vez só', () => {
    for (const outside of [choices(1, 1), choices(6, 5), { games: ['a', 'a', 'a'] }]) {
      expect(TryChoicesSchema.safeParse(outside).error?.issues[0]?.message).toBe(RANGE);
    }
  });

  it('na prévia, exige o modo', () => {
    expect(RecommendationPreviewInputSchema.safeParse(choices(3, 0)).success).toBe(false);
    expect(
      RecommendationPreviewInputSchema.safeParse({ ...choices(3, 0), mode: 'DISCOVERY' }).success,
    ).toBe(true);
  });
});

describe('LibrarySchema', () => {
  // A web é publicada antes da API (B-107).
  it('aceita a biblioteca da API anterior, sem os ocultados', () => {
    const library = LibrarySchema.parse({
      ratings: [],
      lists: { FAVORITE: [], COMPLETED: [], WANT_TO_PLAY: [] },
    });
    expect(library.lists.DISMISSED).toEqual([]);
  });
});
