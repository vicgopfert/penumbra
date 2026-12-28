'use client';

import type { Recommendation, RecommendationListKind } from '@indie/contracts';
import { useRef } from 'react';
import { GameCard } from '@/features/games/game-card';
import { GameTile, type TileReason } from '@/features/games/game-tile';
import { cn } from '@/lib/utils';
import {
  ActionPanel,
  CardActionButtons,
  CoverActionError,
  CoverActionsMenu,
} from './card-action-controls';
import { useCardActions } from './card-actions';
import { GemBadge } from './gem-badge';
import { ReasonTerms } from './reason-terms';

// Feita a ação, o jogo continua no lugar, escondido e fora do Tab, e o painel o cobre: tem o mesmo
// tamanho, e o botão que abriu a ação continua ali para o foco voltar a ele depois do "Desfazer".
const HIDDEN = 'invisible';

export function ActionableTile({
  item: { game, gem },
  list,
  reason,
  release = false,
}: {
  item: Recommendation;
  list: RecommendationListKind;
  reason: TileReason | undefined;
  release?: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const actions = useCardActions(game, list, trigger);
  const { done } = actions;
  return (
    <div className="relative h-full">
      <div className={cn('h-full', done && HIDDEN)} inert={!!done}>
        <GameTile
          game={game}
          reason={reason}
          gem={gem}
          release={release}
          actions={<CoverActionsMenu game={game} actions={actions} trigger={trigger} />}
        />
        <CoverActionError actions={actions} />
      </div>
      {done && (
        <ActionPanel
          game={game}
          actions={actions}
          done={done}
          size="tile"
          className="absolute inset-0"
        />
      )}
    </div>
  );
}

export function ActionableCard({
  recommendation: { game, reason, gem },
  list,
}: {
  recommendation: Recommendation;
  list: RecommendationListKind;
}) {
  const first = useRef<HTMLButtonElement>(null);
  const actions = useCardActions(game, list, first);
  const { done } = actions;
  return (
    <div className="relative h-full">
      <div className={cn('h-full', done && HIDDEN)} inert={!!done}>
        <GameCard
          game={game}
          badges={gem && <GemBadge />}
          ambient
          footer={
            <CardActionButtons game={game} actions={actions} variant="bar" firstButton={first} />
          }
        >
          {reason && <ReasonTerms reason={reason} />}
        </GameCard>
      </div>
      {done && (
        <ActionPanel
          game={game}
          actions={actions}
          done={done}
          size="card"
          className="absolute inset-0"
        />
      )}
    </div>
  );
}
