import {
  GamePageSchema,
  PreferenceOptionsSchema,
  type RecommendationPreviewInput,
  RecommendationOverviewSchema,
  type TryChoices,
} from '@indie/contracts';
import { PUBLIC_CACHE, serverWait } from '@/config/public-cache';
import { apiFetch } from '@/lib/api-client';

export const TRY_SEARCH_SIZE = 8;

// As opções de gostos são dados do catálogo: lidas no servidor, do cache, como as do catálogo.
export const getTryOptions = () =>
  apiFetch('/preferences/options', {
    schema: PreferenceOptionsSchema,
    cache: PUBLIC_CACHE.catalogOptions,
    signal: serverWait(),
  });

export const getTryOptionsOrNull = () => getTryOptions().catch(() => null);

export const searchTryGames = (term: string) =>
  apiFetch(`/games?q=${encodeURIComponent(term)}&pageSize=${TRY_SEARCH_SIZE}`, {
    schema: GamePageSchema,
  });

export const previewRecommendations = (input: RecommendationPreviewInput) =>
  apiFetch('/recommendations/preview', {
    method: 'POST',
    body: input,
    schema: RecommendationOverviewSchema,
  });

export const saveTryChoices = (choices: TryChoices) =>
  apiFetch('/me/onboarding/choices', { method: 'PUT', body: choices });
