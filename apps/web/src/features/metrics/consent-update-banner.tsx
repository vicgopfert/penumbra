'use client';

import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { useSession } from '@/features/auth/hooks';
import { PROFILE_PATH } from '@/features/profile/paths';
import { consentOutdated, USAGE_METRICS_ANCHOR } from './consent';

// Em todas as páginas, para quem deu a permissão a um texto anterior ao atual (B-107), até que
// responda à pergunta no perfil. Montado no navegador: o cabeçalho não lê a sessão no servidor.
export function ConsentUpdateBanner() {
  const { data: user } = useSession();
  if (!user || !consentOutdated(user)) return null;
  return (
    <section
      aria-label="Mudança nas métricas de uso"
      className="border-b border-umbra-800 bg-lume-tint"
    >
      <div className="shell flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 text-sm">
        <p>
          <strong>O texto das métricas de uso mudou:</strong> agora cita também as ações nos cards
          das recomendações. Até você responder, vale o texto que você aceitou.
        </p>
        <Link
          href={`${PROFILE_PATH}#${USAGE_METRICS_ANCHOR}`}
          className={buttonVariants({ size: 'sm', variant: 'outline' })}
        >
          Ver o que mudou
        </Link>
      </div>
    </section>
  );
}
