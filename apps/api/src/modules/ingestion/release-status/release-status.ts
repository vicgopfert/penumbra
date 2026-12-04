import { ReleaseStatus } from '../../../generated/prisma/client';
import type { MappedGame } from '../model/mapped-game';

// R1 do B-110 (docs/ingestao.md): a Steam decide onde o jogo tem id dela e a loja respondeu; sem
// ela, o `game_status` da IGDB; nos outros casos, a data. Alfa ou beta pública fora da Steam, que
// a IGDB não marca como acesso antecipado, continua pela data (limitação registrada).
export function releaseStatusOf(
  game: Pick<MappedGame, 'releaseStatus' | 'igdbEarlyAccess'>,
  steamEarlyAccess: boolean | null,
): ReleaseStatus {
  return (steamEarlyAccess ?? game.igdbEarlyAccess)
    ? ReleaseStatus.EARLY_ACCESS
    : game.releaseStatus;
}
