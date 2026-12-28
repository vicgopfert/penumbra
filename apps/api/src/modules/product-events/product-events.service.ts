import { consentCovers, type ProductEvent } from '@indie/contracts';
import { Injectable } from '@nestjs/common';
import { hashSecretToken } from '../auth/secret-token';
import { SessionsRepository } from '../auth/sessions.repository';
import { type ProductEventRow, ProductEventsRepository } from './product-events.repository';

// Os eventos ficam 12 meses; a limpeza diária, que roda com a ingestão, apaga os mais antigos.
export const PRODUCT_EVENT_RETENTION_MONTHS = 12;

export function retentionCutoff(now: Date) {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - PRODUCT_EVENT_RETENTION_MONTHS);
  return cutoff;
}

@Injectable()
export class ProductEventsService {
  constructor(
    private readonly sessions: SessionsRepository,
    private readonly events: ProductEventsRepository,
  ) {}

  // A conta vem da sessão, nunca do navegador. Sem sessão, o evento é anônimo; com sessão e sem
  // consentimento, nada é gravado, porque a lista mostrada a uma conta identifica o perfil dela.
  // Com consentimento, só os tipos que o texto aceito cita (B-107). Um jogo que não existe mais
  // tira o evento, ou só o jogo, na página vista e na exibição.
  async record(events: readonly ProductEvent[], sessionToken: unknown, now = new Date()) {
    const user =
      typeof sessionToken === 'string'
        ? await this.sessions.findUserOfValidSession(hashSecretToken(sessionToken), now)
        : null;
    if (user && !user.usageMetricsConsentAt) return 0;
    const version = user?.usageMetricsConsentVersion ?? 1;
    const allowed = user ? events.filter((event) => consentCovers(event.kind, version)) : events;
    if (allowed.length === 0) return 0;

    const ids = await this.events.gameIdsBySlug(allowed.flatMap(slugsOf));
    const base = { userId: user?.id ?? null, occurredAt: now };
    const rows = allowed.flatMap((event): ProductEventRow[] => {
      const row = toRow(event, (slug) => ids.get(slug));
      return row ? [{ ...base, ...row }] : [];
    });
    return this.events.createMany(rows);
  }
}

function slugsOf(event: ProductEvent): string[] {
  if (event.kind === 'LIST_IMPRESSION') return event.games;
  if (!('game' in event) || event.game === undefined) return [];
  return [event.game];
}

type RowFields = Omit<ProductEventRow, 'userId' | 'occurredAt'>;

function toRow(event: ProductEvent, idOf: (slug: string) => string | undefined): RowFields | null {
  switch (event.kind) {
    case 'PAGE_VIEW':
      return {
        kind: event.kind,
        page: event.page,
        visitStart: event.visitStart,
        origin: event.origin ?? null,
        gameId: event.game === undefined ? null : (idOf(event.game) ?? null),
      };
    case 'LIST_IMPRESSION': {
      const gameIds = event.games.flatMap((slug) => idOf(slug) ?? []);
      return gameIds.length === 0
        ? null
        : {
            kind: event.kind,
            list: event.list,
            mode: event.mode,
            gameIds,
            page: event.page ?? null,
          };
    }
    case 'RECOMMENDATION_CLICK':
      return withGame(idOf(event.game), {
        kind: event.kind,
        list: event.list,
        mode: event.mode,
        position: event.position,
        listPage: event.listPage ?? null,
        page: event.page ?? null,
      });
    case 'WANT_TO_PLAY':
      return withGame(idOf(event.game), {
        kind: event.kind,
        list: event.list ?? null,
        mode: event.mode ?? null,
      });
    case 'EXIT_CLICK':
      return withGame(idOf(event.game), {
        kind: event.kind,
        exit: event.exit,
        store: event.store ?? null,
      });
    case 'HOME_CLICK':
      return { kind: event.kind, homeTarget: event.target };
    case 'TRY_PREVIEW':
      return { kind: event.kind, mode: event.mode, tryGames: event.games, tryTastes: event.tastes };
    case 'TRY_SAVE':
      return { kind: event.kind };
    case 'NOT_INTERESTED':
    case 'PLAYED':
      return withGame(idOf(event.game), {
        kind: event.kind,
        list: event.list,
        mode: event.mode,
        page: event.page ?? null,
      });
    case 'ACTION_UNDONE':
      return withGame(idOf(event.game), {
        kind: event.kind,
        undoneKind: event.action,
        list: event.list,
        mode: event.mode,
        page: event.page ?? null,
      });
  }
}

const withGame = (gameId: string | undefined, fields: RowFields) =>
  gameId === undefined ? null : { ...fields, gameId };
