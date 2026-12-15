import type { GameSummary } from '@indie/contracts';
import { MosaicCanvas } from './mosaic-canvas';

// O fundo do topo da coleção, como na prancha: as capas dos jogos da própria página, na capa pequena
// da IGDB, num grid girado e desfocado a 42%, que se dissolve para baixo, com um véu escuro atrás do
// texto e a luz âmbar atrás do título. Entra em 1,4 s quando as capas chegam e deriva devagar (60 s,
// ida e volta); com "reduzir movimento", fica parado. Decorativo, sem contar para o LCP.
export function CollectionMosaic({ games }: { games: GameSummary[] }) {
  const covers = [...new Set(games.map((game) => game.coverImageId).filter(Boolean))];
  if (covers.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden mask-[linear-gradient(to_bottom,#000,transparent)] md:mask-[linear-gradient(to_bottom,#000_0%,rgb(0_0_0/0.7)_55%,transparent_100%)]"
    >
      <MosaicCanvas
        coverImageIds={covers}
        className="absolute -top-10 -left-7.5 h-[calc(100%+80px)] w-[calc(100%+60px)] transform-[rotate(-6deg)_scale(1.25)] opacity-42 blur-[14px] saturate-110 motion-safe:data-ready:animate-[enter-fade_1400ms_var(--ease-out-soft)_backwards,mosaic-drift_60s_linear_infinite_alternate] md:-top-20 md:-left-10 md:h-[calc(100%+160px)] md:w-[calc(100%+80px)]"
      />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(13_13_20/0.5),rgb(13_13_20/0.85))] md:bg-[radial-gradient(900px_420px_at_22%_62%,rgb(13_13_20/0.92),rgb(13_13_20/0.55)_60%,rgb(13_13_20/0.35))]" />
      <div className="absolute top-10 -left-30 hidden h-105 w-190 bg-[radial-gradient(closest-side,rgb(255_181_71/0.14),transparent)] md:block" />
    </div>
  );
}
