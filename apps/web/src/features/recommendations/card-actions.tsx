'use client';

import type {
  CardAction,
  DiscoveryMode,
  GameSummary,
  ProductPage,
  RecommendationListKind,
} from '@indie/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useRef,
} from 'react';
import { clearAccount } from '@/features/auth/hooks';
import { applyLibraryAction, type LibraryAction } from '@/features/library/api';
import { LIBRARY_QUERY_KEY } from '@/features/library/hooks';
import { track } from '@/features/metrics/tracker';
import { errorMessage, isUnauthorized } from '@/lib/api-client';
import { RECOMMENDATIONS_QUERY_KEY } from './hooks';

// As ações no card das recomendações (B-107). O que foi feito em cada jogo fica no cache, fora da
// lista: todas as vezes que o jogo aparece na página mostram o painel, e o "Desfazer" de qualquer
// uma volta todas. O painel vale para a lista lida antes da ação; a carga seguinte já vem sem o
// jogo, e um jogo que voltar a ela (ao mostrar de novo, no perfil) volta como card.
const CARD_ACTIONS_KEY = ['card-actions'] as const;

export interface CardActionDone {
  action: CardAction;
  completed: boolean;
  at: number;
}

type DoneByGame = Readonly<Record<string, CardActionDone>>;

const NOTHING_DONE: DoneByGame = {};

// Sem consulta: o cache só guarda o que a página escreve, e sai junto com a conta (clearAccount).
function useDoneByGame() {
  return useQuery({
    queryKey: CARD_ACTIONS_KEY,
    queryFn: () => NOTHING_DONE,
    initialData: NOTHING_DONE,
    enabled: false,
    staleTime: Infinity,
    gcTime: Infinity,
  }).data;
}

// A lista mostrada: a data em que ela chegou, o modo e a página do site, para as métricas.
interface CardActionsScopeValue {
  since: number;
  mode: DiscoveryMode;
  page: ProductPage;
}

const Scope = createContext<CardActionsScopeValue | null>(null);

export function CardActionsScope({
  since,
  mode,
  page,
  children,
}: CardActionsScopeValue & { children: ReactNode }) {
  return <Scope value={{ since, mode, page }}>{children}</Scope>;
}

export type CardActionRequest =
  | { action: 'WANT_TO_PLAY' }
  | { action: 'NOT_INTERESTED' }
  | { action: 'PLAYED'; score: number; completed: boolean };

type Change = { undo: false; request: CardActionRequest } | { undo: true; done: CardActionDone };

// O jogo recomendado está fora da biblioteca; desfazer o leva de volta a esse estado.
const OUTSIDE = { rating: null, lists: [] };

function stepsOf(change: Change): LibraryAction[] {
  if (change.undo) {
    const { action, completed } = change.done;
    if (action === 'WANT_TO_PLAY') return [{ kind: 'remove', list: 'WANT_TO_PLAY' }];
    if (action === 'NOT_INTERESTED') return [{ kind: 'remove', list: 'DISMISSED' }];
    const unrate: LibraryAction = { kind: 'unrate' };
    return completed ? [unrate, { kind: 'remove', list: 'COMPLETED' }] : [unrate];
  }
  const { request } = change;
  if (request.action === 'WANT_TO_PLAY') return [{ kind: 'add', list: 'WANT_TO_PLAY' }];
  if (request.action === 'NOT_INTERESTED') return [{ kind: 'add', list: 'DISMISSED' }];
  const rate: LibraryAction = { kind: 'rate', score: request.score };
  return request.completed ? [rate, { kind: 'add', list: 'COMPLETED' }] : [rate];
}

async function apply(slug: string, change: Change) {
  for (const step of stepsOf(change)) await applyLibraryAction(slug, step, OUTSIDE);
}

// As ações de um jogo numa das vezes em que ele aparece. done só existe com a lista lida antes da
// ação. O foco vai ao "Desfazer" da vez que agiu e, desfeita a ação, volta ao botão que a abriu.
// home: para onde o foco volta quando o "Desfazer" é de uma vez que não abriu a ação. O jogo vai
// junto da mudança, porque o palco troca de jogo.
export function useCardActions(
  game: GameSummary,
  list: RecommendationListKind,
  home?: RefObject<HTMLElement | null>,
) {
  const scope = useContext(Scope);
  const queryClient = useQueryClient();
  const doneByGame = useDoneByGame();
  const stored = doneByGame[game.slug];
  const done = scope && stored && stored.at > scope.since ? stored : null;
  const opener = useRef<HTMLElement | null>(null);
  const undoButton = useRef<HTMLButtonElement | null>(null);
  const pendingFocus = useRef<'undo' | 'opener' | null>(null);

  const mutation = useMutation({
    mutationFn: ({ slug, change }: { slug: string; change: Change }) => apply(slug, change),
    onSuccess: (_, { slug, change }) => {
      queryClient.setQueryData<DoneByGame>(CARD_ACTIONS_KEY, (current = NOTHING_DONE) => {
        const rest = Object.fromEntries(Object.entries(current).filter(([key]) => key !== slug));
        if (change.undo) return rest;
        const { request } = change;
        const completed = request.action === 'PLAYED' && request.completed;
        return { ...rest, [slug]: { action: request.action, completed, at: Date.now() } };
      });
      // Marcadas como velhas, sem recarregar: a lista na tela fica com o painel até a próxima carga.
      void queryClient.invalidateQueries({
        queryKey: RECOMMENDATIONS_QUERY_KEY,
        refetchType: 'none',
      });
      void queryClient.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY });
      if (scope) trackChange(slug, list, scope, change);
    },
    onError: (error) => {
      if (isUnauthorized(error)) clearAccount(queryClient);
    },
  });

  useEffect(() => {
    const target = pendingFocus.current;
    if (target === 'undo' && done) undoButton.current?.focus();
    else if (target === 'opener' && !done) (opener.current ?? home?.current)?.focus();
    else return;
    pendingFocus.current = null;
  }, [done, home]);

  return {
    enabled: scope !== null,
    done,
    saving: mutation.isPending,
    error: mutation.isError ? errorMessage(mutation.error) : null,
    undoRef: (button: HTMLButtonElement | null) => {
      undoButton.current = button;
    },
    perform: (
      request: CardActionRequest,
      from: HTMLElement | null,
      options?: { onSuccess?: () => void },
    ) => {
      opener.current = from;
      pendingFocus.current = 'undo';
      mutation.mutate({ slug: game.slug, change: { undo: false, request } }, options);
    },
    undo: () => {
      if (!done) return;
      pendingFocus.current = 'opener';
      mutation.mutate({ slug: game.slug, change: { undo: true, done } });
    },
    focusUndo: () => undoButton.current?.focus(),
    // A ação foi pedida e o foco ainda não foi ao "Desfazer" (gravando, ou falhou).
    awaitingFocus: () => pendingFocus.current === 'undo',
    focusOpener: () => (opener.current ?? home?.current)?.focus(),
  };
}

export type CardActions = ReturnType<typeof useCardActions>;

// O "Quero jogar" do card é o mesmo evento da ficha, com a lista e o modo; a nota do "Já joguei"
// não vai no evento.
function trackChange(
  game: string,
  list: RecommendationListKind,
  { mode, page }: CardActionsScopeValue,
  change: Change,
) {
  if (change.undo) {
    track({ kind: 'ACTION_UNDONE', game, action: change.done.action, list, mode, page });
    return;
  }
  const { action } = change.request;
  if (action === 'WANT_TO_PLAY') track({ kind: 'WANT_TO_PLAY', game, list, mode });
  else if (action === 'PLAYED') track({ kind: 'PLAYED', game, list, mode, page });
  else track({ kind: 'NOT_INTERESTED', game, list, mode, page });
}
