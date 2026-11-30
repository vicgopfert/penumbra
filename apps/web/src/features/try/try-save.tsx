'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useSession } from '@/features/auth/hooks';
import { track } from '@/features/metrics/tracker';
import { RECOMMENDATIONS_PATH } from '@/features/recommendations/lists';
import { errorMessage } from '@/lib/api-client';
import { withRedirect } from '@/lib/safe-redirect';
import { saveTryChoices } from './api';
import { clearStoredSelection, storeSelection, type TrySelection, toChoices } from './choices';
import { TRY_SAVE_PATH } from './paths';

export const SAVE_NOTE =
  'Cria a sua conta com estas escolhas; os jogos entram como favoritos, e você pode dar nota depois.';

// Sem conta, o cadastro segue para /experimentar/salvar, que grava as escolhas guardadas na aba.
// Com conta sem a partida a frio, grava direto. Com a partida a frio concluída, as escolhas não
// mexem na conta.
export function TrySave({ selection }: { selection: TrySelection }) {
  const session = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: () => saveTryChoices(toChoices(selection)),
    onSuccess: async () => {
      clearStoredSelection();
      await queryClient.invalidateQueries();
      router.push(RECOMMENDATIONS_PATH);
    },
  });
  const user = session.data;

  if (user?.onboardingCompletedAt) {
    return (
      <div className="space-y-1">
        <Link href={RECOMMENDATIONS_PATH} className="underline">
          Ver minhas recomendações
        </Link>
        <p className="text-sm text-muted-foreground">Estas escolhas não mudam a sua conta.</p>
      </div>
    );
  }

  if (user) {
    return (
      <div className="space-y-1">
        <Button
          type="button"
          disabled={save.isPending}
          onClick={() => {
            track({ kind: 'TRY_SAVE' });
            save.mutate();
          }}
        >
          {save.isPending ? 'Salvando…' : 'Salvar e ver tudo'}
        </Button>
        {save.isError && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(save.error)}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <Button asChild>
        <Link
          href={withRedirect('/cadastrar', TRY_SAVE_PATH)}
          onClick={() => {
            storeSelection(selection);
            // Na hora: o cadastro sem a permissão das métricas descartaria a fila.
            track({ kind: 'TRY_SAVE' }, { now: true });
          }}
        >
          Salvar e ver tudo
        </Link>
      </Button>
      <p className="text-sm text-muted-foreground">{SAVE_NOTE}</p>
    </div>
  );
}
