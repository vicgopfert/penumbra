'use client';

import type { DiscoveryMode, RecommendationOverview } from '@indie/contracts';
import { useSession } from '@/features/auth/hooks';
import { SessionGate, useClearAccountWhenUnauthorized } from '@/features/auth/session-gate';
import { AmbientLight } from './ambient-light';
import { CardActionsScope } from './card-actions';
import { ForYouSpotlight } from './for-you-spotlight';
import { useModeDial, useRecommendationOverview } from './hooks';
import { RECOMMENDATIONS_PATH } from './lists';
import { ListSection, ShelfTrack } from './shelf-track';
import {
  BasisNote,
  ChangeTastesLink,
  EmptyProfilePanel,
  ModeControls,
  NO_MAIN_ITEMS,
  RECOMMENDATIONS_INVITE,
  RecommendationsError,
  RecommendationsSkeleton,
} from './recommendation-states';

// O topo vem em todos os estados, com o título já na primeira pintura; o resto espera a sessão.
export function RecommendationsView() {
  return (
    <>
      <RecommendationsTop />
      <SessionGate
        next={RECOMMENDATIONS_PATH}
        invite={RECOMMENDATIONS_INVITE}
        pending={<RecommendationsSkeleton />}
      >
        {(user) => <Recommendations mode={user.discoveryMode} />}
      </SessionGate>
    </>
  );
}

// O botão do perfil só aparece com a visão geral carregada e um perfil com gostos: a mesma consulta
// da lista, sem pedido a mais.
function RecommendationsTop() {
  const { data: user } = useSession();
  const overview = useRecommendationOverview(user?.discoveryMode ?? 'BALANCED', !!user);
  const showTastes = !!user && !!overview.data && overview.data.basis !== 'empty';

  return (
    <div className="enter-item flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow text-mist">Suas recomendações</p>
        <h1 className="font-display text-[2.125rem] leading-[1.02] font-semibold tracking-[-0.02em] text-balance md:text-[2.5rem] xl:text-5xl min-[105rem]:text-[3.5rem]">
          Recomendações
        </h1>
      </div>
      {showTastes && <ChangeTastesLink />}
    </div>
  );
}

function Recommendations({ mode }: { mode: DiscoveryMode }) {
  const overview = useRecommendationOverview(mode);
  const dial = useModeDial(mode);
  useClearAccountWhenUnauthorized(overview.error);

  if (overview.isPending) return <RecommendationsSkeleton />;
  if (overview.isError) {
    return (
      <RecommendationsError
        error={overview.error}
        retrying={overview.isFetching}
        onRetry={() => void overview.refetch()}
      />
    );
  }

  const { basis } = overview.data;
  return (
    <>
      <AmbientLight mode={basis === 'profile' ? dial.shown : null} />
      <ModeControls dial={dial} basis={basis} updating={overview.isPlaceholderData} />
      <CardActionsScope
        since={overview.dataUpdatedAt}
        mode={overview.data.mode}
        page="RECOMMENDATIONS"
      >
        <RecommendedGames overview={overview.data} updating={overview.isPlaceholderData} />
      </CardActionsScope>
    </>
  );
}

// A principal no topo, no palco com a fila, e as prateleiras na ordem da API (por jogo, por interesse
// e "Em breve"); a API já tirou as repetições. As prateleiras são trilhos de capas com setas e o card
// de fim (ShelfTrack), e "Em breve" é uma linha do tempo; os cartões completos, com o motivo e os
// selos, ficam no "ver mais". Enquanto o modo novo carrega, as listas do anterior esmaecem; as do novo entram com
// um fade e as capas em cascata, porque a chave do bloco é o modo.
function RecommendedGames({
  overview: { mode, basis, main, shelves },
  updating,
}: {
  overview: RecommendationOverview;
  updating: boolean;
}) {
  if (basis === 'empty') return <EmptyProfilePanel />;

  return (
    <div
      key={mode}
      aria-busy={updating}
      className="mt-4 animate-[enter-fade_420ms_var(--ease-out-soft)_backwards] space-y-10 transition-[opacity,filter] duration-280 aria-busy:opacity-42 aria-busy:saturate-60 md:mt-6 xl:mt-10 xl:space-y-14"
    >
      <BasisNote basis={basis} mode={mode} banner />
      {main.items.length > 0 ? (
        <ForYouSpotlight
          items={main.items}
          mode={mode}
          hasMore={main.hasMore}
          updating={updating}
        />
      ) : (
        <ListSection listKey="main" hasMore={main.hasMore}>
          <p>{NO_MAIN_ITEMS}</p>
        </ListSection>
      )}
      {shelves.map((shelf) => (
        <ShelfTrack key={shelf.key} shelf={shelf} mode={mode} />
      ))}
    </div>
  );
}
