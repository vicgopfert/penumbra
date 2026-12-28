import type { DiscoveryMode } from '@indie/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clearAccount, SESSION_QUERY_KEY } from '@/features/auth/hooks';
import { isUnauthorized } from '@/lib/api-client';
import { getRecommendationOverview, getRecommendationPage, saveDiscoveryMode } from './api';

// A ficha do jogo invalida esta chave, que cobre a visão geral e o "ver mais": o que o jogador
// muda lá vale nas próximas listas. As ações no card (B-107) a marcam como velha sem recarregar, e
// a volta à aba também não recarrega: o painel com o "Desfazer" fica até a próxima carga da página.
export const RECOMMENDATIONS_QUERY_KEY = ['recommendations'] as const;

export function useRecommendationOverview(mode: DiscoveryMode, enabled = true) {
  return useQuery({
    queryKey: [...RECOMMENDATIONS_QUERY_KEY, 'overview', mode],
    queryFn: () => getRecommendationOverview(mode),
    // Ao trocar o modo, a lista anterior fica na tela até a nova chegar.
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    enabled,
  });
}

// Ao trocar de página ou de modo, a anterior fica na tela até a nova chegar.
export function useRecommendationPage(key: string, mode: DiscoveryMode, page: number) {
  return useQuery({
    queryKey: [...RECOMMENDATIONS_QUERY_KEY, 'list', key, mode, page],
    queryFn: () => getRecommendationPage(key, mode, page),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
}

// O modo da lista é o da sessão: gravado o modo, a lista do modo novo é pedida em seguida.
export function useSaveDiscoveryMode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveDiscoveryMode,
    onSuccess: (user) => queryClient.setQueryData(SESSION_QUERY_KEY, user),
    onError: (error) => {
      if (isUnauthorized(error)) clearAccount(queryClient);
    },
  });
}

// O estado do dial e da luz da página (B-140): a placa, o eclipse e a luz vão ao modo escolhido no
// clique e voltam ao gravado se a gravação falhar; os botões pressionados e as listas seguem o
// modo gravado.
export function useModeDial(mode: DiscoveryMode, onSaved?: () => void) {
  const save = useSaveDiscoveryMode();
  return {
    mode,
    shown: save.isPending ? save.variables : mode,
    saving: save.isPending,
    error: save.isError ? save.error : null,
    onSelect: (next: DiscoveryMode) => save.mutate(next, { onSuccess: () => onSaved?.() }),
  };
}

export type ModeDial = ReturnType<typeof useModeDial>;
