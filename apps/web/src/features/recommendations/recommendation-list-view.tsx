'use client';

import type { DiscoveryMode, RecommendationPage } from '@indie/contracts';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Pagination } from '@/components/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { SessionGate, useClearAccountWhenUnauthorized } from '@/features/auth/session-gate';
import { TrackedList } from '@/features/metrics/tracked-list';
import { isNotFound } from '@/lib/api-client';
import { AmbientLight } from './ambient-light';
import { CardActionsScope } from './card-actions';
import { useModeDial, useRecommendationPage } from './hooks';
import { listHref, listKind, listTitleParts, RECOMMENDATIONS_PATH } from './lists';
import { RecommendationGrid } from './recommendation-grid';
import {
  BasisNote,
  EmptyProfilePanel,
  ModeControls,
  RECOMMENDATIONS_INVITE,
  RecommendationsError,
} from './recommendation-states';
import { ListTitle } from './shelves';

type ListProps = { listKey: string; page: number };

// O título com a parte que muda (o jogo ou o atributo) acesa, em Fraunces de 34 a 48 px.
function ListHeading({ listKey, about }: { listKey: string; about?: RecommendationPage }) {
  return (
    <h1 className="enter-item mt-1 mb-2 font-display text-[2.125rem] leading-[1.05] font-semibold tracking-[-0.02em] text-balance md:text-[2.5rem] xl:text-5xl">
      <ListTitle {...listTitleParts(listKey, about)} />
    </h1>
  );
}

// O "ver mais" (B-140): "Voltar às recomendações" como pílula com a seta, o título aceso, o dial na
// variante fina, a faixa do Fora do óbvio e as Linhas em 2 colunas, 3 de 1680 a 1920 px e 4 acima
// disso, com a
// paginação.
export function RecommendationListView({ listKey, page }: ListProps) {
  return (
    <div className="flex flex-col gap-6">
      <Link
        href={RECOMMENDATIONS_PATH}
        className="-ml-2.5 inline-flex h-10 items-center gap-2 self-start rounded-full pr-3.5 pl-2.5 text-sm font-semibold text-mist transition-colors duration-160 hover:bg-umbra-850 hover:text-light"
      >
        <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4.5" />
        Voltar às recomendações
      </Link>
      <SessionGate
        next={listHref(listKey, page)}
        heading={<ListHeading listKey={listKey} />}
        invite={RECOMMENDATIONS_INVITE}
        pending={<ListSkeleton />}
      >
        {(user) => <RecommendationList listKey={listKey} page={page} mode={user.discoveryMode} />}
      </SessionGate>
    </div>
  );
}

function RecommendationList({ listKey, page, mode }: ListProps & { mode: DiscoveryMode }) {
  const router = useRouter();
  const list = useRecommendationPage(listKey, mode, page);
  // A página N de outro modo é outra lista: gravado o modo, a lista recomeça.
  const dial = useModeDial(mode, () => {
    if (page > 1) router.replace(listHref(listKey));
  });
  useClearAccountWhenUnauthorized(list.error);

  // A lista deixou de existir: o perfil mudou depois de a visão geral ser lida.
  const missing = isNotFound(list.error);
  useEffect(() => {
    if (missing) router.replace(RECOMMENDATIONS_PATH);
  }, [missing, router]);

  if (list.isPending || missing) {
    return (
      <>
        <ListHeading listKey={listKey} />
        <ListSkeleton />
      </>
    );
  }
  if (list.isError) {
    return (
      <>
        <ListHeading listKey={listKey} />
        <RecommendationsError
          error={list.error}
          retrying={list.isFetching}
          onRetry={() => void list.refetch()}
        />
      </>
    );
  }

  const { basis } = list.data;
  return (
    <>
      <AmbientLight mode={basis === 'profile' ? dial.shown : null} />
      <ListHeading listKey={listKey} about={list.data} />
      <ModeControls dial={dial} basis={basis} updating={list.isPlaceholderData} slim />
      <CardActionsScope since={list.dataUpdatedAt} mode={list.data.mode} page="RECOMMENDATION_LIST">
        <ListGames list={list.data} updating={list.isPlaceholderData} />
      </CardActionsScope>
    </>
  );
}

// Os esqueletos têm a altura do dial fino e de duas linhas de cartões, para a página não pular
// quando a lista chega; a frase de carregamento vai para o leitor de tela.
function ListSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        Carregando suas recomendações…
      </p>
      <div aria-hidden="true" className="flex flex-col gap-6">
        <Skeleton className="h-61 rounded-3xl md:h-[124px]" />
        <div className="grid gap-5 md:grid-cols-2 min-[105rem]:grid-cols-3 min-[120.0625rem]:grid-cols-4">
          {Array.from({ length: 4 }, (_, card) => (
            <Skeleton key={card} className="h-44 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

function ListGames({ list, updating }: { list: RecommendationPage; updating: boolean }) {
  const { mode, basis, key, page, items, hasMore } = list;
  if (basis === 'empty') return <EmptyProfilePanel />;

  return (
    <section
      key={mode}
      aria-label="Jogos recomendados"
      aria-busy={updating}
      className="flex animate-[enter-fade_420ms_var(--ease-out-soft)_backwards] flex-col gap-6 transition-[opacity,filter] duration-280 aria-busy:opacity-42 aria-busy:saturate-60"
    >
      <BasisNote basis={basis} mode={mode} cards={items} banner />
      {items.length > 0 ? (
        <TrackedList
          list={listKind(key)}
          mode={mode}
          games={items.map(({ game }) => game.slug)}
          listPage={page}
          page="RECOMMENDATION_LIST"
        >
          <RecommendationGrid
            items={items}
            actions={listKind(key)}
            className="gap-5 min-[105rem]:grid-cols-3 min-[120.0625rem]:grid-cols-4"
            end={hasMore && <NextPageCard href={listHref(key, page + 1)} page={page + 1} />}
          />
        </TrackedList>
      ) : page > 1 ? (
        <p>
          Esta lista não tem mais jogos.{' '}
          <Link href={listHref(key)} className="underline">
            Voltar para a primeira página
          </Link>
        </p>
      ) : (
        <p>Não há jogos novos para recomendar com o seu perfil.</p>
      )}
      {(page > 1 || hasMore) && items.length > 0 && (
        <Pagination
          label={`Página ${page}`}
          previousHref={page > 1 ? listHref(key, page - 1) : undefined}
          nextHref={hasMore ? listHref(key, page + 1) : undefined}
        />
      )}
    </section>
  );
}

// Com 3 colunas (1680 a 1920 px), as 20 da página deixam um lugar vazio na última fileira; quando há
// próxima página, ele vira o caminho para ela, no formato do card de fim das prateleiras. Com 1, 2
// ou 4 colunas, as fileiras fecham, e o card não aparece.
function NextPageCard({ href, page }: { href: string; page: number }) {
  return (
    <Link
      href={href}
      className="group flex h-full min-h-44 flex-col justify-between rounded-xl bg-umbra-850 p-5 text-light shadow-[inset_0_0_0_1px_var(--color-umbra-700)] transition-[background-color,box-shadow] duration-280 hover:bg-umbra-800 hover:shadow-[inset_0_0_0_1px_rgb(255_181_71/0.4),0_12px_32px_-12px_rgb(255_181_71/0.35)] focus-visible:bg-umbra-800"
    >
      <span className="grid size-11 place-items-center rounded-full bg-umbra-700 text-lume">
        <ArrowRight
          aria-hidden
          className="size-5 transition-[translate] duration-160 group-hover:translate-x-1"
        />
      </span>
      <span className="flex flex-col gap-1.5">
        <span className="text-lg leading-tight font-semibold">Ver os próximos jogos</span>
        <span className="text-sm text-ash">Página {page}</span>
      </span>
    </Link>
  );
}
