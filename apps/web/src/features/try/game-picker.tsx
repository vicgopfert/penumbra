'use client';

import { GAMES_SEARCH_MAX_LENGTH, type GameSummary } from '@indie/contracts';
import { useQuery } from '@tanstack/react-query';
import { type FormEvent, useId, useState } from 'react';
import { LoadingMessage } from '@/components/loading-message';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api-client';
import { searchTryGames } from './api';
import type { TrySelection } from './choices';

type ChosenGame = TrySelection['games'][number];

// A busca do catálogo, pelo navegador, só quando a pessoa pede: a API pode estar acordando.
export function GamePicker({
  chosen,
  full,
  onAdd,
  onRemove,
}: {
  chosen: readonly ChosenGame[];
  full: boolean;
  onAdd: (game: GameSummary) => void;
  onRemove: (slug: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const [term, setTerm] = useState('');
  const inputId = useId();
  const results = useQuery({
    queryKey: ['try-games', term],
    queryFn: () => searchTryGames(term),
    enabled: term !== '',
  });
  const chosenSlugs = new Set(chosen.map(({ slug }) => slug));

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    setTerm(draft.trim());
  };

  return (
    <fieldset className="space-y-3">
      <legend className="font-medium">Jogos de que você gosta</legend>
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Jogos escolhidos">
          {chosen.map(({ slug, name }) => (
            <li key={slug}>
              <Button type="button" size="sm" variant="outline" onClick={() => onRemove(slug)}>
                {name} <span aria-hidden="true">×</span>
                <span className="sr-only">(remover)</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={onSearch} role="search" className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <label htmlFor={inputId} className="block text-xs text-muted-foreground">
            Buscar um jogo
          </label>
          <input
            id={inputId}
            type="search"
            value={draft}
            maxLength={GAMES_SEARCH_MAX_LENGTH}
            onChange={(event) => setDraft(event.target.value)}
            className="h-8 w-56 max-w-full rounded-md border border-input bg-transparent px-2 text-sm"
          />
        </div>
        <Button type="submit" size="sm" variant="outline">
          Buscar
        </Button>
      </form>
      {term !== '' &&
        (results.isPending ? (
          <LoadingMessage>Buscando…</LoadingMessage>
        ) : results.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(results.error)}
          </p>
        ) : results.data.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum jogo com esse nome no catálogo.</p>
        ) : (
          <ul className="space-y-1" aria-label="Resultados da busca">
            {results.data.items.map((game) => (
              <li key={game.slug} className="flex items-center justify-between gap-2 text-sm">
                <span>{game.name}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={full || chosenSlugs.has(game.slug)}
                  onClick={() => onAdd(game)}
                >
                  {chosenSlugs.has(game.slug) ? 'Escolhido' : 'Escolher'}
                  <span className="sr-only">: {game.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        ))}
    </fieldset>
  );
}
