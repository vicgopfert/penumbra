import type { GameSummary } from '@indie/contracts';
import { CalendarDays, Shapes } from 'lucide-react';
import { cn } from '@/lib/utils';
import { releaseLabel } from './release-label';
import { SteamReviewsMeta } from './steam-reviews';

// A data completa, os gêneros e as análises da Steam, com os ícones, nos cards com painel (Linha e
// Destaque). A Capa fica sem as análises até a medição do B-106 (decisão do autor, B-108).
export function GameMeta({ game, className }: { game: GameSummary; className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-x-3.5 gap-y-1 text-sm', className)}>
      <p className="inline-flex items-center gap-1.5 tabular-nums">
        <CalendarDays aria-hidden className="size-3.5 shrink-0" />
        {releaseLabel(game)}
      </p>
      {game.genres.length > 0 && (
        <p className="inline-flex items-center gap-1.5">
          <Shapes aria-hidden className="size-3.5 shrink-0" />
          {game.genres.map(({ name }) => name).join(' · ')}
        </p>
      )}
      <SteamReviewsMeta reviews={game.steamReviews} />
    </div>
  );
}
