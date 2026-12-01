'use client';

import { RotateCw } from 'lucide-react';
import type { DiscoveryMode, Recommendation, RecommendationOverview } from '@indie/contracts';
import Link from 'next/link';
import { LoadingMessage } from '@/components/loading-message';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ONBOARDING_PATH } from '@/features/onboarding/paths';
import { PROFILE_PATH } from '@/features/profile/paths';
import { errorMessage } from '@/lib/api-client';
import { useSaveDiscoveryMode } from './hooks';
import { ModeSelector } from './mode-selector';
import { lowKnownEffect } from './modes';

type Basis = RecommendationOverview['basis'];

export const RECOMMENDATIONS_INVITE = 'para ver suas recomendações.';

export const NO_MAIN_ITEMS = 'Não há jogos novos para recomendar com o seu perfil.';

export function RecommendationsLoading() {
  return <LoadingMessage>Carregando suas recomendações…</LoadingMessage>;
}

export function RecommendationsError({
  error,
  retrying,
  onRetry,
}: {
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Não foi possível carregar as recomendações</AlertTitle>
      <AlertDescription>
        <p>{errorMessage(error)}</p>
        <Button size="sm" variant="outline" disabled={retrying} onClick={onRetry}>
          <RotateCw aria-hidden />
          Tentar de novo
        </Button>
      </AlertDescription>
    </Alert>
  );
}

// Com a lista vazia ou de populares, o modo não muda nada, e trocá-lo pareceria quebrado.
export function ModeControls({
  mode,
  basis,
  updating,
  onSaved,
}: {
  mode: DiscoveryMode;
  basis: Basis;
  updating: boolean;
  onSaved?: () => void;
}) {
  const saveMode = useSaveDiscoveryMode();
  return (
    <>
      {basis === 'profile' && (
        <ModeSelector
          mode={mode}
          saving={saveMode.isPending}
          onSelect={(next) => saveMode.mutate(next, { onSuccess: () => onSaved?.() })}
        />
      )}
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {saveMode.isPending ? 'Salvando…' : updating ? 'Atualizando…' : ''}
      </p>
      {saveMode.isError && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(saveMode.error)}
        </p>
      )}
    </>
  );
}

export function EmptyProfile() {
  return (
    <p>
      Conte do que você gosta para receber recomendações.{' '}
      <Link href={ONBOARDING_PATH} className="underline">
        Escolher meus gostos
      </Link>
    </p>
  );
}

// No perfil, a pessoa vê os gostos e as notas antes de refazer a partida a frio.
export function ChangeTastesLink() {
  return (
    <p className="text-sm">
      <Link href={PROFILE_PATH} className="underline">
        Ver e mudar meus gostos
      </Link>
    </p>
  );
}

// O efeito do Fora do óbvio explica o selo dos cartões, então só vai onde há cartões: no "ver
// mais", que passa os itens da página.
export function BasisNote({
  basis,
  mode,
  cards,
}: {
  basis: Basis;
  mode: DiscoveryMode;
  cards?: readonly Recommendation[];
}) {
  if (basis === 'popular') {
    return (
      <p>
        Suas notas ainda não mostram do que você gosta; estes são jogos populares. Dê 4 ou 5 aos que
        você curtir.
      </p>
    );
  }
  if (cards?.length && basis === 'profile' && mode === 'DISCOVERY') {
    const marked = cards.filter(({ lowKnown }) => lowKnown).length;
    return <p className="text-sm">{lowKnownEffect(marked, cards.length)}</p>;
  }
  return null;
}
