'use client';

import { ArrowRight, Info, RotateCw, UserRoundPen } from 'lucide-react';
import type { DiscoveryMode, Recommendation, RecommendationOverview } from '@indie/contracts';
import Link from 'next/link';
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { LoadingMessage } from '@/components/loading-message';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ONBOARDING_PATH } from '@/features/onboarding/paths';
import { PROFILE_PATH } from '@/features/profile/paths';
import { errorMessage } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type { ModeDial } from './hooks';
import { LightDial, ModeBar } from './light-dial';
import { lowKnownEffect } from './modes';

type Basis = RecommendationOverview['basis'];

export const RECOMMENDATIONS_INVITE = 'para ver suas recomendações.';

export const NO_MAIN_ITEMS = 'Não há jogos novos para recomendar com o seu perfil.';

export function RecommendationsLoading() {
  return <LoadingMessage>Carregando suas recomendações…</LoadingMessage>;
}

// Na página de recomendações, os esqueletos têm a altura do dial e de duas fileiras, para a página
// não pular quando a lista chega. A frase de carregamento vai para o leitor de tela; a de espera
// longa (B-102) aparece acima deles, e antes dela o parágrafo vazio não ocupa altura.
export function RecommendationsSkeleton() {
  return (
    <div className="flex flex-col">
      <p role="status" className="sr-only">
        Carregando suas recomendações…
      </p>
      <LoadingMessage />
      <div aria-hidden="true" className="flex flex-col gap-10">
        <Skeleton className="h-61 rounded-3xl md:h-72.5 md:rounded-[28px] xl:h-[161px]" />
        {[0, 1].map((row) => (
          <div key={row} className="flex flex-col gap-4">
            <Skeleton className="h-7 w-45 rounded-lg" />
            <div className="flex gap-3 overflow-hidden md:gap-4 xl:grid xl:max-w-[105rem] xl:grid-cols-6 xl:gap-5">
              {Array.from({ length: 6 }, (_, cover) => (
                <Skeleton
                  key={cover}
                  className="aspect-264/374 w-33 shrink-0 rounded-md md:w-37.5 xl:w-auto"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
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
  slim = false,
}: {
  dial: ModeDial;
  basis: Basis;
  updating: boolean;
  slim?: boolean;
}) {
  const status = (
    <>
      <p aria-live="polite" className={cn('text-[0.8125rem] text-mist', !slim && 'min-h-5')}>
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
  return <DialWithBar dial={dial} status={status} slim={slim} />;
}

// A barra do modo só entra no DOM quando o dial passou para cima do cabeçalho, ao rolar.
function DialWithBar({ dial, status, slim }: { dial: ModeDial; status: ReactNode; slim: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const scrolledPast = useScrolledPast(ref);
  return (
    <>
      <div ref={ref} className="enter-item [--enter-i:1.5]">
        <LightDial dial={dial} status={status} slim={slim} />
      </div>
      {scrolledPast && <ModeBar dial={dial} />}
    </>
  );
}

// A altura do cabeçalho fixo, que cobre o topo da tela.
const HEADER_HEIGHT = 64;

function useScrolledPast(ref: RefObject<HTMLElement | null>) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const target = ref.current;
    if (!target || typeof IntersectionObserver !== 'function') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setPast(!entry.isIntersecting && entry.boundingClientRect.top < HEADER_HEIGHT);
      },
      { rootMargin: `-${HEADER_HEIGHT}px 0px 0px 0px` },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [ref]);
  return past;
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

// Na página de recomendações: o eclipse luar com a borda da luz e o convite para a partida a frio.
export function EmptyProfilePanel() {
  return (
    <section className="mt-4 flex flex-col items-center gap-5 rounded-[28px] bg-umbra-850 px-6 py-12 text-center md:mt-6 md:px-10 md:py-14 xl:mt-10">
      <svg viewBox="0 0 64 64" aria-hidden="true" className="size-24 md:size-30">
        <circle cx="32" cy="32" r="31" fill="none" className="stroke-moon" strokeOpacity={0.25} />
        <circle cx="32" cy="32" r="20" className="fill-moon" fillOpacity={0.9} />
        <circle cx="34" cy="30" r="19.5" className="fill-umbra-850" />
      </svg>
      <p className="max-w-[24ch] font-display text-2xl leading-tight font-semibold md:text-[1.75rem]">
        Conte do que você gosta para receber recomendações.
      </p>
      <Button asChild size="lg">
        <Link href={ONBOARDING_PATH}>
          Escolher meus gostos
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </section>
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
// banner põe a frase dos populares numa faixa de informação âmbar e a do Fora do óbvio numa faixa
// luar, com o eclipse em anel (páginas de recomendações).
export function BasisNote({
  basis,
  mode,
  cards,
  banner = false,
}: {
  basis: Basis;
  mode: DiscoveryMode;
  cards?: readonly Recommendation[];
  banner?: boolean;
}) {
  if (basis === 'popular' && !banner) {
    return (
      <p>
        Suas notas ainda não mostram do que você gosta; estes são jogos populares. Dê 4 ou 5 aos que
        você curtir.
      </p>
    );
  }
  if (basis === 'popular') {
    return (
      <div
        role="note"
        className="flex gap-3.5 rounded-2xl bg-lume-tint px-5 py-4 text-[0.9375rem] leading-normal shadow-[inset_0_0_0_1px_rgb(255_181_71/0.25)]"
      >
        <Info aria-hidden strokeWidth={1.5} className="mt-0.5 size-5 shrink-0 text-lume" />
        <p>
          Suas notas ainda não mostram do que você gosta; estes são jogos populares. Dê 4 ou 5 aos
          que você curtir.
        </p>
      </div>
    );
  }
  if (cards?.length && basis === 'profile' && mode === 'DISCOVERY') {
    const marked = cards.filter(({ lowKnown }) => lowKnown).length;
    const gems = cards.filter(({ gem }) => gem).length;
    if (!banner) return <p className="text-sm">{lowKnownEffect(marked, cards.length, gems)}</p>;
    return (
      <div
        role="note"
        className="flex items-center gap-3.5 rounded-2xl bg-moon-tint px-5 py-4 text-[0.9375rem] leading-normal text-[#e4e6ff] shadow-[inset_0_0_0_1px_rgb(169_177_255/0.25)]"
      >
        <svg viewBox="0 0 64 64" aria-hidden="true" className="size-5.5 shrink-0">
          <circle cx="32" cy="32" r="20" className="fill-moon" />
          <circle cx="36" cy="28" r="19" className="fill-umbra-850" />
        </svg>
        <p>{lowKnownEffect(marked, cards.length, gems)}</p>
      </div>
    );
  }
  return null;
}
