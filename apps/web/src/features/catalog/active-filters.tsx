import { COUNTRY_UNKNOWN, type GameSearchQuery } from '@indie/contracts';
import { X } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { CatalogFilterOptions } from './catalog-filters';
import { CATALOG_PATH, catalogHref } from './search-params';

type ListField = 'platform' | 'genre' | 'theme' | 'tag' | 'country';
type Chip = { key: string; label: string; href: string };

const STATUS_LABELS: Record<string, string> = {
  released: 'Lançados',
  'early-access': 'Acesso antecipado',
  upcoming: 'Em breve',
};
const PORTUGUESE_LABELS: Record<string, string> = {
  yes: 'Com português',
  no: 'Sem português',
  unknown: 'Português não informado',
};

// Um chip por valor marcado, na ordem do painel; cada um leva à mesma URL sem aquele valor, de
// volta à página 1. Montados no servidor, funcionam sem JavaScript.
export function activeFilterChips(query: GameSearchQuery, options: CatalogFilterOptions): Chip[] {
  const first = { ...query, page: 1 };
  const names = (list: { slug: string; name: string }[]) =>
    new Map(list.map(({ slug, name }) => [slug, name]));
  const countryNames = new Map([
    ...options.countries.map(({ code, name }): [string, string] => [code, name]),
    [COUNTRY_UNKNOWN, 'País não informado'],
  ]);
  const listChips = (field: ListField, labels: Map<string, string>) =>
    query[field].map((value) => ({
      key: `${field}:${value}`,
      label: labels.get(value) ?? value,
      href: catalogHref({ ...first, [field]: query[field].filter((item) => item !== value) }),
    }));

  return [
    ...(query.q
      ? [{ key: 'q', label: `“${query.q}”`, href: catalogHref({ ...first, q: undefined }) }]
      : []),
    ...listChips('platform', names(options.platforms)),
    ...listChips('genre', names(options.genres)),
    ...listChips('theme', names(options.themes)),
    ...listChips('tag', names(options.tags)),
    ...(query.status
      ? [
          {
            key: 'status',
            label: STATUS_LABELS[query.status] ?? query.status,
            href: hrefWithout(first, 'status'),
          },
        ]
      : []),
    ...(query.portuguese
      ? [
          {
            key: 'portuguese',
            label: PORTUGUESE_LABELS[query.portuguese] ?? query.portuguese,
            href: hrefWithout(first, 'portuguese'),
          },
        ]
      : []),
    ...listChips('country', countryNames),
  ];
}

function hrefWithout(query: GameSearchQuery, field: 'status' | 'portuguese') {
  const next = { ...query };
  delete next[field];
  return catalogHref(next);
}

export function ActiveFilters({ chips, className }: { chips: Chip[]; className?: string }) {
  if (chips.length === 0) return null;
  return (
    <div
      role="group"
      aria-labelledby="catalog-active-filters"
      className={cn('flex flex-wrap items-center gap-2', className)}
    >
      <span id="catalog-active-filters" className="eyebrow mr-1 max-lg:sr-only">
        Filtros ativos
      </span>
      {chips.map(({ key, label, href }) => (
        <Link
          key={key}
          href={href}
          aria-label={`Remover filtro: ${label}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-lume-tint pr-1.5 pl-3.5 text-[0.8125rem] font-semibold text-lume-bright shadow-[inset_0_0_0_1px_rgb(255_181_71/0.45)] transition-shadow duration-100 hover:shadow-[inset_0_0_0_1px_var(--color-lume)]"
        >
          {label}
          <span className="grid size-5 place-items-center rounded-full bg-lume/16">
            <X aria-hidden className="size-3.5" strokeWidth={2.25} />
          </span>
        </Link>
      ))}
      <ClearFilters size="small" />
    </div>
  );
}

// "Limpar filtros" é sempre botão com X (na barra, no pé dos filtros e sem resultados), nunca link
// sublinhado.
export function ClearFilters({ size = 'default' }: { size?: 'default' | 'small' }) {
  return (
    <Link
      href={CATALOG_PATH}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold transition-colors duration-160',
        size === 'small'
          ? 'h-8 px-3 text-[0.8125rem] text-mist hover:bg-umbra-800 hover:text-light'
          : 'h-11 bg-umbra-800 px-4.5 text-[0.9375rem] text-light shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-umbra-700',
      )}
    >
      <X aria-hidden className={size === 'small' ? 'size-3.5' : 'size-4'} strokeWidth={2.25} />
      Limpar filtros
    </Link>
  );
}
