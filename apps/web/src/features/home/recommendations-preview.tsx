'use client';

import type { DiscoveryMode, Recommendation } from '@indie/contracts';
import type { ReactNode } from 'react';
import { Eclipse } from '@/components/brand/eclipse';
import { LoadingMessage } from '@/components/loading-message';
import { useSession } from '@/features/auth/hooks';
import { useClearAccountWhenUnauthorized } from '@/features/auth/session-gate';
import { TrackedList } from '@/features/metrics/tracked-list';
import { useRecommendationOverview } from '@/features/recommendations/hooks';
import { RECOMMENDATIONS_PATH } from '@/features/recommendations/lists';
import { MODE_ECLIPSE } from '@/features/recommendations/mode-eclipse';
import { DISCOVERY_MODE_TEXTS } from '@/features/recommendations/modes';
import {
  BasisNote,
  EmptyProfile,
  NO_MAIN_ITEMS,
  RecommendationsError,
  RecommendationsLoading,
} from '@/features/recommendations/recommendation-states';
import { cn } from '@/lib/utils';
import { ExamplePreview } from './example-preview';
import { ForYouOrbit } from './for-you-orbit';
import { HomeClickArea, HomeLink } from './home-links';
import { ORBIT_WIDTH } from './home-orbit';

// Com o cookie da sessão: a amostra da lista principal vem do navegador, como nas páginas da
// conta, nunca do cache público. É a mesma consulta da visão geral, que já traz 5 jogos na
// principal: abrir /recomendacoes depois aproveita a resposta. É a coluna da direita do topo, com a
// mesma moldura do exemplo sem sessão.
export function RecommendationsPreview() {
  const session = useSession();
  if (session.isSuccess && !session.data) return <ExamplePreview />;

  return (
    <section aria-labelledby="home-recommendations" className="space-y-4">
      {session.isSuccess && session.data?.onboardingCompletedAt ? (
        <AccountRecommendations mode={session.data.discoveryMode} />
      ) : (
        <>
          <ForYouHeader />
          {session.isPending ? (
            <div className="h-24">
              <LoadingMessage />
            </div>
          ) : session.isError ? (
            <RecommendationsError
              error={session.error}
              retrying={session.isFetching}
              onRetry={() => void session.refetch()}
            />
          ) : (
            <OnboardingInvite />
          )}
        </>
      )}
    </section>
  );
}

function ForYouHeader({ aside }: { aside?: ReactNode }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-2', ORBIT_WIDTH)}>
      <h2 id="home-recommendations" className="eyebrow text-mist">
        Para você
      </h2>
      {aside}
    </div>
  );
}

function AccountRecommendations({ mode }: { mode: DiscoveryMode }) {
  const overview = useRecommendationOverview(mode);
  useClearAccountWhenUnauthorized(overview.error);

  if (overview.isPending || overview.isError) {
    return (
      <>
        <ForYouHeader />
        {overview.isPending ? (
          <RecommendationsLoading />
        ) : (
          <RecommendationsError
            error={overview.error}
            retrying={overview.isFetching}
            onRetry={() => void overview.refetch()}
          />
        )}
      </>
    );
  }

  const { basis, main } = overview.data;
  if (basis === 'empty') {
    return (
      <>
        <ForYouHeader />
        <OnboardingInvite />
      </>
    );
  }

  return (
    <>
      <ForYouHeader aside={basis === 'popular' ? null : <ModeName mode={overview.data.mode} />} />
      <div aria-busy={overview.isPlaceholderData} className="space-y-4">
        {basis === 'popular' && <BasisNote basis={basis} mode={overview.data.mode} />}
        {main.items.length > 0 ? (
          <TrackedList
            list="MAIN"
            mode={overview.data.mode}
            page="HOME"
            games={slugsOf(main.items)}
          >
            <ForYouOrbit items={main.items} />
          </TrackedList>
        ) : (
          <p>{NO_MAIN_ITEMS}</p>
        )}
        <p className="text-sm">
          <HomeLink href={RECOMMENDATIONS_PATH} homeTarget="RECOMMENDATIONS" className="underline">
            Ver todas as recomendações
          </HomeLink>
        </p>
      </div>
    </>
  );
}

// O modo atual com o eclipse da cobertura dele.
function ModeName({ mode }: { mode: DiscoveryMode }) {
  const { coverage, tone } = MODE_ECLIPSE[mode];
  return (
    <p className="flex items-center gap-1.5 text-[0.8125rem] leading-[1.2] text-mist">
      <Eclipse coverage={coverage} tone={tone} className="size-3.5" />
      Modo: {modeName(mode)}.
    </p>
  );
}

function OnboardingInvite() {
  return (
    <HomeClickArea homeTarget="ONBOARDING">
      <EmptyProfile />
    </HomeClickArea>
  );
}

const modeName = (mode: DiscoveryMode) =>
  DISCOVERY_MODE_TEXTS.find((text) => text.mode === mode)?.name;

const slugsOf = (items: readonly Recommendation[]) => items.map(({ game }) => game.slug);
