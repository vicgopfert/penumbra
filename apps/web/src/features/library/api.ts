import {
  type GameLibraryState,
  GameLibraryStateSchema,
  GameListsSchema,
  LibrarySchema,
  LIST_PARAMS,
  type ListType,
  RatingSchema,
} from '@indie/contracts';
import { apiFetch } from '@/lib/api-client';

// Na URL a lista vai em minúsculas (favorite, completed, want-to-play).
const LIST_PATHS = Object.fromEntries(
  Object.entries(LIST_PARAMS).map(([param, list]) => [list, param]),
) as Record<ListType, keyof typeof LIST_PARAMS>;

const game = (slug: string) => encodeURIComponent(slug);

export const getLibrary = () => apiFetch('/me/library', { schema: LibrarySchema });

export const getGameLibrary = (slug: string) =>
  apiFetch(`/me/library/${game(slug)}`, { schema: GameLibraryStateSchema });

export type LibraryAction =
  | { kind: 'rate'; score: number }
  | { kind: 'unrate' }
  | { kind: 'add'; list: ListType }
  | { kind: 'remove'; list: ListType };

// Devolve o estado do jogo depois da ação, a partir do que a API respondeu.
export async function applyLibraryAction(
  slug: string,
  action: LibraryAction,
  current: GameLibraryState,
): Promise<GameLibraryState> {
  switch (action.kind) {
    case 'rate': {
      const rating = await apiFetch(`/me/ratings/${game(slug)}`, {
        method: 'PUT',
        body: { score: action.score },
        schema: RatingSchema,
      });
      return { rating, lists: current.lists.filter((list) => list !== 'DISMISSED') };
    }
    case 'unrate':
      await apiFetch(`/me/ratings/${game(slug)}`, { method: 'DELETE' });
      return { ...current, rating: null };
    // As listas certas vêm na resposta; ocultar (B-107) tira também a nota.
    case 'add': {
      const { lists } = await apiFetch(`/me/lists/${LIST_PATHS[action.list]}/${game(slug)}`, {
        method: 'PUT',
        schema: GameListsSchema,
      });
      return { rating: action.list === 'DISMISSED' ? null : current.rating, lists };
    }
    case 'remove':
      await apiFetch(`/me/lists/${LIST_PATHS[action.list]}/${game(slug)}`, { method: 'DELETE' });
      return { ...current, lists: current.lists.filter((list) => list !== action.list) };
  }
}
