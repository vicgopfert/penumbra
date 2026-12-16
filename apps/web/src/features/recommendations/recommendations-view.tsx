'use client';

import type {
  DiscoveryMode,
  Recommendation,
  RecommendationOverview,
  RecommendationShelf,
} from '@indie/contracts';
import { type ReactNode, useId } from 'react';
import { useSession } from '@/features/auth/hooks';
import { SessionGate, useClearAccountWhenUnauthorized } from '@/features/auth/session-gate';
import { TrackedList } from '@/features/metrics/tracked-list';
import { cn } from '@/lib/utils';
import { AmbientLight } from './ambient-light';
import { ForYouSpotlight } from './for-you-spotlight';
import { useModeDial, useRecommendationOverview } from './hooks';
import { listHref, listKind, listTitle, listTitleParts, RECOMMENDATIONS_PATH } from './lists';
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
import {
  byReleaseDate,
  ListTitle,
  MoreLink,
  ShelfRow,
  UPCOMING_BAND,
  UpcomingIcon,
  UpcomingTimeline,
} from './shelves';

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
      <RecommendedGames overview={overview.data} updating={overview.isPlaceholderData} />
    </>
  );
}

// A principal no topo, no palco com a fila, e as prateleiras na ordem da API (por jogo, por interesse
// e "Em breve"); a API já tirou as repetições. As prateleiras são fileiras de capas com o card de
// fim, e "Em breve" é uma linha do tempo; os cartões completos, com o motivo e os selos, ficam no
// "ver mais". Enquanto o modo novo carrega, as listas do anterior esmaecem; as do novo entram com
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
      {shelves.map((shelf) => {
        const upcoming = shelf.kind === 'upcoming';
        const items = upcoming ? byReleaseDate(shelf.items) : shelf.items;
        const more = shelf.hasMore
          ? { href: listHref(shelf.key), title: listTitle(shelf.key, shelf) }
          : null;
        return (
          <ListSection
            key={shelf.key}
            listKey={shelf.key}
            about={shelf}
            hasMore={shelf.hasMore}
            upcoming={upcoming}
          >
            <TrackedList
              list={listKind(shelf.key)}
              mode={mode}
              page="RECOMMENDATIONS"
              games={slugsOf(items)}
            >
              {upcoming ? (
                <UpcomingTimeline items={items} />
              ) : (
                <ShelfRow items={items} more={more} />
              )}
            </TrackedList>
          </ListSection>
        );
      })}
    </div>
  );
}

function ListSection({
  listKey,
  about,
  hasMore,
  upcoming = false,
  children,
}: {
  listKey: string;
  about?: RecommendationShelf;
  hasMore: boolean;
  upcoming?: boolean;
  children: ReactNode;
}) {
  const headingId = useId();
  const title = listTitle(listKey, about);
  return (
    <section
      aria-labelledby={headingId}
      className={cn('flex flex-col gap-3 md:gap-4.5', upcoming && UPCOMING_BAND)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id={headingId} className="title-2 flex items-center gap-3">
          {upcoming && <UpcomingIcon />}
          <span>
            <ListTitle {...listTitleParts(listKey, about)} />
          </span>
        </h2>
        {hasMore && <MoreLink href={listHref(listKey)} title={title} />}
      </div>
      {children}
    </section>
  );
}

const slugsOf = (items: readonly Recommendation[]) => items.map(({ game }) => game.slug);
