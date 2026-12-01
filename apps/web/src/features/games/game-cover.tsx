import Image from 'next/image';
import { Eclipse } from '@/components/brand/eclipse';
import { type IgdbImageSize, igdbImageUrl } from '@/lib/igdb';
import { cn } from '@/lib/utils';

// fluid ocupa a largura do elemento pai. A proporção 264:374 vale para todas: a capa pequena da IGDB
// vem em 3:4, e sem ela a altura sairia do arquivo, e não do tamanho pedido.
const SIZES = {
  small: { width: 96, height: 136, image: 'cover_small_2x', fluid: false },
  big: { width: 264, height: 374, image: 'cover_big_2x', fluid: false },
  fluid: { width: 264, height: 374, image: 'cover_big_2x', fluid: true },
} satisfies Record<string, { width: number; height: number; image: IgdbImageSize; fluid: boolean }>;

// O nome do jogo sempre aparece ao lado ou no link, então a capa é decorativa para leitores de tela.
// eager carrega já de início as capas da primeira fileira de uma grade, que podem ser o LCP.
export function GameCover({
  name,
  coverImageId,
  size,
  preload = false,
  eager = false,
}: {
  name: string;
  coverImageId: string;
  size: keyof typeof SIZES;
  preload?: boolean;
  eager?: boolean;
}) {
  const { width, height, image, fluid } = SIZES[size];
  if (!coverImageId) {
    return (
      <div
        aria-hidden="true"
        style={fluid ? undefined : { width, height }}
        className={cn(
          'relative flex shrink-0 items-end overflow-hidden rounded-md bg-[radial-gradient(120%_60%_at_70%_15%,rgb(255_181_71/0.10),transparent),linear-gradient(180deg,var(--color-umbra-800),var(--color-umbra-900))] p-3 text-left text-sm leading-snug font-semibold text-light shadow-[inset_0_0_0_1px_var(--color-line)] [--eclipse-shadow:var(--color-umbra-800)]',
          fluid && 'aspect-264/374 w-full',
        )}
      >
        <Eclipse className="absolute top-3 right-3 size-6 opacity-50" />
        <span className="line-clamp-4">{name}</span>
      </div>
    );
  }
  return (
    <Image
      src={igdbImageUrl(coverImageId, image)}
      alt=""
      width={width}
      height={height}
      preload={preload}
      loading={eager ? 'eager' : undefined}
      unoptimized
      className={cn(
        'aspect-264/374 shrink-0 rounded-md bg-umbra-800 object-cover',
        fluid && 'h-auto w-full',
      )}
    />
  );
}
