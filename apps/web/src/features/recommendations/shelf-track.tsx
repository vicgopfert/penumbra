'use client';

import type { DiscoveryMode, RecommendationShelf } from '@indie/contracts';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, type RefObject, useEffect, useId, useRef, useState } from 'react';
import { TrackedList } from '@/features/metrics/tracked-list';
import { cn } from '@/lib/utils';
import { listHref, listKind, listTitle, listTitleParts } from './lists';
import {
  byReleaseDate,
  ListTitle,
  MoreLink,
  ShelfRow,
  UPCOMING_BAND,
  UpcomingIcon,
  UpcomingTimeline,
} from './shelves';

// Uma prateleira da visão geral como um trilho contínuo (pedido do autor, 16/12/2026): os jogos
// mostrados e os seguintes da lista completa, que a visão geral já traz (`more`, até 29 jogos), com
// o card "Ver a lista toda" depois do último. As setas passam a largura visível do trilho, que
// também rola pelo toque, pelo arrasto do trackpad e pelo foco do teclado; telas mais largas mostram
// mais capas, do mesmo tamanho. A exibição conta capa por capa, quando metade dela aparece
// (TrackedList), e o clique conta a posição do jogo no trilho.
export function ShelfTrack({ shelf, mode }: { shelf: RecommendationShelf; mode: DiscoveryMode }) {
  const upcoming = shelf.kind === 'upcoming';
  const title = listTitle(shelf.key, shelf);
  const all = [...shelf.items, ...(shelf.more ?? [])];
  const items = upcoming ? byReleaseDate(all) : all;
  const track = useTrack<HTMLDivElement>();

  return (
    <ListSection
      listKey={shelf.key}
      about={shelf}
      hasMore={shelf.hasMore}
      upcoming={upcoming}
      arrows={<TrackArrows title={title} track={track} />}
    >
      <TrackedList
        list={listKind(shelf.key)}
        mode={mode}
        page="RECOMMENDATIONS"
        games={items.map(({ game }) => game.slug)}
      >
        {upcoming ? (
          <UpcomingTimeline items={items} trackRef={track.ref} />
        ) : (
          <ShelfRow
            items={items}
            list={listKind(shelf.key)}
            more={shelf.hasMore ? { href: listHref(shelf.key), title } : null}
            anchors={shelf.kind !== 'liked-game'}
            trackRef={track.ref}
          />
        )}
      </TrackedList>
    </ListSection>
  );
}

type Track<T extends HTMLElement> = ReturnType<typeof useTrack<T>>;

// As bordas do trilho vêm da rolagem e do tamanho dele; sem nada escondido, as setas somem.
function useTrack<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    const update = () =>
      setEdges({
        start: track.scrollLeft <= 1,
        end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 1,
      });
    update();
    track.addEventListener('scroll', update, { passive: true });
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    resize?.observe(track);
    return () => {
      track.removeEventListener('scroll', update);
      resize?.disconnect();
    };
  }, []);

  // Um passo é a largura visível, sem a margem de encaixe; o encaixe alinha a primeira capa. A
  // rolagem é suave só com o movimento permitido (motion-safe:scroll-smooth no trilho).
  const step = (direction: 1 | -1) => {
    const track = ref.current;
    if (!track) return;
    const margin = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
    track.scrollBy({ left: direction * (track.clientWidth - 2 * margin) });
  };

  return {
    ref: ref as RefObject<T>,
    canPrevious: !edges.start,
    canNext: !edges.end,
    previous: () => step(-1),
    next: () => step(1),
  };
}

// As setas ficam desativadas com aria-disabled, e não disabled, para o foco do teclado não cair
// no limite do trilho. Sem nada escondido nos dois lados, elas somem, e o espaço fica.
function TrackArrows({ title, track }: { title: string; track: Track<HTMLDivElement> }) {
  const idle = !track.canPrevious && !track.canNext;
  return (
    <div className={cn('flex items-center gap-1', idle && 'invisible')}>
      <ArrowButton
        label={`Página anterior: ${title}`}
        enabled={track.canPrevious}
        onClick={track.previous}
      >
        <ChevronLeft aria-hidden className="size-5" />
      </ArrowButton>
      <ArrowButton label={`Próxima página: ${title}`} enabled={track.canNext} onClick={track.next}>
        <ChevronRight aria-hidden className="size-5" />
      </ArrowButton>
    </div>
  );
}

function ArrowButton({
  label,
  enabled,
  onClick,
  children,
}: {
  label: string;
  enabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-disabled={!enabled || undefined}
      onClick={() => enabled && onClick()}
      className="grid size-11 place-items-center rounded-full text-lume shadow-[inset_0_0_0_1px_var(--color-umbra-700)] transition-[background-color,color,opacity] duration-160 hover:bg-umbra-800 aria-disabled:text-ash aria-disabled:opacity-40 aria-disabled:hover:bg-transparent xl:size-9"
    >
      <span className="sr-only">{label}</span>
      {children}
    </button>
  );
}

// O título leva à lista completa, com um sublinhado âmbar fino no hover e no foco; o texto e o nome
// do título continuam os mesmos.
export function ListSection({
  listKey,
  about,
  hasMore,
  upcoming = false,
  arrows,
  children,
}: {
  listKey: string;
  about?: RecommendationShelf;
  hasMore: boolean;
  upcoming?: boolean;
  arrows?: ReactNode;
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
          <Link
            href={listHref(listKey)}
            className="rounded-sm decoration-lume/60 decoration-1 underline-offset-[0.2em] transition-colors hover:underline focus-visible:underline"
          >
            <ListTitle {...listTitleParts(listKey, about)} />
          </Link>
        </h2>
        <div className="flex items-center gap-2">
          {arrows}
          {hasMore && <MoreLink href={listHref(listKey)} title={title} />}
        </div>
      </div>
      {children}
    </section>
  );
}
