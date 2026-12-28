import type { ProductEvent } from '@indie/contracts';
import type { User } from '../../generated/prisma/client';
import { hashSecretToken } from '../auth/secret-token';
import type { SessionsRepository } from '../auth/sessions.repository';
import type { ProductEventRow, ProductEventsRepository } from './product-events.repository';
import { ProductEventsService, retentionCutoff } from './product-events.service';

const NOW = new Date('2026-11-25T12:00:00Z');
const GAMES = new Map([
  ['celeste', 'id-celeste'],
  ['hades', 'id-hades'],
]);

const account = (usageMetricsConsentAt: Date | null, usageMetricsConsentVersion = 1) =>
  ({
    id: 'conta-1',
    usageMetricsConsentAt,
    usageMetricsConsentVersion: usageMetricsConsentAt ? usageMetricsConsentVersion : null,
  }) as User;

class FakeEvents implements Pick<ProductEventsRepository, 'gameIdsBySlug' | 'createMany'> {
  readonly rows: ProductEventRow[] = [];

  gameIdsBySlug(slugs: readonly string[]) {
    return Promise.resolve(new Map([...GAMES].filter(([slug]) => slugs.includes(slug))));
  }

  createMany(rows: ProductEventRow[]) {
    this.rows.push(...rows);
    return Promise.resolve(rows.length);
  }
}

describe('ProductEventsService', () => {
  let events: FakeEvents;
  let sessionUser: User | null;

  const service = () => {
    const sessions = {
      findUserOfValidSession: (tokenHash: string) =>
        Promise.resolve(tokenHash === hashSecretToken('token-valido') ? sessionUser : null),
    } as unknown as SessionsRepository;
    return new ProductEventsService(sessions, events as unknown as ProductEventsRepository);
  };

  beforeEach(() => {
    events = new FakeEvents();
    sessionUser = null;
  });

  const pageView: ProductEvent = { kind: 'PAGE_VIEW', page: 'HOME', visitStart: true };

  it('sem sessão, grava o evento sem conta, com a hora do servidor', async () => {
    await service().record([pageView], undefined, NOW);

    expect(events.rows).toEqual([
      {
        kind: 'PAGE_VIEW',
        page: 'HOME',
        visitStart: true,
        origin: null,
        gameId: null,
        userId: null,
        occurredAt: NOW,
      },
    ]);
  });

  it('com sessão e consentimento, liga o evento à conta', async () => {
    sessionUser = account(new Date('2026-11-20T00:00:00Z'));

    await service().record([pageView], 'token-valido', NOW);

    expect(events.rows.map((row) => row.userId)).toEqual(['conta-1']);
  });

  it('com sessão e sem consentimento, não grava nada', async () => {
    sessionUser = account(null);

    expect(await service().record([pageView], 'token-valido', NOW)).toBe(0);
    expect(events.rows).toEqual([]);
  });

  describe('com o consentimento a um texto que não cita as ações no card (B-107)', () => {
    const cardEvents: ProductEvent[] = [
      { kind: 'NOT_INTERESTED', game: 'hades', list: 'INTEREST', mode: 'BALANCED' },
      { kind: 'PLAYED', game: 'celeste', list: 'MAIN', mode: 'DISCOVERY' },
      {
        kind: 'ACTION_UNDONE',
        game: 'hades',
        action: 'WANT_TO_PLAY',
        list: 'INTEREST',
        mode: 'BALANCED',
      },
    ];
    const wantToPlay: ProductEvent = {
      kind: 'WANT_TO_PLAY',
      game: 'hades',
      list: 'INTEREST',
      mode: 'BALANCED',
    };

    it('no texto 1, grava só os tipos que ele cita', async () => {
      sessionUser = account(new Date('2026-11-20T00:00:00Z'), 1);

      expect(
        await service().record([pageView, ...cardEvents, wantToPlay], 'token-valido', NOW),
      ).toBe(2);
      expect(events.rows.map((row) => row.kind)).toEqual(['PAGE_VIEW', 'WANT_TO_PLAY']);
    });

    it('no texto 1, um lote só com as ações novas não grava nada', async () => {
      sessionUser = account(new Date('2026-11-20T00:00:00Z'), 1);

      expect(await service().record(cardEvents, 'token-valido', NOW)).toBe(0);
      expect(events.rows).toEqual([]);
    });

    it('no texto 2, grava todos, ligados à conta', async () => {
      sessionUser = account(new Date('2026-11-20T00:00:00Z'), 2);

      await service().record([pageView, ...cardEvents], 'token-valido', NOW);

      expect(events.rows.map((row) => [row.kind, row.userId])).toEqual([
        ['PAGE_VIEW', 'conta-1'],
        ['NOT_INTERESTED', 'conta-1'],
        ['PLAYED', 'conta-1'],
        ['ACTION_UNDONE', 'conta-1'],
      ]);
    });
  });

  it('com sessão inválida, grava como visitante', async () => {
    sessionUser = account(null);

    await service().record([pageView], 'token-inventado', NOW);

    expect(events.rows.map((row) => row.userId)).toEqual([null]);
  });

  it('troca os slugs pelos ids e tira o que não existe mais', async () => {
    await service().record(
      [
        { kind: 'PAGE_VIEW', page: 'GAME', game: 'sumiu', visitStart: false },
        { kind: 'LIST_IMPRESSION', list: 'MAIN', mode: 'BALANCED', games: ['hades', 'sumiu'] },
        { kind: 'LIST_IMPRESSION', list: 'MAIN', mode: 'BALANCED', games: ['sumiu'] },
        { kind: 'RECOMMENDATION_CLICK', game: 'sumiu', list: 'MAIN', mode: null, position: 1 },
        {
          kind: 'RECOMMENDATION_CLICK',
          game: 'hades',
          list: 'INTEREST',
          mode: 'POPULAR',
          position: 4,
          listPage: 3,
        },
        { kind: 'EXIT_CLICK', game: 'celeste', exit: 'STORE', store: 'STEAM' },
        { kind: 'WANT_TO_PLAY', game: 'hades', list: 'UPCOMING', mode: 'DISCOVERY' },
      ],
      undefined,
      NOW,
    );

    const base = { userId: null, occurredAt: NOW };
    expect(events.rows).toEqual([
      { ...base, kind: 'PAGE_VIEW', page: 'GAME', visitStart: false, origin: null, gameId: null },
      {
        ...base,
        kind: 'LIST_IMPRESSION',
        list: 'MAIN',
        mode: 'BALANCED',
        gameIds: ['id-hades'],
        page: null,
      },
      {
        ...base,
        kind: 'RECOMMENDATION_CLICK',
        list: 'INTEREST',
        mode: 'POPULAR',
        position: 4,
        listPage: 3,
        page: null,
        gameId: 'id-hades',
      },
      { ...base, kind: 'EXIT_CLICK', exit: 'STORE', store: 'STEAM', gameId: 'id-celeste' },
      { ...base, kind: 'WANT_TO_PLAY', list: 'UPCOMING', mode: 'DISCOVERY', gameId: 'id-hades' },
    ]);
  });

  it('grava a página da lista e o destino do clique na página inicial, sem jogo', async () => {
    await service().record(
      [
        {
          kind: 'LIST_IMPRESSION',
          list: 'MAIN',
          mode: 'BALANCED',
          games: ['hades'],
          page: 'HOME',
        },
        {
          kind: 'RECOMMENDATION_CLICK',
          game: 'hades',
          list: 'MAIN',
          mode: 'BALANCED',
          position: 1,
          page: 'HOME',
        },
        { kind: 'HOME_CLICK', target: 'SIGN_UP' },
      ],
      undefined,
      NOW,
    );

    expect(events.rows.map(({ kind, page, homeTarget }) => ({ kind, page, homeTarget }))).toEqual([
      { kind: 'LIST_IMPRESSION', page: 'HOME', homeTarget: undefined },
      { kind: 'RECOMMENDATION_CLICK', page: 'HOME', homeTarget: undefined },
      { kind: 'HOME_CLICK', page: undefined, homeTarget: 'SIGN_UP' },
    ]);
    expect(events.rows[2]).not.toHaveProperty('gameId');
  });

  it('grava as ações no card com a lista e o modo, e a ação desfeita à parte (B-107)', async () => {
    await service().record(
      [
        { kind: 'NOT_INTERESTED', game: 'hades', list: 'INTEREST', mode: 'BALANCED' },
        {
          kind: 'PLAYED',
          game: 'celeste',
          list: 'MAIN',
          mode: 'DISCOVERY',
          page: 'RECOMMENDATION_LIST',
        },
        {
          kind: 'ACTION_UNDONE',
          game: 'hades',
          action: 'NOT_INTERESTED',
          list: 'INTEREST',
          mode: 'BALANCED',
          page: 'RECOMMENDATIONS',
        },
        { kind: 'NOT_INTERESTED', game: 'sumiu', list: 'MAIN', mode: 'BALANCED' },
      ],
      undefined,
      NOW,
    );

    const base = { userId: null, occurredAt: NOW };
    expect(events.rows).toEqual([
      {
        ...base,
        kind: 'NOT_INTERESTED',
        list: 'INTEREST',
        mode: 'BALANCED',
        page: null,
        gameId: 'id-hades',
      },
      {
        ...base,
        kind: 'PLAYED',
        list: 'MAIN',
        mode: 'DISCOVERY',
        page: 'RECOMMENDATION_LIST',
        gameId: 'id-celeste',
      },
      {
        ...base,
        kind: 'ACTION_UNDONE',
        undoneKind: 'NOT_INTERESTED',
        list: 'INTEREST',
        mode: 'BALANCED',
        page: 'RECOMMENDATIONS',
        gameId: 'id-hades',
      },
    ]);
  });

  it('guarda os eventos por 12 meses', () => {
    expect(retentionCutoff(NOW)).toEqual(new Date('2025-11-25T12:00:00Z'));
  });
});
