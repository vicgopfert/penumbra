import type { CollectionSummary } from '@indie/contracts';
import { ArrowRight, Earth } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useId } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { GameCover } from '@/features/games/game-cover';
import { cn } from '@/lib/utils';
import { collectionHref, gameCountLabel } from './paths';

type CardProps = { collection: CollectionSummary; titleAs: 'h2' | 'h3' };

// O card de portal de uma coleção: o card inteiro é o link, com o nome como nome acessível. O
// compacto (home) tem o nome e a contagem em cima e 3 capas embaixo; o largo (vitrine) tem o texto
// à esquerda, com a descrição, e 4 capas à direita; o breve ("Outras coleções") é o largo sem a
// descrição e com 3 capas. Dentro de um <PortalTilt>, o card inclina na direção do mouse.
export function CollectionPortalCard({
  collection,
  titleAs = 'h3',
  variant = 'compact',
  covers,
}: {
  collection: CollectionSummary;
  titleAs?: 'h2' | 'h3';
  variant?: 'compact' | 'wide' | 'brief';
  covers?: number;
}) {
  return variant === 'compact' ? (
    <CompactCard collection={collection} titleAs={titleAs} covers={covers} />
  ) : (
    <WideCard
      collection={collection}
      titleAs={titleAs}
      layout={variant === 'wide' ? 'full' : 'brief'}
    />
  );
}

// A pilha do compacto cresce com a largura do card (o card é o @container, e cqw é a largura dele).
// Até 336 px de card (as 2 colunas a 768 px), ficam as medidas da prancha: capa de 84 px e passo de
// 30 px. Daí em diante, a capa cresce até cerca de 29% do card (124 px a 429 px, o card de 1920 px;
// no máximo 128 px), e o passo cresce na mesma proporção, para a pilha abrir em leque. A descida
// abaixo da borda é proporcional à capa, e a faixa da pilha tem a altura da capa da frente, girada.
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

// O leque, comum aos dois cards: no card aberto (hover com mouse ou foco por teclado), a capa gira
// para --fr e se desloca (--fx, --fy) em frações da capa; com "reduzir movimento", fica parada.
const FAN =
  'rotate-(--r) motion-safe:portal-open:rotate-(--fr) motion-safe:portal-open:translate-x-[calc(var(--cover)*var(--fx))] motion-safe:portal-open:translate-y-[calc(var(--cover)*var(--fy))]';

// No compacto, as capas de trás acendem no card aberto.
const COVER = cn(
  'absolute w-(--cover) overflow-hidden rounded-md shadow-[0_8px_24px_rgb(0_0_0/0.45)] transition-[translate,rotate,opacity] duration-420 ease-out-soft portal-open:opacity-100',
  FAN,
);

// O compacto: o nome e a contagem ficam em cima, e a pilha de capas, embaixo, numa faixa própria:
// um nome longo faz o card crescer em vez de encostar nas capas. A altura acompanha a largura (0,6
// dela, de 220 a 280 px). O nome não cresce com o card: fica em 26 px e só diminui no mais estreito.
function CompactCard({
  collection,
  titleAs: Title,
  covers = STACK.length,
}: CardProps & { covers?: number | undefined }) {
  const id = useId();
  const stack = collection.coverImageIds.slice(0, Math.min(covers, STACK.length));
  const slots = STACK.slice(STACK.length - stack.length);

  return (
    <PortalFrame>
      <Link
        href={collectionHref(collection.slug)}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-count`}
        className={cn(PORTAL, 'rounded-xl shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]')}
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

// O largo, como na prancha da vitrine: a partir de 448 px de card, capa de 84 px no card de 459 px
// (as 2 colunas a 1024 px) até 104 px no de 577 px (a 1280 px) e daí em diante. Abaixo de 448 px, a
// versão do celular: capa de 64 px, texto menor e sem a seta. A faixa da pilha tem 2,4 capas (2 no
// celular), e as capas descem um terço abaixo da borda. A margem (--edge) e o passo (--pace) entre as
// capas são os das pranchas, em frações da capa: 12 e 38 px na de 104 px, 8 e 22 px na de 64 px.
const WIDE_SIZE =
  '[--cover:64px] [--edge:0.125] [--pace:0.344] grid-cols-[minmax(0,1fr)_calc(var(--cover)*2)] @md:[--cover:clamp(84px,calc(16.95cqw_+_6.2px),104px)] @md:[--edge:0.115] @md:[--pace:0.365] @md:grid-cols-[minmax(0,1fr)_calc(var(--cover)*2.4)]';

// As 4 posições da prancha, de trás (à esquerda) para a frente; --k é quantos passos da borda. Em
// repouso, giradas −6°, −2°, 2° e 6°; abertas, em leque de −15° a 15°, com as do meio subindo mais.
// Com menos capas, a pilha usa as da frente. No celular, como na prancha, a ordem se inverte: a capa
// mais próxima do texto fica na frente.
const WIDE_STACK = [
  '[--k:3] [--r:-6deg] [--fr:-15deg] [--fx:-0.327] [--fy:-0.212]',
  '[--k:2] [--r:-2deg] [--fr:-5deg] [--fx:-0.115] [--fy:-0.327]',
  '[--k:1] [--r:2deg] [--fr:5deg] [--fx:0.096] [--fy:-0.327]',
  '[--k:0] [--r:6deg] [--fr:15deg] [--fx:0.288] [--fy:-0.212]',
] as const;

// No largo, as capas ficam apagadas em repouso (brilho 72%, saturação 85%) e acendem no card aberto.
const WIDE_COVER = cn(
  'absolute right-[calc(var(--cover)*(var(--edge)+var(--pace)*var(--k)))] z-(--k) bottom-[calc(var(--cover)*-0.327)] w-(--cover) overflow-hidden rounded-[10px] shadow-[0_10px_28px_rgb(0_0_0/0.5)] brightness-72 saturate-85 [transition:translate_420ms_var(--ease-out-soft),rotate_420ms_var(--ease-out-soft),filter_280ms_var(--ease-standard)] portal-open:brightness-100 portal-open:saturate-100',
  FAN,
);

// As duas versões do largo. A da vitrine, com a descrição e 4 capas, vira desktop a 448 px de card.
// A breve ("Outras coleções", como na prancha da coleção), sem a descrição e com 3 capas numa faixa
// de 1,83 capa, vira desktop a 352 px: capa de 84 px a 352 px até 104 px a 440 px (o card da
// prancha), nome de 26 px e a mesma altura de 292 px. Abaixo disso, a do celular, com 144 px no mínimo.
const WIDE_LAYOUT = {
  full: {
    covers: 4,
    size: cn(WIDE_SIZE, 'py-5 pl-5 @md:min-h-73 @md:py-7 @md:pl-8'),
    link: '@md:rounded-3xl',
    text: '@md:gap-2.5',
    title: '@md:text-[1.875rem] @md:leading-[1.1] @md:tracking-[-0.01em]',
    count: '@md:gap-2 @md:pt-0 @md:text-[0.8125rem]',
    earth: '@md:size-[15px]',
    arrow: '@md:block',
    cover: '@md:z-auto',
  },
  brief: {
    covers: 3,
    size: '[--cover:64px] [--edge:0.125] [--pace:0.344] grid-cols-[minmax(0,1fr)_calc(var(--cover)*2)] min-h-36 py-5 pl-5 @min-[22rem]:[--cover:clamp(84px,calc(22.73cqw_+_4px),104px)] @min-[22rem]:[--edge:0.115] @min-[22rem]:[--pace:0.365] @min-[22rem]:grid-cols-[minmax(0,1fr)_calc(var(--cover)*1.83)] @min-[22rem]:min-h-73 @min-[22rem]:py-7 @min-[22rem]:pl-8',
    link: '@min-[22rem]:rounded-3xl',
    text: '@min-[22rem]:gap-2.5',
    title:
      '@min-[22rem]:text-[1.625rem] @min-[22rem]:leading-[1.1] @min-[22rem]:tracking-[-0.01em]',
    count: '@min-[22rem]:gap-2 @min-[22rem]:pt-0 @min-[22rem]:text-[0.8125rem]',
    earth: '@min-[22rem]:size-[15px]',
    arrow: '@min-[22rem]:block',
    cover: '@min-[22rem]:z-auto',
  },
} as const;

function WideCard({
  collection,
  titleAs: Title,
  layout,
}: CardProps & { layout: keyof typeof WIDE_LAYOUT }) {
  const id = useId();
  const sizes = WIDE_LAYOUT[layout];
  const described = layout === 'full';
  const stack = collection.coverImageIds.slice(0, sizes.covers);
  const slots = WIDE_STACK.slice(WIDE_STACK.length - stack.length);

  return (
    <PortalFrame>
      <Link
        href={collectionHref(collection.slug)}
        aria-labelledby={`${id}-name`}
        aria-describedby={described ? `${id}-description ${id}-count` : `${id}-count`}
        className={cn(
          PORTAL,
          'rounded-[20px] shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]',
          sizes.link,
        )}
      >
        <div className={cn('grid h-full gap-4', sizes.size)}>
          <div className={cn('relative z-10 flex min-w-0 flex-col gap-2', sizes.text)}>
            <Title
              id={`${id}-name`}
              className={cn(
                'font-display text-[1.375rem] leading-[1.15] font-semibold',
                sizes.title,
              )}
            >
              {collection.name}
            </Title>
            {described && (
              <p
                id={`${id}-description`}
                className="text-[0.8125rem] leading-normal text-mist @md:max-w-[34ch] @md:text-sm @md:leading-[1.55]"
              >
                {collection.description}
              </p>
            )}
            <p
              id={`${id}-count`}
              className={cn(
                'mt-auto flex items-center gap-1.5 pt-1 text-xs text-ash tabular-nums',
                sizes.count,
              )}
            >
              <Earth
                aria-hidden
                strokeWidth={1.5}
                className={cn('size-3.5 shrink-0', sizes.earth)}
              />
              {gameCountLabel(collection.gameCount)}
              <ArrowRight
                aria-hidden
                strokeWidth={1.75}
                className={cn(
                  'ml-1.5 hidden size-4 shrink-0 text-mist transition-[translate,color] duration-160 ease-standard portal-open:text-lume motion-safe:portal-open:translate-x-1',
                  sizes.arrow,
                )}
              />
            </p>
          </div>
          <div aria-hidden="true" className="relative">
            {stack.map((coverImageId, i) => (
              <div key={i} className={cn(WIDE_COVER, sizes.cover, slots[i])}>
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

// O esqueleto do largo, para a vitrine que ainda carrega: o mesmo painel e as mesmas capas, como
// blocos. A altura é a do card pronto, 292 px a partir de 448 px de card; abaixo disso, onde a
// altura do card acompanha o texto e a largura, 152 px, perto da média dos 10 a 375 px.
export function WideCardSkeleton() {
  return (
    <div className="@container">
      <div
        className={cn(
          'grid h-38 gap-4 overflow-hidden rounded-[20px] bg-umbra-850 py-5 pl-5 @md:h-73 @md:rounded-3xl @md:py-7 @md:pl-8',
          WIDE_SIZE,
        )}
      >
        <div className="flex min-w-0 flex-col gap-2 @md:gap-2.5">
          <Skeleton className="h-6 w-3/5 @md:h-8" />
          <Skeleton className="h-3.5 w-full @md:h-4 @md:max-w-[34ch]" />
          <Skeleton className="h-3.5 w-4/5 @md:h-4 @md:max-w-[28ch]" />
          <Skeleton className="mt-auto h-3.5 w-20 @md:w-24" />
        </div>
        <div className="relative">
          {WIDE_STACK.map((slot, i) => (
            <Skeleton key={i} className={cn(SKELETON_COVER, slot)} />
          ))}
        </div>
      </div>
    </div>
  );
}

const SKELETON_COVER =
  'absolute right-[calc(var(--cover)*(var(--edge)+var(--pace)*var(--k)))] bottom-[calc(var(--cover)*-0.327)] z-(--k) aspect-264/374 w-(--cover) rotate-(--r) rounded-[10px] border border-umbra-850 shadow-[0_10px_28px_rgb(0_0_0/0.5)] @md:z-auto';

// O painel do portal: clareia no card aberto e ganha o contorno e o brilho âmbar.
const PORTAL =
  'group/portal relative block h-full overflow-hidden bg-umbra-850 text-light [transition:background-color_160ms_var(--ease-standard),box-shadow_280ms_var(--ease-standard)] hover:bg-umbra-800 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_0_0_1px_rgb(255_181_71/0.28),0_24px_60px_-24px_rgb(255_181_71/0.35)] focus-visible:bg-umbra-800 focus-visible:shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_0_0_1px_rgb(255_181_71/0.28),0_24px_60px_-24px_rgb(255_181_71/0.35)]';

// A moldura que inclina, e o @container dos cards: o <PortalTilt> grava --rx e --ry e marca
// data-tilt="on". Sem ele (toque, "reduzir movimento", antes de o navegador ficar ocioso), o card
// fica reto.
function PortalFrame({ children }: { children: ReactNode }) {
  return (
    <div
      data-tilt=""
      className="@container h-full transition-transform duration-280 ease-out-soft data-[tilt=on]:[transform:perspective(1000px)_rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))]"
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
