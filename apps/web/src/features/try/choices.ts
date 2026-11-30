import {
  countTryChoices,
  type DiscoveryMode,
  type RecommendationPreviewInput,
  type TryChoices,
} from '@indie/contracts';
import { z } from 'zod';

// Os jogos guardam o nome para a lista de escolhidos; a API recebe só o slug.
const TrySelectionSchema = z.object({
  games: z.array(z.object({ slug: z.string(), name: z.string() })),
  genres: z.array(z.string()),
  themes: z.array(z.string()),
  tags: z.array(z.string()),
});

export type TrySelection = z.infer<typeof TrySelectionSchema>;

export type TasteGroup = 'genres' | 'themes' | 'tags';

export const EMPTY_SELECTION: TrySelection = { games: [], genres: [], themes: [], tags: [] };

export const toChoices = ({ games, genres, themes, tags }: TrySelection): TryChoices => ({
  games: games.map(({ slug }) => slug),
  genres,
  themes,
  tags,
});

export const toPreviewInput = (
  selection: TrySelection,
  mode: DiscoveryMode,
): RecommendationPreviewInput => ({ ...toChoices(selection), mode });

export const countOf = (selection: TrySelection) => countTryChoices(toChoices(selection));

// Na aba, até o cadastro ou até ela fechar (política de privacidade): o navegador pode recusar o
// armazenamento, e a página continua sem ele.
const STORAGE_KEY = 'penumbra:experimentar';

export function readStoredSelection(): TrySelection | null {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored === null) return null;
    const parsed = TrySelectionSchema.safeParse(JSON.parse(stored));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function storeSelection(selection: TrySelection) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Sem o armazenamento, as escolhas ficam só na página.
  }
}

export function clearStoredSelection() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nada guardado para apagar.
  }
}
