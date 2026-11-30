'use client';

import type { FeatureOption } from '@indie/contracts';
import { type ReactNode, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { normalized } from '@/features/catalog/choice-list';

// Os grupos de gêneros, temas e etiquetas da partida a frio e do "experimentar" (B-105).

export const TAGS_INITIAL = 24;

export function ChoiceGroup({
  legend,
  description,
  choices,
  selected,
  onToggle,
  children,
}: {
  legend: string;
  description?: string;
  choices: FeatureOption[];
  selected: string[];
  onToggle: (slug: string) => void;
  children?: ReactNode;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-medium">{legend}</legend>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      {children}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3 lg:grid-cols-4">
        {choices.map(({ slug, name }) => (
          <label key={slug} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={selected.includes(slug)}
              onChange={() => onToggle(slug)}
            />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// De início, as mais frequentes no catálogo e as já escolhidas; a busca procura em todas, também
// pelos nomes de antes.
export function TagGroup({
  choices,
  selected,
  onToggle,
}: {
  choices: FeatureOption[];
  selected: string[];
  onToggle: (slug: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const searchId = useId();
  const term = normalized(search.trim());

  const frequent = new Set(
    [...choices]
      .sort((a, b) => b.gameCount - a.gameCount || a.name.localeCompare(b.name, 'pt-BR'))
      .slice(0, TAGS_INITIAL)
      .map(({ slug }) => slug),
  );
  const shown =
    term !== ''
      ? choices.filter(({ name, aliases = [] }) =>
          [name, ...aliases].some((label) => normalized(label).includes(term)),
        )
      : showAll
        ? choices
        : choices.filter(({ slug }) => frequent.has(slug) || selected.includes(slug));

  return (
    <ChoiceGroup
      legend="Etiquetas da comunidade Steam"
      description="Descrevem o jogo de um jeito mais específico, como Roguelike ou Aconchegante."
      choices={shown}
      selected={selected}
      onToggle={onToggle}
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor={searchId} className="block text-xs text-muted-foreground">
            Buscar etiqueta
          </label>
          <input
            id={searchId}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-8 w-56 max-w-full rounded-md border border-input bg-transparent px-2 text-sm"
          />
        </div>
        {!showAll && term === '' && (
          <Button type="button" size="sm" variant="outline" onClick={() => setShowAll(true)}>
            Ver todas ({choices.length})
          </Button>
        )}
      </div>
      {term !== '' && shown.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma etiqueta com esse nome.</p>
      )}
    </ChoiceGroup>
  );
}
