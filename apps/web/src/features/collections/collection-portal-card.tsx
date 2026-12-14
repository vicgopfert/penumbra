import type { CollectionSummary } from '@indie/contracts';
import { Earth } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useId } from 'react';
import { GameCover } from '@/features/games/game-cover';
import { cn } from '@/lib/utils';
import { collectionHref, gameCountLabel } from './paths';

// A pilha cresce com a largura do card (o card é o @container, e cqw é a largura dele). Até 336 px
// de card (as 2 colunas a 768 px), ficam as medidas da prancha: capa de 84 px e passo de 30 px. Daí
// em diante, a capa cresce até cerca de 29% do card (124 px a 429 px, o card de 1920 px; no máximo
// 128 px), e o passo cresce na mesma proporção, para a pilha abrir em leque. A descida abaixo da
// borda é proporcional à capa, e a faixa da pilha tem a altura da capa da frente, girada.
const STACK_SIZE =
  '[--cover:clamp(84px,calc(43cqw_-_60px),128px)] [--step:clamp(30px,calc(16.1cqw_-_24px),46px)] h-[calc(var(--cover)*1.334)]';

// As posições, de trás para a frente, presas ao canto de baixo, à direita. Com menos capas, a pilha
// usa as da frente. Cada uma tem o giro em repouso (--r) e, no card aberto, o leque simétrico (--fr:
// −12°, 0° e 12°), com a capa do meio subindo mais; os deslocamentos (--fx, --fy) são frações da capa.
const STACK = [
  'right-[calc(var(--step)*2)] bottom-[calc(var(--cover)*-0.357)] opacity-75 [--r:-10deg] [--fr:-12deg] [--fx:-0.26] [--fy:-0.21]',
  'right-(--step) bottom-[calc(var(--cover)*-0.2857)] opacity-90 [--r:-2deg] [--fr:0deg] [--fx:-0.06] [--fy:-0.3]',
  'right-0 bottom-[calc(var(--cover)*-0.1905)] [--r:7deg] [--fr:12deg] [--fx:0.06] [--fy:-0.21]',
] as const;

// No card aberto (hover com mouse ou foco por teclado), as capas acendem; o leque só sem "reduzir
// movimento".
const COVER =
  'absolute w-(--cover) overflow-hidden rounded-md shadow-[0_8px_24px_rgb(0_0_0/0.45)] rotate-(--r) transition-[translate,rotate,opacity] duration-420 ease-out-soft portal-open:opacity-100 motion-safe:portal-open:rotate-(--fr) motion-safe:portal-open:translate-x-[calc(var(--cover)*var(--fx))] motion-safe:portal-open:translate-y-[calc(var(--cover)*var(--fy))]';

// O card de portal de uma coleção: o card inteiro é o link, com o nome como nome acessível e a
// contagem como descrição. O nome e a contagem ficam em cima, e a pilha de capas, embaixo, numa
// faixa própria: um nome longo faz o card crescer em vez de encostar nas capas. A altura acompanha a
// largura (0,6 dela, de 220 a 280 px). O nome não cresce com o card: fica em 26 px e só diminui no
// card mais estreito. Dentro de um <PortalTilt>, o card inclina na direção do mouse.
export function CollectionPortalCard({
  collection,
  titleAs: Title = 'h3',
  covers = STACK.length,
}: {
  collection: CollectionSummary;
  titleAs?: 'h2' | 'h3';
  covers?: number;
}) {
  const id = useId();
  const stack = collection.coverImageIds.slice(0, Math.min(covers, STACK.length));
  const slots = STACK.slice(STACK.length - stack.length);

  return (
    <PortalFrame>
      <Link
        href={collectionHref(collection.slug)}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-count`}
        className={cn(PORTAL, 'block rounded-xl shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]')}
      >
        <div className="flex h-full min-h-[clamp(220px,60cqw,280px)] flex-col p-6">
          <div className="relative z-10 mb-2 space-y-2">
            <Title
              id={`${id}-name`}
              className="font-display text-[clamp(1.375rem,calc((100cqi_-_48px)*0.11),1.625rem)] leading-[1.1] font-semibold tracking-[-0.01em]"
            >
              {collection.name}
            </Title>
            <p id={`${id}-count`} className="flex items-center gap-1.5 text-[0.8125rem] text-ash">
              <Earth aria-hidden className="size-3.5 shrink-0" />
              {gameCountLabel(collection.gameCount)}
            </p>
          </div>
          <div
            aria-hidden="true"
            className={cn('relative -mx-6 mt-auto -mb-6 shrink-0', STACK_SIZE)}
          >
            {stack.map((coverImageId, i) => (
              <div key={i} className={cn(COVER, slots[i])}>
                <GameCover name={collection.name} coverImageId={coverImageId} size="fluid" />
              </div>
            ))}
          </div>
        </div>
        <Glare />
      </Link>
    </PortalFrame>
  );
}

// O painel do portal: clareia no card aberto e ganha o contorno e o brilho âmbar.
const PORTAL =
  'group/portal @container relative h-full overflow-hidden bg-umbra-850 text-light [transition:background-color_160ms_var(--ease-standard),box-shadow_280ms_var(--ease-standard)] hover:bg-umbra-800 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_0_0_1px_rgb(255_181_71/0.28),0_24px_60px_-24px_rgb(255_181_71/0.35)] focus-visible:bg-umbra-800 focus-visible:shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_0_0_1px_rgb(255_181_71/0.28),0_24px_60px_-24px_rgb(255_181_71/0.35)]';

// A moldura que inclina: o <PortalTilt> grava --rx e --ry e marca data-tilt="on". Sem ele (toque,
// "reduzir movimento", antes de o navegador ficar ocioso), o card fica reto.
function PortalFrame({ children }: { children: ReactNode }) {
  return (
    <div
      data-tilt=""
      className="h-full transition-transform duration-280 ease-out-soft data-[tilt=on]:[transform:perspective(1000px)_rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))]"
    >
      {children}
    </div>
  );
}

// O reflexo âmbar que segue o mouse (--mx, --my); só muda de opacidade.
function Glare() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(320px_circle_at_var(--mx,70%)_var(--my,30%),rgb(255_200_116/0.13),transparent_65%)] opacity-0 transition-opacity duration-280 group-hover/portal:opacity-100"
    />
  );
}
