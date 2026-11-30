'use client';

import type { DiscoveryMode, Recommendation, RecommendationOverview } from '@indie/contracts';
import Link from 'next/link';
import { type ReactNode, useId } from 'react';
import { SessionGate, useClearAccountWhenUnauthorized } from '@/features/auth/session-gate';
import { CoverRow } from '@/features/games/cover-row';
import { TrackedList } from '@/features/metrics/tracked-list';
import { useRecommendationOverview } from './hooks';
import { listHref, listKind, listTitle, RECOMMENDATIONS_PATH } from './lists';
import {
  BasisNote,
  ChangeTastesLink,
  EmptyProfile,
  ModeControls,
  NO_MAIN_ITEMS,
  RECOMMENDATIONS_INVITE,
  RecommendationsError,
  RecommendationsLoading,
} from './recommendation-states';

export function RecommendationsView() {
  return (
    <SessionGate next={RECOMMENDATIONS_PATH} invite={RECOMMENDATIONS_INVITE}>
      {(user) => <Recommendations mode={user.discoveryMode} />}
    </SessionGate>
  );
}

function Recommendations({ mode }: { mode: DiscoveryMode }) {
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

  return (
    <div className="space-y-6">
      <ModeControls mode={mode} basis={overview.data.basis} updating={overview.isPlaceholderData} />
      {overview.data.basis !== 'empty' && <ChangeTastesLink />}
      <RecommendedGames overview={overview.data} updating={overview.isPlaceholderData} />
    </div>
  );
}

// A principal no topo e as prateleiras na ordem da API (por jogo, por interesse e "Em breve"); a
// API já tirou as repetições. Todas são fileiras de capas; os cartões completos, com o motivo e os
// selos, ficam no "ver mais".
function RecommendedGames({
  overview: { mode, basis, main, shelves },
  updating,
}: {
  overview: RecommendationOverview;
  updating: boolean;
}) {
  if (basis === 'empty') return <EmptyProfile />;

  return (
    <div aria-busy={updating} className="space-y-10">
      <BasisNote basis={basis} mode={mode} />
      <ListSection listKey="main" title={listTitle('main')} hasMore={main.hasMore}>
        {main.items.length > 0 ? (
          <TrackedList list="MAIN" mode={mode} page="RECOMMENDATIONS" games={slugsOf(main.items)}>
            <CoverRow items={main.items} />
          </TrackedList>
        ) : (
          <p>{NO_MAIN_ITEMS}</p>
        )}
      </ListSection>
      {shelves.map((shelf) => (
        <ListSection
          key={shelf.key}
          listKey={shelf.key}
          title={listTitle(shelf.key, shelf)}
          hasMore={shelf.hasMore}
        >
          <TrackedList
            list={listKind(shelf.key)}
            mode={mode}
            page="RECOMMENDATIONS"
            games={slugsOf(shelf.items)}
          >
            <CoverRow items={shelf.items} />
          </TrackedList>
        </ListSection>
      ))}
    </div>
  );
}

function ListSection({
  listKey,
  title,
  hasMore,
  children,
}: {
  listKey: string;
  title: string;
  hasMore: boolean;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={headingId} className="text-xl font-semibold">
          {title}
        </h2>
        {hasMore && (
          <Link href={listHref(listKey)} className="text-sm underline">
            Ver mais<span className="sr-only">: {title}</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const slugsOf = (items: readonly Recommendation[]) => items.map(({ game }) => game.slug);
