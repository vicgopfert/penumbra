'use client';

import type { DiscoveryMode, Recommendation } from '@indie/contracts';
import { LoadingMessage } from '@/components/loading-message';
import { useSession } from '@/features/auth/hooks';
import { useClearAccountWhenUnauthorized } from '@/features/auth/session-gate';
import { CoverRow } from '@/features/games/cover-row';
import { TrackedList } from '@/features/metrics/tracked-list';
import { useRecommendationOverview } from '@/features/recommendations/hooks';
import { RECOMMENDATIONS_PATH } from '@/features/recommendations/lists';
import { DISCOVERY_MODE_TEXTS } from '@/features/recommendations/modes';
import { RecommendationCaption } from '@/features/recommendations/recommendation-caption';
import {
  BasisNote,
  EmptyProfile,
  NO_MAIN_ITEMS,
  RecommendationsError,
  RecommendationsLoading,
} from '@/features/recommendations/recommendation-states';
import { ExamplePreview } from './example-preview';
import { HomeClickArea, HomeLink } from './home-links';

// Com o cookie da sessão: a amostra da lista principal vem do navegador, como nas páginas da
// conta, nunca do cache público. É a mesma consulta da visão geral, que já traz 5 jogos na
// principal: abrir /recomendacoes depois aproveita a resposta.
export function RecommendationsPreview() {
  const session = useSession();
  if (session.isSuccess && !session.data) return <ExamplePreview />;

  return (
    <section aria-labelledby="home-recommendations" className="space-y-4">
      <h2 id="home-recommendations" className="text-xl font-semibold">
        Para você
      </h2>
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
      ) : session.data?.onboardingCompletedAt ? (
        <AccountRecommendations mode={session.data.discoveryMode} />
      ) : (
        <OnboardingInvite />
      )}
    </section>
  );
}

function AccountRecommendations({ mode }: { mode: DiscoveryMode }) {
  const overview = useRecommendationOverview(mode);
  useClearAccountWhenUnauthorized(overview.error);

  if (overview.isPending) return <RecommendationsLoading />;
  if (overview.isError) {
    return (
      <RecommendationsError
        error={overview.error}
        retrying={overview.isFetching}
        onRetry={() => void overview.refetch()}
      />
    );
  }

  const { basis, main } = overview.data;
  if (basis === 'empty') return <OnboardingInvite />;

  return (
    <div aria-busy={overview.isPlaceholderData} className="space-y-4">
      {basis === 'popular' ? (
        <BasisNote basis={basis} mode={overview.data.mode} />
      ) : (
        <p className="text-sm text-muted-foreground">Modo: {modeName(overview.data.mode)}.</p>
      )}
      {main.items.length > 0 ? (
        <TrackedList list="MAIN" mode={overview.data.mode} page="HOME" games={slugsOf(main.items)}>
          <CoverRow items={main.items} caption={RecommendationCaption} />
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
