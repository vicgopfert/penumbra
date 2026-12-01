'use client';

import { RotateCw } from 'lucide-react';
import { LoadingMessage } from '@/components/loading-message';
import {
  PREFERENCES_MIN,
  type PreferenceOptions,
  type Preferences,
  PreferencesInputSchema,
} from '@indie/contracts';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api-client';
import { usePreferenceOptions, usePreferences, useSavePreferences } from './hooks';
import { ChoiceGroup, TagGroup } from './taste-groups';

type Group = keyof PreferenceOptions;
type Selection = Record<Group, string[]>;

export function PreferencesStep({ next, onSaved }: { next: string; onSaved: () => void }) {
  const options = usePreferenceOptions();
  const current = usePreferences();

  if (options.isPending || current.isPending) {
    return <LoadingMessage>Carregando as opções…</LoadingMessage>;
  }
  if (options.isError || current.isError) {
    return (
      <div role="alert" className="space-y-2">
        <p>{errorMessage(options.error ?? current.error)}</p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void Promise.all([options.refetch(), current.refetch()])}
        >
          <RotateCw aria-hidden />
          Tentar de novo
        </Button>
      </div>
    );
  }

  return (
    <PreferencesForm options={options.data} initial={current.data} next={next} onSaved={onSaved} />
  );
}

const slugsOf = (preferences: Preferences): Selection => ({
  genres: preferences.genres.map(({ slug }) => slug),
  themes: preferences.themes.map(({ slug }) => slug),
  tags: preferences.tags.map(({ slug }) => slug),
});

function PreferencesForm({
  options,
  initial,
  next,
  onSaved,
}: {
  options: PreferenceOptions;
  initial: Preferences;
  next: string;
  onSaved: () => void;
}) {
  const [selection, setSelection] = useState<Selection>(() => slugsOf(initial));
  const [invalid, setInvalid] = useState<string | null>(null);
  const save = useSavePreferences();
  const count = selection.genres.length + selection.themes.length + selection.tags.length;

  // O aviso do envio anterior sai quando a escolha muda.
  const toggle = (group: Group, slug: string) => {
    setInvalid(null);
    setSelection((previous) => ({
      ...previous,
      [group]: previous[group].includes(slug)
        ? previous[group].filter((chosen) => chosen !== slug)
        : [...previous[group], slug],
    }));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = PreferencesInputSchema.safeParse(selection);
    if (!parsed.success) {
      setInvalid(parsed.error.issues[0]!.message);
      return;
    }
    setInvalid(null);
    save.mutate(parsed.data, { onSuccess: onSaved });
  };

  const error = invalid ?? (save.isError ? errorMessage(save.error) : null);

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <p>
        Escolha pelo menos {PREFERENCES_MIN} gêneros, temas ou etiquetas. Eles dão a partida nas
        suas recomendações, e você pode mudá-los quando quiser.
      </p>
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
      <div className="sticky bottom-0 space-y-2 border-t bg-background py-3">
        <p aria-live="polite" className="text-sm">
          {count} {count === 1 ? 'escolhido' : 'escolhidos'} (mínimo {PREFERENCES_MIN})
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Salvando…' : 'Continuar'}
          </Button>
          <Link href={next} className="text-sm underline">
            Agora não
          </Link>
        </div>
      </div>
    </form>
  );
}
