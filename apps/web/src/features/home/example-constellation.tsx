'use client';

import type { FeatureLabel, SimilarGame } from '@indie/contracts';
import { Lightbulb } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useId, useRef, useState } from 'react';
import { COVER_FRAME, CoverGlow } from '@/features/games/cover-light';
import { GameCover } from '@/features/games/game-cover';
import { cn } from '@/lib/utils';
import { HomeClickArea, HomeLink } from './home-links';
import { useOrbitMeasure } from './orbit-fit';
import {
  coverCenter,
  coverCenterStyle,
  EXAMPLE_POLAR,
  EXAMPLE_POLAR_CENTER,
  EXAMPLE_SLOTS,
  EXAMPLE_SOURCE_SLOT,
  ORBIT_BOX,
  ORBIT_ITEM,
  ORBIT_LIST,
  ORBIT_SPREAD,
  type OrbitSlot,
  POLAR_TEXT,
  polarCenterStyle,
  polarStyle,
  slotStyle,
} from './home-orbit';

type Point = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };

// O ponto em que a reta do centro de a ao centro de b sai do retângulo a.
function exitPoint(a: Rect, b: Rect): Point {
  const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = cb.x - ca.x;
  const dy = cb.y - ca.y;
  const t = Math.min(
    dx ? a.w / 2 / Math.abs(dx) : Infinity,
    dy ? a.h / 2 / Math.abs(dy) : Infinity,
  );
  return { x: ca.x + dx * t, y: ca.y + dy * t };
}

// Na órbita, cada pílula é uma etiqueta presa ao lado da capa voltado para Celeste, rente ao canto de
// cima ou de baixo que fica para o lado dela: 30% da largura sobre a capa, a altura toda dentro, então
// a área sobre a capa é a mesma nas cinco. A linha vai da borda de Celeste até dentro da etiqueta,
// que fica por cima. Tudo sai das capas medidas na tela.
const TAG_HEIGHT = 28;

function measureOrbit(box: HTMLElement) {
  const origin = box.getBoundingClientRect();
  const rectOf = (el: Element): Rect => {
    const r = el.getBoundingClientRect();
    return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
  };
  const main = box.querySelector('[data-orbit-main]');
  if (!main) return [];
  const source = rectOf(main);
  return [...box.querySelectorAll('[data-orbit-star]')].map((star) => {
    const target = rectOf(star);
    const towardLeft = source.x + source.w / 2 < target.x + target.w / 2;
    const towardTop = source.y + source.h / 2 < target.y + target.h / 2;
    const anchor = {
      x: towardLeft ? target.x : target.x + target.w,
      y: towardTop ? target.y : target.y + target.h,
    };
    const inside = { x: anchor.x, y: anchor.y + (towardTop ? TAG_HEIGHT / 2 : -TAG_HEIGHT / 2) };
    const from = exitPoint(source, { ...inside, w: 0, h: 0 });
    return {
      path: `M${from.x} ${from.y} L${inside.x} ${inside.y}`,
      tag: {
        left: anchor.x,
        top: anchor.y,
        translate: `${towardLeft ? '-70%' : '-30%'} ${towardTop ? '0' : '-100%'}`,
      },
    };
  });
}

function measureBox(box: HTMLElement, wide: boolean) {
  const { width, height } = box.getBoundingClientRect();
  return { width, height, orbit: wide ? measureOrbit(box) : null };
}

// A linha vai do centro de Celeste ao centro da capa, por trás das capas, em px da caixa medida. A
// do jogo de cima para logo acima de Celeste, para não cruzar o nome dele.
function lineFrom(slot: OrbitSlot, width: number, height: number) {
  const source = coverCenter(EXAMPLE_SOURCE_SLOT, width, height);
  const end =
    slot.align === 'center'
      ? { x: source.x, y: ((EXAMPLE_SOURCE_SLOT.y - 2) * height) / 100 }
      : coverCenter(slot, width, height);
  return `M${source.x} ${source.y} L${end.x} ${end.y}`;
}

const ALIGN = { start: 'left-0', center: 'left-1/2 -translate-x-1/2', end: 'right-0' } as const;

// No celular, a lista é a fileira de capas com o "Em comum" abaixo de cada uma. A partir de 768 px,
// a mesma lista fica em volta de Celeste; o "Em comum" passa ao leitor de tela, e sob o nome de cada
// jogo aparece o termo que só ele tem (o que todos têm está no cabeçalho). No hover ou no foco, a
// linha dele acende e aparecem todos os termos.
export function ExampleConstellation({
  games,
  source,
  shared,
}: {
  games: readonly SimilarGame[];
  source: { slug: string; name: string; coverImageId: string };
  shared: FeatureLabel | undefined;
}) {
  const [lit, setLit] = useState<number | null>(null);
  const id = useId();
  const stars = games.slice(0, EXAMPLE_SLOTS.length);
  const ref = useRef<HTMLDivElement>(null);
  const size = useOrbitMeasure(ref, measureBox);
  const orbit = size?.orbit;

  return (
    <div ref={ref} className={ORBIT_BOX}>
      <div aria-hidden="true" className="absolute inset-0 hidden md:block">
        <div
          className="absolute hidden size-[56cqw] -translate-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_181_71/0.2),transparent)] 2xl:block"
          style={{
            left: `${EXAMPLE_POLAR_CENTER.x}cqw`,
            top: `${(EXAMPLE_POLAR_CENTER.y * 5) / 6}cqw`,
          }}
        />
        <div
          className="absolute size-[75cqh] -translate-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_181_71/0.16),transparent)] 2xl:hidden"
          style={coverCenterStyle(EXAMPLE_SOURCE_SLOT)}
        />
        {size && (
          <svg
            viewBox={`0 0 ${size.width} ${size.height}`}
            className="absolute inset-0 size-full enter-fade [--enter-delay:240ms]"
            fill="none"
          >
            {stars.map((_, i) => (
              <path
                key={i}
                d={orbit?.[i]?.path ?? lineFrom(EXAMPLE_SLOTS[i]!, size.width, size.height)}
                className={cn(
                  'transition-colors duration-160',
                  lit === i ? 'stroke-lume [stroke-width:1.5]' : 'stroke-line [stroke-width:1.25]',
                )}
              />
            ))}
          </svg>
        )}
      </div>

      <HomeLink
        href={`/jogos/${source.slug}`}
        homeTarget="EXAMPLE_SOURCE"
        tabIndex={-1}
        aria-hidden="true"
        className="group/source enter-item absolute top-(--y) left-[calc((100%-var(--w))*var(--fx))] hidden w-(--w) md:block 2xl:top-(--py) 2xl:left-(--px) 2xl:w-(--pw)"
        style={{ ...slotStyle(EXAMPLE_SOURCE_SLOT), ...polarCenterStyle(EXAMPLE_POLAR_CENTER) }}
      >
        <div
          data-orbit-main=""
          className={cn(COVER_FRAME, 'motion-safe:group-hover/source:-translate-y-1')}
        >
          <CoverGlow glowOn="opacity-80 group-hover/source:opacity-100" />
          <div className="relative">
            <GameCover name={source.name} coverImageId={source.coverImageId} size="fluid" />
          </div>
        </div>
        <span className="mt-1.5 block text-center text-sm font-semibold text-light">
          {source.name}
        </span>
      </HomeLink>

      <HomeClickArea homeTarget="EXAMPLE_GAME">
        <ul className={cn(ORBIT_LIST, 'enter-stagger [--enter-from:1]')}>
          {stars.map(({ game, reason }, i) => {
            const slot = EXAMPLE_SLOTS[i]!;
            const reasonId = `${id}-${i}`;
            const terms = reason?.features ?? [];
            const own = terms.find(({ slug }) => slug !== shared?.slug) ?? terms[0];
            return (
              <li
                key={game.slug}
                style={{
                  ...slotStyle(slot),
                  ...polarStyle(EXAMPLE_POLAR_CENTER, EXAMPLE_POLAR[i]!, 'example'),
                }}
                className={cn(
                  ORBIT_ITEM,
                  '2xl:opacity-85 2xl:transition-opacity 2xl:duration-160',
                  lit === i && '2xl:opacity-100',
                )}
              >
                <StarLink
                  slug={game.slug}
                  name={game.name}
                  coverImageId={game.coverImageId}
                  reasonId={terms.length > 0 ? reasonId : undefined}
                  spread={ORBIT_SPREAD[slot.align]}
                  onLight={(on) => setLit(on ? i : null)}
                >
                  {terms.length > 0 && (
                    <span id={reasonId} className="text-xs leading-snug text-mist md:sr-only">
                      <Lightbulb
                        aria-hidden
                        className="mr-1 inline size-3.5 align-[-2px] text-lume-bright"
                      />
                      Em comum: {terms.map(({ name }) => name).join(', ')}
                    </span>
                  )}
                  {own && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'hidden truncate text-xs leading-snug text-lume-bright md:block 2xl:hidden',
                        ORBIT_SPREAD[slot.align],
                      )}
                    >
                      {own.name}
                    </span>
                  )}
                </StarLink>
                {lit === i && terms.length > 0 && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute top-full z-10 mt-1 hidden w-max max-w-48 rounded-md bg-lume-tint px-2.5 py-1.5 text-xs leading-snug font-semibold text-lume-bright shadow-[inset_0_0_0_1px_rgb(255_181_71/0.5)] md:block 2xl:hidden',
                      ALIGN[slot.align],
                    )}
                  >
                    {terms.map(({ name }) => name).join(', ')}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </HomeClickArea>

      {orbit && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden enter-fade [--enter-delay:280ms] 2xl:block"
        >
          {stars.map(({ reason }, i) => {
            const terms = reason?.features ?? [];
            const own = terms.find(({ slug }) => slug !== shared?.slug) ?? terms[0];
            const tag = orbit[i]?.tag;
            if (!own || !tag) return null;
            return (
              <span
                key={i}
                data-orbit-pill=""
                style={{ left: tag.left, top: tag.top, translate: tag.translate }}
                className={cn(
                  'absolute flex h-7 items-center rounded-full px-3 whitespace-nowrap transition-colors duration-160',
                  POLAR_TEXT,
                  lit === i
                    ? 'bg-lume-tint font-semibold text-lume-bright shadow-[inset_0_0_0_1px_rgb(255_181_71/0.5),0_0_0_2px_var(--color-umbra-900)]'
                    : 'bg-umbra-800 text-mist shadow-[inset_0_0_0_1px_var(--color-line),0_0_0_2px_var(--color-umbra-900)]',
                )}
              >
                {own.name}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Cada jogo do exemplo: o link tem o nome do jogo como nome acessível, e o "Em comum" é a
// descrição. Acende como a Capa, e avisa a constelação para acender a linha dele.
function StarLink({
  slug,
  name,
  coverImageId,
  reasonId,
  spread,
  onLight,
  children,
}: {
  slug: string;
  name: string;
  coverImageId: string;
  reasonId: string | undefined;
  spread: string;
  onLight: (on: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Link
      href={`/jogos/${slug}`}
      aria-label={name}
      aria-describedby={reasonId}
      onMouseEnter={() => onLight(true)}
      onMouseLeave={() => onLight(false)}
      onFocus={() => onLight(true)}
      onBlur={() => onLight(false)}
      className="group/star grid gap-1 rounded-md"
    >
      <div
        data-orbit-star=""
        className={cn(
          COVER_FRAME,
          'mb-0.5 motion-safe:group-hover/star:-translate-y-1 motion-safe:group-focus-visible/star:-translate-y-1',
        )}
      >
        <CoverGlow glowOn="group-hover/star:opacity-100 group-focus-visible/star:opacity-100" />
        <div className="relative">
          <GameCover name={name} coverImageId={coverImageId} size="fluid" />
        </div>
      </div>
      <span
        className={cn(
          'text-sm leading-snug font-semibold text-light md:truncate md:text-xs md:font-normal md:text-mist md:group-hover/star:text-light md:group-focus-visible/star:text-light',
          spread,
          '2xl:m-0 2xl:line-clamp-2 2xl:w-full 2xl:text-center 2xl:whitespace-normal',
          POLAR_TEXT,
        )}
      >
        {name}
      </span>
      {children}
    </Link>
  );
}
