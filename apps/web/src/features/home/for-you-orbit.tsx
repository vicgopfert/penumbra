import type { Recommendation } from '@indie/contracts';
import { useId } from 'react';
import { GameTile } from '@/features/games/game-tile';
import { GAME_SLUG_ATTRIBUTE } from '@/features/metrics/game-slug-attribute';
import { cn } from '@/lib/utils';
import {
  coverCenterStyle,
  FOR_YOU_POLAR,
  FOR_YOU_POLAR_CENTER,
  FOR_YOU_RING,
  FOR_YOU_SLOTS,
  ORBIT_BOX,
  ORBIT_ITEM,
  ORBIT_LIST,
  ORBIT_SPREAD,
  POLAR_TEXT,
  polarCenterStyle,
  polarStyle,
  slotStyle,
} from './home-orbit';

// O anel da órbita num quadro de 600 × 500, a proporção da caixa a partir de 1536 px.
const RING = {
  cx: FOR_YOU_POLAR_CENTER.x * 6,
  cy: FOR_YOU_POLAR_CENTER.y * 5,
  r: FOR_YOU_RING * 600,
};

// No anel, o nome ocupa a largura da capa, em até duas linhas, e o ano e o gênero só aparecem
// quando cabem em uma linha (a capa é o @container).
const ORBIT_NAME = cn('2xl:m-0 2xl:w-full 2xl:text-center', POLAR_TEXT);
const ORBIT_META = '2xl:whitespace-nowrap 2xl:@max-[7.5rem]:hidden';

// De 1280 a 1535 px, os cantos são baixos: só o nome, em uma linha, sem o ano e o gênero.
const CORNER_NAME = 'xl:max-2xl:line-clamp-1';
const CORNER_META = 'xl:max-2xl:hidden';

// "Para você" com sessão, na mesma caixa da constelação do exemplo: a primeira recomendação no
// centro, maior e acesa, e as outras em volta. Sem linhas nem pílulas (não há um termo em comum).
// Até 1535 px, as outras quatro ficam nos cantos, sobre um anel apagado. A partir de 1536 px, elas
// ficam sobre o anel, em ângulos irregulares e menores pela ordem (o tamanho diz a ordem), e o anel
// tem a luz do eclipse na cobertura "ring": clara no alto à esquerda, apagada embaixo à direita. Os
// selos continuam, e o motivo fica fora: o B-106 o pôs só nas prateleiras das recomendações. No
// celular, é a fileira de capas.
export function ForYouOrbit({ items }: { items: readonly Recommendation[] }) {
  const gradientId = useId();
  return (
    <div className={ORBIT_BOX}>
      <div
        aria-hidden="true"
        className="absolute hidden size-[92cqh] -translate-1/2 rounded-full border-t-1 border-r-1 border-b-[5px] border-l-[3px] border-line opacity-50 enter-fade [--enter-delay:200ms] md:block 2xl:hidden"
        style={coverCenterStyle(FOR_YOU_SLOTS[0]!)}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 600 500"
        className="absolute inset-0 hidden size-full enter-fade [--enter-delay:200ms] 2xl:block"
        fill="none"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-mist)" stopOpacity="0.55" />
            <stop offset="0.55" stopColor="var(--color-line)" stopOpacity="0.5" />
            <stop offset="1" stopColor="var(--color-line)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle
          cx={RING.cx}
          cy={RING.cy}
          r={RING.r}
          stroke={`url(#${gradientId})`}
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <ul className={cn(ORBIT_LIST, 'enter-stagger')}>
        {items.slice(0, FOR_YOU_SLOTS.length).map(({ game, gem }, i) => (
          <li
            key={game.slug}
            {...{ [GAME_SLUG_ATTRIBUTE]: game.slug }}
            style={{
              ...slotStyle(FOR_YOU_SLOTS[i]!),
              ...(i === 0
                ? polarCenterStyle(FOR_YOU_POLAR_CENTER)
                : polarStyle(FOR_YOU_POLAR_CENTER, FOR_YOU_POLAR[i - 1]!, 'forYou')),
            }}
            className={cn(ORBIT_ITEM, '2xl:@container')}
          >
            <GameTile
              game={game}
              gem={gem}
              lit={i === 0}
              textClassName={cn(
                i > 0 && [ORBIT_SPREAD[FOR_YOU_SLOTS[i]!.align], CORNER_NAME],
                ORBIT_NAME,
              )}
              metaClassName={cn(ORBIT_META, i > 0 && CORNER_META)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
