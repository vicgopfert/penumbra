'use client';

import { RotateCw } from 'lucide-react';
import {
  type DiscoveryMode,
  type PreferenceOptions,
  type Recommendation,
  type RecommendationPreviewInput,
  TRY_CHOICES_MAX,
  TRY_CHOICES_MIN,
} from '@indie/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { LoadingMessage } from '@/components/loading-message';
import { Button } from '@/components/ui/button';
import { CoverRow } from '@/features/games/cover-row';
import { TrackedList } from '@/features/metrics/tracked-list';
import { track } from '@/features/metrics/tracker';
import { ChoiceGroup, TagGroup } from '@/features/onboarding/taste-groups';
import { listKind, listTitle } from '@/features/recommendations/lists';
import { ModeSelector } from '@/features/recommendations/mode-selector';
import { RecommendationCaption } from '@/features/recommendations/recommendation-caption';
import { RecommendationGrid } from '@/features/recommendations/recommendation-grid';
import { ApiRequestError, errorMessage } from '@/lib/api-client';
import { previewRecommendations } from './api';
import {
  countOf,
  EMPTY_SELECTION,
  readStoredSelection,
  storeSelection,
  type TasteGroup,
  type TrySelection,
  toPreviewInput,
} from './choices';
import { GamePicker } from './game-picker';
import { TrySave } from './try-save';

export const TOO_MANY_PREVIEWS = 'Muitas prévias seguidas; espere um minuto e tente de novo.';

const subscribeNever = () => () => {};

// As escolhas guardadas na aba só existem no navegador: o formulário monta lá, já com elas, ao
// voltar do cadastro ou recarregar a página.
export function TryView({ options }: { options: PreferenceOptions }) {
  const inBrowser = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  return inBrowser ? <TryForm options={options} /> : <LoadingMessage />;
}

function TryForm({ options }: { options: PreferenceOptions }) {
  const [selection, setSelection] = useState<TrySelection>(
    () => readStoredSelection() ?? EMPTY_SELECTION,
  );
  // A lista mostrada é a das escolhas enviadas, que também são as salvas.
  const [submitted, setSubmitted] = useState<{
    selection: TrySelection;
    mode: DiscoveryMode;
  } | null>(null);
  const choicesHeading = useRef<HTMLHeadingElement>(null);
  const count = countOf(selection);
  const full = count >= TRY_CHOICES_MAX;

  useEffect(() => storeSelection(selection), [selection]);

  const toggle = (group: TasteGroup, slug: string) =>
    setSelection((previous) => {
      const chosen = previous[group].includes(slug);
      if (!chosen && countOf(previous) >= TRY_CHOICES_MAX) return previous;
      return {
        ...previous,
        [group]: chosen
          ? previous[group].filter((item) => item !== slug)
          : [...previous[group], slug],
      };
    });

  return (
    <div className="space-y-10">
      <section aria-labelledby="try-choices" className="space-y-6">
        <h2 ref={choicesHeading} id="try-choices" tabIndex={-1} className="sr-only">
          Suas escolhas
        </h2>
        <GamePicker
          chosen={selection.games}
          full={full}
          onAdd={({ slug, name }) =>
            setSelection((previous) =>
              countOf(previous) >= TRY_CHOICES_MAX
                ? previous
                : { ...previous, games: [...previous.games, { slug, name }] },
            )
          }
          onRemove={(slug) =>
            setSelection((previous) => ({
              ...previous,
              games: previous.games.filter((game) => game.slug !== slug),
            }))
          }
        />
        <div className="space-y-6">
          <p className="font-medium">Gêneros, temas e etiquetas</p>
          <ChoiceGroup
            legend="Gêneros"
            choices={options.genres}
            selected={selection.genres}
            onToggle={(slug) => toggle('genres', slug)}
          />
          <ChoiceGroup
            legend="Temas"
            choices={options.themes}
            selected={selection.themes}
            onToggle={(slug) => toggle('themes', slug)}
          />
          <TagGroup
            choices={options.tags}
            selected={selection.tags}
            onToggle={(slug) => toggle('tags', slug)}
          />
        </div>
        <div className="sticky bottom-0 space-y-2 border-t bg-background py-3">
          <p aria-live="polite" className="text-sm">
            {count} de {TRY_CHOICES_MAX} {count === 1 ? 'escolhido' : 'escolhidos'} (mínimo{' '}
            {TRY_CHOICES_MIN})
          </p>
          <Button
            type="button"
            disabled={count < TRY_CHOICES_MIN}
            onClick={() => setSubmitted({ selection, mode: submitted?.mode ?? 'BALANCED' })}
          >
            Ver recomendações
          </Button>
        </div>
      </section>
      {submitted && (
        <TryResult
          input={toPreviewInput(submitted.selection, submitted.mode)}
          selection={submitted.selection}
          options={options}
          onModeChange={(mode) => setSubmitted({ ...submitted, mode })}
          onChangeChoices={() => {
            choicesHeading.current?.focus();
            window.scrollTo({ top: 0 });
          }}
        />
      )}
    </div>
  );
}

function TryResult({
  input,
  selection,
  options,
  onModeChange,
  onChangeChoices,
}: {
  input: RecommendationPreviewInput;
  selection: TrySelection;
  options: PreferenceOptions;
  onModeChange: (mode: DiscoveryMode) => void;
  onChangeChoices: () => void;
}) {
  const preview = useQuery({
    queryKey: ['try-preview', input],
    queryFn: () => previewRecommendations(input),
    placeholderData: keepPreviousData,
  });
  const heading = useRef<HTMLHeadingElement>(null);

  // Uma prévia mostrada: o modo e só quantos jogos e gostos, sem quais.
  const shown = preview.isPlaceholderData ? undefined : preview.data;
  useEffect(() => {
    if (!shown) return;
    track({
      kind: 'TRY_PREVIEW',
      mode: shown.mode,
      games: input.games.length,
      tastes: input.genres.length + input.themes.length + input.tags.length,
    });
  }, [shown, input]);

  useEffect(() => heading.current?.focus(), []);

  return (
    <section aria-labelledby="try-result" className="space-y-6">
      <h2 ref={heading} id="try-result" tabIndex={-1} className="title-2 outline-none">
        Para você
      </h2>
      <p className="text-sm text-muted-foreground">
        Com base em: {basisOf(input, selection, options)}.
      </p>
      <ModeSelector mode={input.mode} saving={preview.isFetching} onSelect={onModeChange} />
      {preview.isPending ? (
        <LoadingMessage>Montando a sua lista…</LoadingMessage>
      ) : preview.isError ? (
        <div role="alert" className="space-y-2">
          <p>
            {preview.error instanceof ApiRequestError && preview.error.status === 429
              ? TOO_MANY_PREVIEWS
              : errorMessage(preview.error)}
          </p>
          <Button size="sm" variant="outline" onClick={() => void preview.refetch()}>
            <RotateCw aria-hidden />
            Tentar de novo
          </Button>
        </div>
      ) : (
        <div aria-busy={preview.isPlaceholderData} className="space-y-10">
          <TrackedList
            list="MAIN"
            mode={preview.data.mode}
            page="TRY"
            games={slugsOf(preview.data.main.items)}
          >
            <RecommendationGrid items={preview.data.main.items} />
          </TrackedList>
          {preview.data.shelves.map((shelf) => (
            <section key={shelf.key} aria-label={listTitle(shelf.key, shelf)} className="space-y-3">
              <h3 className="font-medium">{listTitle(shelf.key, shelf)}</h3>
              <TrackedList
                list={listKind(shelf.key)}
                mode={preview.data.mode}
                page="TRY"
                games={slugsOf(shelf.items)}
              >
                <CoverRow items={shelf.items} caption={RecommendationCaption} />
              </TrackedList>
            </section>
          ))}
        </div>
      )}
      <div className="space-y-3 border-t pt-4">
        <TrySave selection={selection} />
        <Button type="button" variant="outline" onClick={onChangeChoices}>
          Mudar escolhas
        </Button>
      </div>
    </section>
  );
}

// Os nomes dos jogos e dos gostos enviados na prévia, na ordem dos grupos.
function basisOf(
  input: RecommendationPreviewInput,
  selection: TrySelection,
  options: PreferenceOptions,
) {
  const nameOf = (group: TasteGroup, slug: string) =>
    options[group].find((option) => option.slug === slug)?.name ?? slug;
  const gameName = (slug: string) =>
    selection.games.find((game) => game.slug === slug)?.name ?? slug;
  return [
    ...input.games.map(gameName),
    ...input.genres.map((slug) => nameOf('genres', slug)),
    ...input.themes.map((slug) => nameOf('themes', slug)),
    ...input.tags.map((slug) => nameOf('tags', slug)),
  ].join(', ');
}

const slugsOf = (items: readonly Recommendation[]) => items.map(({ game }) => game.slug);
