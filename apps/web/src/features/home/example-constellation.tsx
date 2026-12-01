'use client';

import type { FeatureLabel, SimilarGame } from '@indie/contracts';
import { Lightbulb } from 'lucide-react';
import Link from 'next/link';
import { type CSSProperties, type ReactNode, useId, useState } from 'react';
import { COVER_FRAME, CoverGlow } from '@/features/games/cover-light';
import { GameCover } from '@/features/games/game-cover';
import { cn } from '@/lib/utils';
import { HomeClickArea, HomeLink } from './home-links';

// A geometria da prancha Home, num quadro de 600 × 560: Celeste no centro e os cinco semelhantes em
// volta, cada um ligado a ela por uma linha com uma pílula. As posições valem para os cinco
// primeiros, na ordem do exemplo. As pílulas ficam sobre a própria linha, no ponto em que não
// encostam em nenhuma capa nem nome; para isso, o segundo jogo fica 30 px mais à direita que na
// prancha (na prancha, a pílula dele cobria o nome).
const BOX = { width: 600, height: 560 };
const SOURCE = { x: 230, y: 160, width: 140, coverHeight: 198 };
const STAR = { width: 92, coverHeight: 130 };
const STARS = [
  { x: 40, y: 30, pill: { x: 182, y: 169 } },
  { x: 500, y: 0, pill: { x: 435, y: 152 } },
  { x: 500, y: 200, pill: { x: 434, y: 238 } },
  { x: 460, y: 390, pill: { x: 420, y: 376 } },
  { x: 40, y: 390, pill: { x: 171, y: 376 } },
] as const;

const pctX = (x: number) => `${(x / BOX.width) * 100}%`;
const pctY = (y: number) => `${(y / BOX.height) * 100}%`;
const center = { x: SOURCE.x + SOURCE.width / 2, y: SOURCE.y + SOURCE.coverHeight / 2 };

// No celular, a lista é a fileira de capas com o "Em comum" abaixo de cada uma; a partir de 768 px,
// a mesma lista ganha as posições da constelação, e o "Em comum" fica para o leitor de tela. A
// pílula de cada jogo mostra o primeiro termo que só ele tem (o que todos têm vai no alto da
// seção), e no hover ou no foco, todos os termos.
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
  const stars = games.slice(0, STARS.length);

  return (
    <div className="relative md:mx-auto md:aspect-600/560 md:w-full md:max-w-150">
      <div aria-hidden="true" className="absolute inset-0 hidden md:block">
        <div
          className="absolute size-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_181_71/0.16),transparent)]"
          style={{ left: pctX(150), top: pctY(110) }}
        />
        <svg
          viewBox={`0 0 ${BOX.width} ${BOX.height}`}
          className="absolute inset-0 size-full"
          fill="none"
        >
          {stars.map((_, i) => {
            const star = STARS[i]!;
            return (
              <path
                key={i}
                d={`M${center.x} ${center.y} L${star.x + STAR.width / 2} ${star.y + STAR.coverHeight / 2}`}
                vectorEffect="non-scaling-stroke"
                className={cn(
                  'transition-colors duration-160',
                  lit === i ? 'stroke-lume [stroke-width:1.5]' : 'stroke-line [stroke-width:1.25]',
                )}
              />
            );
          })}
        </svg>
      </div>

      <HomeLink
        href={`/jogos/${source.slug}`}
        homeTarget="EXAMPLE_SOURCE"
        tabIndex={-1}
        aria-hidden="true"
        className="group/source absolute hidden md:block"
        style={{ left: pctX(SOURCE.x), top: pctY(SOURCE.y), width: pctX(SOURCE.width) }}
      >
        <div className={cn(COVER_FRAME, 'motion-safe:group-hover/source:-translate-y-1')}>
          <CoverGlow glowOn="opacity-80 group-hover/source:opacity-100" />
          <div className="relative">
            <GameCover name={source.name} coverImageId={source.coverImageId} size="fluid" />
          </div>
        </div>
        <span className="mt-2 block text-center text-sm font-semibold text-light">
          {source.name}
        </span>
      </HomeLink>

      <HomeClickArea homeTarget="EXAMPLE_GAME">
        <ul className="-mx-gutter flex snap-x snap-mandatory scroll-px-gutter gap-3 overflow-x-auto px-gutter pt-1 pb-3 md:static md:m-0 md:block md:overflow-visible md:p-0">
          {stars.map(({ game, reason }, i) => {
            const { x, y } = STARS[i]!;
            const reasonId = `${id}-${i}`;
            const terms = reason?.features ?? [];
            return (
              <li
                key={game.slug}
                style={{ '--x': pctX(x), '--y': pctY(y), '--w': pctX(STAR.width) } as CSSProperties}
                className="w-[40%] shrink-0 snap-start md:absolute md:top-(--y) md:left-(--x) md:w-(--w)"
              >
                <HomeStarLink
                  slug={game.slug}
                  name={game.name}
                  coverImageId={game.coverImageId}
                  reasonId={terms.length > 0 ? reasonId : undefined}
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
                </HomeStarLink>
              </li>
            );
          })}
        </ul>
      </HomeClickArea>

      {/* Por cima das capas, para a pílula acesa, com todos os termos, não ficar sob a vizinha. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden md:block">
        {stars.map(({ reason }, i) => {
          const terms = reason?.features ?? [];
          const own = terms.find(({ slug }) => slug !== shared?.slug) ?? terms[0];
          if (!own) return null;
          const { pill } = STARS[i]!;
          return (
            <span
              key={i}
              style={{ left: pctX(pill.x), top: pctY(pill.y) }}
              className={cn(
                'absolute flex min-h-6 max-w-64 -translate-x-1/2 -translate-y-1/2 items-center rounded-full px-2.5 py-0.5 text-center text-xs leading-tight transition-colors duration-160',
                lit === i
                  ? 'bg-lume-tint font-semibold text-lume-bright shadow-[inset_0_0_0_1px_rgb(255_181_71/0.5)]'
                  : 'bg-umbra-800 whitespace-nowrap text-mist shadow-[inset_0_0_0_1px_var(--color-line)]',
              )}
            >
              {lit === i ? terms.map(({ name }) => name).join(', ') : own.name}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// Cada jogo do exemplo: o link tem o nome do jogo como nome acessível, e o "Em comum" é a
// descrição. Acende como a Capa, e avisa a constelação para acender a linha dele.
function HomeStarLink({
  slug,
  name,
  coverImageId,
  reasonId,
  onLight,
  children,
}: {
  slug: string;
  name: string;
  coverImageId: string;
  reasonId: string | undefined;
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
      className="group/star grid gap-1.5 rounded-md"
    >
      <div
        className={cn(
          COVER_FRAME,
          'motion-safe:group-hover/star:-translate-y-1 motion-safe:group-focus-visible/star:-translate-y-1',
        )}
      >
        <CoverGlow glowOn="group-hover/star:opacity-100 group-focus-visible/star:opacity-100" />
        <div className="relative">
          <GameCover name={name} coverImageId={coverImageId} size="fluid" />
        </div>
      </div>
      <span className="text-sm leading-snug font-semibold text-light md:text-xs md:font-normal md:text-mist md:group-hover/star:text-light md:group-focus-visible/star:text-light">
        {name}
      </span>
      {children}
    </Link>
  );
}
