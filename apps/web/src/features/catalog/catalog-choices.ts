import type { GameSearchQuery } from '@indie/contracts';

// O formulário dos filtros, o painel dele no celular e o menu de ordenação: a busca do topo e a
// ordenação ficam fora do <form> e se ligam a ele pelo atributo form.
export const CATALOG_FORM_ID = 'catalog-filters';
export const CATALOG_PANEL_ID = 'catalog-filters-panel';
export const CATALOG_SORT_ID = 'catalog-sort';

export type Choice = { value: string; label: string };

export const STATUS_CHOICES: Choice[] = [
  { value: '', label: 'Todas' },
  { value: 'released', label: 'Lançados' },
  { value: 'early-access', label: 'Acesso antecipado' },
  { value: 'upcoming', label: 'Em breve' },
];

export const PORTUGUESE_CHOICES: Choice[] = [
  { value: '', label: 'Qualquer' },
  { value: 'yes', label: 'Com português' },
  { value: 'no', label: 'Sem português' },
  { value: 'unknown', label: 'Não informado' },
];

export const SORT_CHOICES: Choice[] = [
  { value: 'popular', label: 'Mais populares' },
  { value: 'newest', label: 'Mais recentes' },
  { value: 'name', label: 'Nome' },
];

// Quantos valores estão marcados no painel de filtros (a busca e a ordem ficam fora).
export const markedCount = (query: GameSearchQuery) =>
  query.platform.length +
  query.genre.length +
  query.theme.length +
  query.tag.length +
  query.country.length +
  (query.status ? 1 : 0) +
  (query.portuguese ? 1 : 0);

export const markedLabel = (count: number) => (count === 1 ? '1 marcado' : `${count} marcados`);
