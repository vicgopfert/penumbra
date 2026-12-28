'use client';

import type { User } from '@indie/contracts';
import Link from 'next/link';
import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { PRIVACY_PATH } from '@/features/legal/paths';
import {
  consentOutdated,
  USAGE_METRICS_ANCHOR,
  USAGE_METRICS_CHANGE,
  USAGE_METRICS_LABEL,
  UsageMetricsDescription,
} from '@/features/metrics/consent';
import { useUsageMetricsConsent } from '@/features/metrics/hooks';
import { errorMessage } from '@/lib/api-client';

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeZone: 'America/Sao_Paulo',
});

// settled: o resto do perfil já carregou, e a seção não muda mais de lugar.
export function UsageMetricsSection({ user, settled = true }: { user: User; settled?: boolean }) {
  const id = useId();
  const consent = useUsageMetricsConsent();
  const section = useRef<HTMLElement>(null);
  const checkbox = useRef<HTMLInputElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const arrived = useRef(false);
  const focusAfterAnswer = useRef(false);
  // A resposta da API vale até a sessão do perfil chegar com a mudança.
  const current = consent.data ?? user;
  const consentAt = current.usageMetricsConsentAt;
  const granted = consentAt !== null;
  const outdated = consentOutdated(current);

  // O aviso das outras páginas traz até aqui, depois que o perfil acima da seção carrega.
  useEffect(() => {
    if (!settled || arrived.current || window.location.hash !== `#${USAGE_METRICS_ANCHOR}`) return;
    arrived.current = true;
    (question.current ?? section.current)?.scrollIntoView({ block: 'center' });
    question.current?.focus({ preventScroll: true });
  }, [settled]);

  // Respondida a pergunta, ela some, e o foco vai à caixa da permissão quando ela volta a valer.
  useEffect(() => {
    if (consent.isPending || !focusAfterAnswer.current) return;
    focusAfterAnswer.current = false;
    checkbox.current?.focus();
  }, [consent.isPending, consent.status]);

  const answer = (accept: boolean) => {
    focusAfterAnswer.current = true;
    consent.mutate(accept);
  };

  return (
    <section
      ref={section}
      id={USAGE_METRICS_ANCHOR}
      aria-labelledby={`${id}-titulo`}
      className="scroll-mt-24 space-y-3"
    >
      <h2 id={`${id}-titulo`} className="title-2">
        Métricas de uso
      </h2>
      {outdated && (
        <div
          ref={question}
          tabIndex={-1}
          role="group"
          aria-labelledby={`${id}-mudou`}
          aria-describedby={`${id}-mudanca`}
          className="space-y-3 rounded-2xl bg-lume-tint p-4 shadow-[inset_0_0_0_1px_var(--color-line)] outline-none focus-visible:ring-2 focus-visible:ring-lume"
        >
          <p id={`${id}-mudou`} className="font-semibold">
            O texto das métricas de uso mudou desde que você deu a permissão.
          </p>
          <p id={`${id}-mudanca`} className="text-sm">
            {USAGE_METRICS_CHANGE}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={consent.isPending} onClick={() => answer(true)}>
              Aceitar o texto novo
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={consent.isPending}
              onClick={() => answer(false)}
            >
              Desligar as métricas
            </Button>
          </div>
        </div>
      )}
      <div className="flex items-start gap-3">
        <input
          ref={checkbox}
          id={id}
          type="checkbox"
          checked={granted}
          disabled={consent.isPending}
          aria-describedby={`${id}-descricao`}
          onChange={(event) => consent.mutate(event.target.checked)}
          className="mt-1 size-4"
        />
        <div className="space-y-1">
          <label htmlFor={id} className="font-medium">
            {USAGE_METRICS_LABEL}
          </label>
          <p id={`${id}-descricao`} className="space-y-1 text-sm text-muted-foreground">
            <UsageMetricsDescription
              policyLink={
                <Link href={`${PRIVACY_PATH}#${USAGE_METRICS_ANCHOR}`} className="underline">
                  Política de privacidade
                </Link>
              }
            />
          </p>
        </div>
      </div>
      <p aria-live="polite" className="text-sm">
        {consent.isPending
          ? 'Salvando…'
          : consentAt !== null
            ? `Permissão ligada em ${dateFormat.format(new Date(consentAt))}${outdated ? ', para o texto anterior' : ''}.`
            : consent.isSuccess
              ? 'Permissão desligada. O que estava registrado na sua conta foi apagado.'
              : 'Permissão desligada.'}
      </p>
      {consent.isError && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(consent.error)}
        </p>
      )}
    </section>
  );
}
