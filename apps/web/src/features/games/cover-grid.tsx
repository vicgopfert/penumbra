import type { GameSummary } from '@indie/contracts';
import { cn } from '@/lib/utils';
import { GameTile, GameTileSkeleton } from './game-tile';

// Colunas de no mínimo 148 px: 2 no celular, mesmo nos de 360 px. O catálogo é denso (5 a 1280 px ao
// lado dos filtros). A coleção respira e só usa contagens que dividem a página de 24 jogos (2, 3, 4,
// 6, 8 e 12), pela largura da grade, para a última fileira fechar cheia: cada passo entra quando as
// colunas ainda têm 148 px (até 4) ou 160 px (de 6 em diante).
const GRID = {
  dense: 'grid-cols-[repeat(auto-fill,minmax(148px,1fr))]',
  roomy:
    'grid-cols-2 @min-[29.25rem]:grid-cols-3 @min-[40rem]:grid-cols-4 @min-[66.25rem]:grid-cols-6 @min-[88.75rem]:grid-cols-8 @min-[133.75rem]:grid-cols-12',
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
  const grid = (
    <ul className={gridClass(density)}>
      {games.map((game, index) => (
        <li key={game.slug}>
          <GameTile game={game} eager={index < EAGER_COVERS} />
        </li>
      ))}
    </ul>
  );
  return density === 'roomy' ? <div className="@container">{grid}</div> : grid;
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
