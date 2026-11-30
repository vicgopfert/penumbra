import type { Recommendation } from '@indie/contracts';
import { GameCard } from '@/features/games/game-card';
import { LowKnownBadge } from './low-known-badge';

export function RecommendationCard({ recommendation }: { recommendation: Recommendation }) {
  const { game, reason, lowKnown } = recommendation;
  return (
    <GameCard game={game}>
      {lowKnown && <LowKnownBadge />}
      {/* Os atributos vão em texto: o motivo não diz qual é gênero, tema ou etiqueta, e o filtro
          do catálogo precisa saber. */}
      {reason && (
        <p className="text-sm">
          Recomendado por: {reason.features.map(({ name }) => name).join(', ')}
        </p>
      )}
    </GameCard>
  );
}
