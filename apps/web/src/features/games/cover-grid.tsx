import type { GameSummary } from '@indie/contracts';
import { cn } from '@/lib/utils';
import { GameTile, GameTileSkeleton } from './game-tile';

// Colunas de no mínimo 148 px: 2 no celular, mesmo nos de 360 px. O catálogo é denso (5 a 1280 px ao
// lado dos filtros); a coleção respira, com 160 px a partir de 768 px (4 a 768 px, 6 a 1280 px). Em
// tela larga, ganham colunas.
const GRID = {
  dense: 'grid-cols-[repeat(auto-fill,minmax(148px,1fr))]',
  roomy:
    'grid-cols-[repeat(auto-fill,minmax(148px,1fr))] md:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]',
} as const;

// As capas da primeira fileira carregam de início: uma delas costuma ser o LCP da página.
const EAGER_COVERS = 6;

type Density = keyof typeof GRID;

// O catálogo segue a prancha: 12 e 24 px no celular, 20 e 28 px a partir de 1024 px.
const GAPS = {
  dense: 'gap-x-3 gap-y-6 md:gap-x-4 lg:gap-x-5 lg:gap-y-7',
  roomy: 'gap-3 md:gap-4 lg:gap-5',
} as const;

const gridClass = (density: Density) => cn('grid', GAPS[density], GRID[density]);

export function CoverGrid({
  games,
  density = 'dense',
}: {
  games: readonly GameSummary[];
  density?: Density;
}) {
  return (
    <ul className={gridClass(density)}>
      {games.map((game, index) => (
        <li key={game.slug}>
          <GameTile game={game} eager={index < EAGER_COVERS} />
        </li>
      ))}
    </ul>
  );
}

// No catálogo, enquanto o servidor monta a página.
export function CoverGridSkeleton({ count }: { count: number }) {
  return (
    <ul aria-hidden="true" className={gridClass('dense')}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <GameTileSkeleton />
        </li>
      ))}
    </ul>
  );
}
