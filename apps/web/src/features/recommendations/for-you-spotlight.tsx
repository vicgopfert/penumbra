'use client';

import type { DiscoveryMode, GameSummary, Recommendation } from '@indie/contracts';
import { ArrowRight, Pause, Play } from 'lucide-react';
import Link from 'next/link';
import { type FocusEvent, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { GameCover } from '@/features/games/game-cover';
import { GameMeta } from '@/features/games/game-meta';
import { ReleaseBadge, releaseBadgeLabel } from '@/features/games/release-badge';
import { releaseDate } from '@/features/games/release-label';
import { CLICK_ONLY_ATTRIBUTE, GAME_SLUG_ATTRIBUTE } from '@/features/metrics/game-slug-attribute';
import { TrackedList } from '@/features/metrics/tracked-list';
import { igdbImageUrl, igdbWideSrcSet } from '@/lib/igdb';
import { cn } from '@/lib/utils';
import { ActionPanel, CardActionButtons } from './card-action-controls';
import { useCardActions } from './card-actions';
import { GemBadge } from './gem-badge';
import { listHref, listTitle } from './lists';
import { ReasonTerms } from './reason-terms';
import { reasonSentence } from './reason-text';
import { MoreLink } from './shelves';

// O tempo de cada jogo no palco na troca automática.
export const STAGE_ROTATION_MS = 6000;
// O tempo de cada imagem no fundo do palco: duas por jogo na troca automática.
export const BACKDROP_SLIDE_MS = 3000;

const POSITIONS = ['Primeiro', 'Segundo', 'Terceiro', 'Quarto', 'Quinto'];
const positionLabel = (index: number) => `${POSITIONS[index] ?? `${index + 1}º`} da sua lista`;

// O "Para você" da visão geral: o palco com um jogo em destaque e a fila com a lista. Passar o mouse
// ou o foco num item da fila põe aquele jogo no palco. A fila é a lista
// acessível e a que conta as exibições; o palco repete o jogo ativo, fora do leitor de tela e do Tab,
// e o clique nele conta para esse jogo. O palco mostra os selos e o motivo completo (B-106), e a
// fila os leva na descrição de cada jogo, para o leitor de tela. A troca de modo
// remonta o bloco (a chave é o modo), e o palco volta ao primeiro; enquanto atualiza, uma varredura
// de luz atravessa a seção.
//
// Sozinho, o palco passa ao jogo seguinte a cada 6 s, em ciclo. A troca para enquanto o mouse ou o
// foco estão no palco ou na fila e enquanto o palco mostra o painel de uma ação, recomeça a contar
// depois de cada troca, e não acontece com "reduzir movimento". O botão de pausa atende ao critério
// de pausar o que se move sozinho (WCAG 2.2.2).
//
// Abaixo do palco, as ações do jogo ativo (B-107), fora do aria-hidden e no Tab, com o nome do
// jogo. Feita a ação, o painel ocupa o palco, e o item da fila mostra a versão curta dele.
//
// No fundo, a arte e as capturas do jogo ativo passam uma a uma, apagadas, como nas vitrines de loja.
// Continuam passando com o mouse em cima, que é quando a pessoa olha o jogo; param com a pausa e
// não passam com "reduzir movimento".
export function ForYouSpotlight({
  items,
  mode,
  hasMore,
  updating,
}: {
  items: readonly Recommendation[];
  mode: DiscoveryMode;
  hasMore: boolean;
  updating: boolean;
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => true,
  );
  const rotating = !reducedMotion && items.length > 1;
  const slides = items[active]?.backdrop?.length ?? 0;
  const sliding = !reducedMotion && slides > 1;
  // O fundo volta à primeira imagem a cada jogo, sem efeito: o slide vale só para o jogo em que foi
  // contado.
  const [slideOf, setSlideOf] = useState({ game: active, slide: 0 });
  const slide = slideOf.game === active ? slideOf.slide : 0;
  const headingId = useId();
  const title = listTitle('main');
  const stageItem = items[active] ?? items[0]!;
  const firstStageButton = useRef<HTMLButtonElement>(null);
  const stage = useCardActions(stageItem.game, 'MAIN', firstStageButton);
  const stageDone = stage.done !== null;

  useEffect(() => {
    if (!rotating || paused || hovered || focused || stageDone) return;
    const timer = setTimeout(
      () => setActive((index) => (index + 1) % items.length),
      STAGE_ROTATION_MS,
    );
    return () => clearTimeout(timer);
  }, [rotating, paused, hovered, focused, stageDone, active, items.length]);

  useEffect(() => {
    if (!sliding || paused) return;
    const timer = setTimeout(
      () => setSlideOf({ game: active, slide: (slide + 1) % slides }),
      BACKDROP_SLIDE_MS,
    );
    return () => clearTimeout(timer);
  }, [sliding, paused, active, slide, slides]);

  const onBlur = (event: FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  };

  return (
    <section aria-labelledby={headingId} className="relative isolate pt-9 pb-6 xl:pt-14 xl:pb-10">
      <StageBackdrop items={items} active={active} slide={slide} />
      <h2 id={headingId} className="title-2 mb-3.5 xl:mb-5">
        {title}
      </h2>
      <TrackedList
        list="MAIN"
        mode={mode}
        page="RECOMMENDATIONS"
        games={items.map(({ game }) => game.slug)}
      >
        <div
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={onBlur}
          className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px] xl:items-end xl:gap-10 min-[105rem]:grid-cols-[minmax(0,1fr)_460px] min-[105rem]:gap-16"
        >
          <div className="grid min-w-0 gap-4 xl:gap-5">
            <div
              aria-hidden="true"
              className={cn(
                'col-start-1 row-start-1 grid min-h-62.5 items-end md:min-h-75 xl:min-h-115 min-[105rem]:min-h-140',
                stageDone && 'invisible',
              )}
            >
              {items.map((item, index) => (
                <Spot key={item.game.slug} item={item} index={index} on={index === active} />
              ))}
            </div>
            <CardActionButtons
              game={stageItem.game}
              actions={stage}
              variant="stage"
              firstButton={firstStageButton}
              leading={<StageLink game={stageItem.game} />}
              className={cn(
                'col-start-1 row-start-2 md:relative md:row-start-1 md:mb-1.5 md:ml-48 md:self-end md:justify-self-start xl:ml-70 min-[105rem]:ml-85',
                stageDone && 'invisible',
              )}
            />
            {stage.done && (
              <ActionPanel
                game={stageItem.game}
                actions={stage}
                done={stage.done}
                size="stage"
                className="col-start-1 row-span-2 row-start-1 md:row-span-1 xl:max-w-240"
              />
            )}
          </div>
          <Queue
            items={items}
            title={title}
            moreHref={hasMore ? listHref('main') : null}
            active={active}
            onActivate={setActive}
            rotation={
              rotating || sliding ? { paused, onToggle: () => setPaused((value) => !value) } : null
            }
          />
        </div>
      </TrackedList>
      {updating && <LightSweep />}
    </section>
  );
}

// Todos os jogos ficam empilhados na mesma célula, para o palco ter a altura do maior e não pular
// na troca; o ativo aparece e os outros somem, sem receber o mouse.
function Spot({
  item: { game, reason, gem },
  index,
  on,
}: {
  item: Recommendation;
  index: number;
  on: boolean;
}) {
  const href = `/jogos/${game.slug}`;
  return (
    <div
      {...{ [GAME_SLUG_ATTRIBUTE]: game.slug, [CLICK_ONLY_ATTRIBUTE]: '' }}
      data-on={on || undefined}
      className={cn(
        'col-start-1 row-start-1 flex items-end gap-6 transition-[opacity,translate] duration-420 ease-out-soft xl:gap-10',
        on ? 'opacity-100' : 'pointer-events-none translate-y-2.5 opacity-0',
      )}
    >
      <Link
        href={href}
        tabIndex={-1}
        className={cn(
          'block w-33 shrink-0 overflow-hidden rounded-[14px] shadow-[0_24px_60px_-12px_rgb(0_0_0/0.7),0_0_0_1px_rgb(255_181_71/0.35),0_18px_48px_-18px_rgb(255_181_71/0.45)] transition-[rotate] duration-600 ease-out-soft md:w-42 xl:w-60 min-[105rem]:w-75',
          on && 'motion-safe:-rotate-2',
        )}
      >
        <GameCover
          name={game.name}
          coverImageId={game.coverImageId}
          size="fluid"
          eager={index === 0}
        />
      </Link>
      <div className="flex min-w-0 flex-col gap-3.5 pb-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="eyebrow text-lume-bright">{positionLabel(index)}</p>
          <ReleaseBadge releaseStatus={game.releaseStatus} />
          {gem && <GemBadge />}
        </div>
        <p className="line-clamp-3 max-w-[14ch] font-display text-[1.75rem] leading-none font-semibold tracking-[-0.02em] md:text-4xl xl:text-[3.5rem] min-[105rem]:text-7xl">
          {game.name}
        </p>
        <GameMeta game={game} className="gap-x-4 gap-y-1.5 text-[0.9375rem] text-mist" />
        {reason && (
          <div className="max-w-xl">
            <ReasonTerms reason={reason} />
          </div>
        )}
        <Button asChild className="mt-1.5 self-start has-[>svg]:px-5.5 md:invisible">
          <Link href={href} tabIndex={-1}>
            Ver a ficha
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}

// A partir de 768 px, o "Ver a ficha" do jogo ativo fica na linha das ações, no lugar do botão do
// Spot, que só guarda o espaço. Como no Spot, fica fora do leitor de tela e do Tab, e o clique conta
// para o jogo.
function StageLink({ game }: { game: GameSummary }) {
  return (
    <span
      aria-hidden="true"
      {...{ [GAME_SLUG_ATTRIBUTE]: game.slug, [CLICK_ONLY_ATTRIBUTE]: '' }}
      className="hidden md:contents"
    >
      <Button asChild className="has-[>svg]:px-5.5">
        <Link href={`/jogos/${game.slug}`} tabIndex={-1}>
          Ver a ficha
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </span>
  );
}

// A partir de 1280 px, uma coluna com o número, a miniatura, o nome e a data; abaixo, uma fileira
// rolável de miniaturas com o nome, e a data só para o leitor de tela.
function Queue({
  items,
  title,
  moreHref,
  active,
  onActivate,
  rotation,
}: {
  items: readonly Recommendation[];
  title: string;
  moreHref: string | null;
  active: number;
  onActivate: (index: number) => void;
  rotation: { paused: boolean; onToggle: () => void } | null;
}) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);

  // Na fileira rolável (abaixo de 1280 px), a troca automática leva junto o item ativo, se ele
  // estiver fora da vista.
  useEffect(() => {
    const strip = list.current;
    const item = strip?.children[active];
    if (!strip || !item || strip.scrollWidth <= strip.clientWidth) return;
    const view = strip.getBoundingClientRect();
    const box = item.getBoundingClientRect();
    if (box.left >= view.left && box.right <= view.right) return;
    const inset = parseFloat(getComputedStyle(strip).paddingLeft) || 0;
    strip.scrollBy({ left: box.left - view.left - inset, behavior: 'smooth' });
  }, [active]);

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-4">
        <p className="eyebrow">A fila de hoje</p>
        <div className="flex items-center gap-3">
          {rotation && (
            <button
              type="button"
              aria-pressed={rotation.paused}
              aria-label="Pausar a troca automática"
              title={rotation.paused ? 'Retomar a troca automática' : 'Pausar a troca automática'}
              onClick={rotation.onToggle}
              className="grid size-11 place-items-center rounded-full text-mist transition-colors duration-160 hover:bg-umbra-800 hover:text-light aria-pressed:text-lume xl:size-8"
            >
              {rotation.paused ? (
                <Play aria-hidden className="size-4" />
              ) : (
                <Pause aria-hidden className="size-4" />
              )}
            </button>
          )}
          {moreHref && <MoreLink href={moreHref} title={title} className="max-xl:min-h-11" />}
        </div>
      </div>
      <ul
        ref={list}
        aria-label={title}
        className="enter-stagger relative -mx-gutter flex gap-2 overflow-x-auto px-gutter py-1 md:mx-0 md:px-0 xl:flex-col xl:gap-1 xl:overflow-visible xl:py-0"
      >
        {items.map((item, index) => (
          <QueueItem
            key={item.game.slug}
            item={item}
            index={index}
            on={index === active}
            idPrefix={`${id}-${index}`}
            onActivate={onActivate}
          />
        ))}
      </ul>
    </div>
  );
}

// Feita a ação, o item fica no lugar, escondido, e a versão curta do painel o cobre.
function QueueItem({
  item: { game, reason, gem },
  index,
  on,
  idPrefix,
  onActivate,
}: {
  item: Recommendation;
  index: number;
  on: boolean;
  idPrefix: string;
  onActivate: (index: number) => void;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const actions = useCardActions(game, 'MAIN', link);
  const { done } = actions;
  const dateId = idPrefix;
  const aboutId = `${idPrefix}-about`;
  const about = [
    releaseBadgeLabel(game),
    gem && 'Pérola escondida',
    reason && reasonSentence(reason),
  ]
    .filter(Boolean)
    .join('. ');
  return (
    <li
      {...{ [GAME_SLUG_ATTRIBUTE]: game.slug }}
      className="relative w-24 shrink-0 md:w-28 xl:w-auto"
    >
      <Link
        ref={link}
        inert={!!done}
        href={`/jogos/${game.slug}`}
        aria-label={game.name}
        aria-describedby={about ? `${dateId} ${aboutId}` : dateId}
        data-on={on || undefined}
        onMouseEnter={() => onActivate(index)}
        onFocus={() => onActivate(index)}
        className={cn(
          'group/queue flex flex-col gap-2 rounded-2xl p-1.5 text-mist transition-[background-color,color] duration-160 hover:bg-white/4 hover:text-light data-on:bg-white/4 data-on:text-light data-on:shadow-[inset_3px_0_0_var(--color-lume)] xl:grid xl:grid-cols-[28px_56px_minmax(0,1fr)] xl:items-center xl:gap-3.5 xl:px-3 xl:py-2.5',
          done && 'invisible',
        )}
      >
        <span
          aria-hidden="true"
          className="hidden font-display text-xl font-semibold text-[#4a4a66] tabular-nums transition-colors duration-160 group-data-on/queue:text-lume xl:block"
        >
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="block brightness-70 transition-[filter,translate] duration-280 ease-out-soft group-hover/queue:brightness-100 group-data-on/queue:brightness-100 motion-safe:group-hover/queue:-translate-y-0.5 motion-safe:group-data-on/queue:-translate-y-0.5 [&_img]:rounded-lg [&>div]:rounded-lg">
          <GameCover name={game.name} coverImageId={game.coverImageId} size="fluid" />
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="line-clamp-2 text-xs leading-[1.3] font-semibold xl:line-clamp-1 xl:text-[0.9375rem] xl:leading-normal">
            {game.name}
          </span>
          <span id={dateId} className="text-xs text-ash tabular-nums max-xl:sr-only">
            {releaseDate(game)}
          </span>
          {about && (
            <span id={aboutId} className="sr-only">
              {about}
            </span>
          )}
        </span>
      </Link>
      {done && (
        <ActionPanel
          game={game}
          actions={actions}
          done={done}
          size="queue"
          className="absolute inset-0"
        />
      )}
    </li>
  );
}

// A capa do jogo ativo, ampliada e desfocada, sangra até a borda da tela por trás da seção e se
// dissolve para baixo; a troca cruza em 700 ms. Por cima, as imagens do jogo, apagadas e
// dissolvidas para a esquerda, onde ficam a capa e o nome. O véu escurece as bordas para o texto ler
// bem. Só o jogo ativo e os vizinhos montam as imagens, para a troca cruzar sem carregar a lista toda.
function StageBackdrop({
  items,
  active,
  slide,
}: {
  items: readonly Recommendation[];
  active: number;
  slide: number;
}) {
  const near = (index: number) =>
    [active, (active + 1) % items.length, (active - 1 + items.length) % items.length].includes(
      index,
    );
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-x-gutter inset-y-0 -z-10 overflow-hidden mask-[linear-gradient(transparent,#000_18%,#000_45%,transparent)]"
    >
      {items.map(({ game, backdrop = [] }, index) => (
        <div
          key={game.slug}
          className={cn(
            'absolute inset-0 transition-opacity duration-700 ease-out-soft',
            index === active ? 'opacity-100' : 'opacity-0',
          )}
        >
          <div
            className="absolute -inset-20 scale-120 bg-umbra-800 bg-cover bg-center opacity-55 blur-[60px] saturate-140"
            style={
              game.coverImageId
                ? { backgroundImage: `url(${igdbImageUrl(game.coverImageId, 'cover_big_2x')})` }
                : undefined
            }
          />
          {backdrop.length > 0 && near(index) && (
            <Slides images={backdrop} current={index === active ? slide : 0} />
          )}
        </div>
      ))}
      <div className="absolute inset-0 bg-[radial-gradient(1200px_600px_at_30%_70%,rgb(13_13_20/0.35),rgb(13_13_20/0.85))]" />
    </div>
  );
}

// A imagem atual e as vizinhas ficam montadas, para a troca cruzar já carregada; a atual se
// aproxima devagar enquanto está no fundo. Apagada, ela não precisa passar de 1280 px.
function Slides({ images, current }: { images: readonly string[]; current: number }) {
  const shown = new Set([
    current,
    (current + 1) % images.length,
    (current - 1 + images.length) % images.length,
  ]);
  return (
    <div className="absolute inset-0 opacity-45 mask-[linear-gradient(90deg,transparent,rgb(0_0_0/0.55)_30%,#000_60%,rgb(0_0_0/0.6))]">
      {images.map((imageId, index) =>
        shown.has(index) ? (
          // As imagens vêm em vários tamanhos da CDN da IGDB, que o otimizador do Next não serve.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={imageId}
            src={igdbImageUrl(imageId, 'screenshot_huge')}
            srcSet={igdbWideSrcSet(imageId)}
            sizes="(min-width: 1280px) 1280px, 100vw"
            alt=""
            decoding="async"
            data-on={index === current || undefined}
            className="absolute inset-0 size-full object-cover opacity-0 [transition:opacity_1200ms_var(--ease-out-soft),scale_9s_linear] data-on:opacity-100 motion-safe:data-on:scale-108"
          />
        ) : null,
      )}
    </div>
  );
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(onChange: () => void) {
  if (typeof matchMedia !== 'function') return () => {};
  const query = matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia(REDUCED_MOTION).matches;

function LightSweep() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="absolute inset-0 animate-[light-sweep_900ms_var(--ease-out-soft)_forwards] bg-[linear-gradient(100deg,transparent_30%,rgb(255_200_116/0.16)_50%,transparent_70%)]" />
    </span>
  );
}
