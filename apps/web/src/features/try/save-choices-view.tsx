'use client';

import { RotateCw } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LoadingMessage } from '@/components/loading-message';
import { Button } from '@/components/ui/button';
import { SessionGate } from '@/features/auth/session-gate';
import { RECOMMENDATIONS_PATH } from '@/features/recommendations/lists';
import { ApiRequestError, errorMessage } from '@/lib/api-client';
import { saveTryChoices } from './api';
import { clearStoredSelection, readStoredSelection, type TrySelection, toChoices } from './choices';
import { TRY_PATH, TRY_SAVE_PATH } from './paths';

export function SaveChoicesView() {
  return (
    <SessionGate next={TRY_SAVE_PATH} invite="para salvar as suas escolhas.">
      {() => <SaveChoices />}
    </SessionGate>
  );
}

// Grava uma vez as escolhas guardadas na aba e segue para as recomendações. Com a partida a frio
// já concluída (409), as escolhas são descartadas, e a página diz isso.
function SaveChoices() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [stored, setStored] = useState<TrySelection | null | undefined>(undefined);
  const started = useRef(false);
  const save = useMutation({
    mutationFn: (selection: TrySelection) => saveTryChoices(toChoices(selection)),
    onSuccess: async () => {
      clearStoredSelection();
      await queryClient.invalidateQueries();
      router.replace(RECOMMENDATIONS_PATH);
    },
    onError: (error) => {
      if (error instanceof ApiRequestError && error.status === 409) clearStoredSelection();
    },
  });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const selection = readStoredSelection();
    setStored(selection);
    if (selection) save.mutate(selection);
  }, [save]);

  if (stored === null) {
    return (
      <p>
        Não há escolhas para salvar nesta aba.{' '}
        <Link href={TRY_PATH} className="underline">
          Experimentar de novo
        </Link>
      </p>
    );
  }
  if (save.isError) {
    const conflict = save.error instanceof ApiRequestError && save.error.status === 409;
    return (
      <div role="alert" className="space-y-2">
        <p>{errorMessage(save.error)}</p>
        {conflict ? (
          <Link href={RECOMMENDATIONS_PATH} className="underline">
            Ver minhas recomendações
          </Link>
        ) : (
          <Button size="sm" variant="outline" onClick={() => stored && save.mutate(stored)}>
            <RotateCw aria-hidden />
            Tentar de novo
          </Button>
        )}
      </div>
    );
  }
  return <LoadingMessage>Salvando as suas escolhas…</LoadingMessage>;
}
