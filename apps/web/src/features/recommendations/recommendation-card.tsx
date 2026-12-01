import type { Recommendation } from '@indie/contracts';
import { Badge } from '@/components/ui/badge';
import { GameCard } from '@/features/games/game-card';
import { LowKnownBadge } from './low-known-badge';

export function RecommendationCard({ recommendation }: { recommendation: Recommendation }) {
  const { game, reason, lowKnown } = recommendation;
  return (
    <GameCard game={game} badges={lowKnown && <LowKnownBadge />}>
      {/* Os atributos vão em texto: o motivo não diz qual é gênero, tema ou etiqueta, e o filtro
          do catálogo precisa saber. O leitor de tela lê a frase; o sobretítulo e os selos são só
          visuais. */}
      {reason && (
        <div className="space-y-1.5">
          <p className="sr-only">
            Recomendado por: {reason.features.map(({ name }) => name).join(', ')}
          </p>
          <div aria-hidden="true" className="space-y-1.5">
            <p className="eyebrow">Recomendado por</p>
            <p className="flex flex-wrap gap-1.5">
              {reason.features.map(({ slug, name }) => (
                <Badge key={slug} tone="lume">
                  {name}
                </Badge>
              ))}
            </p>
          </div>
        </div>
      )}
    </GameCard>
  );
}
