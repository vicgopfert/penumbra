import type { CollectionSummary } from '@indie/contracts';
import { Earth } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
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
// usa as da frente.
const STACK = [
  'right-[calc(var(--step)*2)] bottom-[calc(var(--cover)*-0.357)] -rotate-10 opacity-75',
  'right-(--step) bottom-[calc(var(--cover)*-0.2857)] -rotate-2 opacity-90',
  'right-0 bottom-[calc(var(--cover)*-0.1905)] rotate-7',
] as const;

// O card de portal de uma coleção: o card inteiro é o link, com o nome como nome acessível e a
// contagem como descrição. O nome e a contagem ficam em cima, e a pilha de capas, embaixo, numa
// faixa própria: um nome longo faz o card crescer em vez de encostar nas capas. A altura acompanha a
// largura (0,6 dela, de 220 a 280 px). O nome não cresce com o card: fica em 26 px e só diminui no
// card mais estreito.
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
    <Link
      href={collectionHref(collection.slug)}
      aria-labelledby={`${id}-name`}
      aria-describedby={`${id}-count`}
      className="group/portal @container relative block h-full overflow-hidden rounded-xl bg-umbra-850 text-light shadow-[inset_0_1px_0_rgb(255_255_255/0.04)] transition-colors duration-160 ease-standard hover:bg-umbra-800"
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
        <div aria-hidden="true" className={cn('relative -mx-6 mt-auto -mb-6 shrink-0', STACK_SIZE)}>
          {stack.map((coverImageId, i) => (
            <div
              key={i}
              className={cn(
                'absolute w-(--cover) overflow-hidden rounded-md shadow-[0_8px_24px_rgb(0_0_0/0.45)] transition-[translate] duration-160 ease-standard motion-safe:group-hover/portal:-translate-y-1',
                slots[i],
              )}
            >
              <GameCover name={collection.name} coverImageId={coverImageId} size="fluid" />
            </div>
          ))}
        </div>
      </div>
    </Link>
  );
}
