import type { GameSummary } from '@indie/contracts';
import { CalendarDays, Shapes } from 'lucide-react';
import { cn } from '@/lib/utils';
import { releaseLabel } from './release-label';

// A data completa e os gêneros, com os ícones, nos cards com painel (Linha e Destaque).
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
    </div>
  );
}
