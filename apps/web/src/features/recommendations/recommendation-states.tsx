'use client';

import { RotateCw, UserRoundPen } from 'lucide-react';
import type { DiscoveryMode, Recommendation, RecommendationOverview } from '@indie/contracts';
import Link from 'next/link';
import { LoadingMessage } from '@/components/loading-message';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ONBOARDING_PATH } from '@/features/onboarding/paths';
import { PROFILE_PATH } from '@/features/profile/paths';
import { errorMessage } from '@/lib/api-client';
import type { ModeDial } from './hooks';
import { LightDial } from './light-dial';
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

// Com a lista vazia ou de populares, o modo não muda nada, e trocá-lo pareceria quebrado. O aviso de
// "Salvando…" e "Atualizando…" fica embaixo da trilha do dial, ou sozinho sem ele.
export function ModeControls({
  dial,
  basis,
  updating,
}: {
  dial: ModeDial;
  basis: Basis;
  updating: boolean;
}) {
  const status = (
    <>
      <p aria-live="polite" className="min-h-5 text-[0.8125rem] text-mist">
        {dial.saving ? 'Salvando…' : updating ? 'Atualizando…' : ''}
      </p>
      {dial.error && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(dial.error)}
        </p>
      )}
    </>
  );
  if (basis !== 'profile') return status;
  return (
    <div className="enter-item [--enter-i:1.5]">
      <LightDial dial={dial} status={status} />
    </div>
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

// No perfil, a pessoa vê os gostos e as notas antes de refazer a partida a frio. Um link com a
// forma do botão secundário.
export function ChangeTastesLink() {
  return (
    <Button asChild variant="outline" className="max-md:h-10 max-md:text-sm">
      <Link href={PROFILE_PATH}>
        <UserRoundPen aria-hidden />
        Ver e mudar meus gostos
      </Link>
    </Button>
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
