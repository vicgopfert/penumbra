import type { GameSummary } from '@indie/contracts';

type ReleaseFields = Pick<
  GameSummary,
  'releaseStatus' | 'firstReleaseDate' | 'releaseDatePrecision'
>;

const dayFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('pt-BR', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

// A preposição muda com o trimestre: "Lançado em 1998", mas "Lançado no 1º tri. de 1998".
const PHRASES = {
  RELEASED: { lead: 'Lançado', plain: 'em', quarter: 'no', undated: 'Data não informada' },
  EARLY_ACCESS: {
    lead: 'Em acesso antecipado',
    plain: 'desde',
    quarter: 'desde o',
    undated: 'Em acesso antecipado',
  },
  UPCOMING: { lead: 'Previsto', plain: 'para', quarter: 'para o', undated: 'Sem data prevista' },
} as const;

// A data imprecisa é gravada num dia do período (o último do ano ou do trimestre, o 1º do mês), e
// só o período aparece. Sem precisão conhecida, mostra o dia.
export function releaseLabel({
  releaseStatus,
  firstReleaseDate,
  releaseDatePrecision,
}: ReleaseFields) {
  const phrase = PHRASES[releaseStatus];
  if (!firstReleaseDate) return phrase.undated;
  const date = new Date(`${firstReleaseDate}T00:00:00Z`);
  const year = date.getUTCFullYear();
  switch (releaseDatePrecision) {
    case 'YEAR':
      return `${phrase.lead} ${phrase.plain} ${year}`;
    case 'QUARTER':
      return `${phrase.lead} ${phrase.quarter} ${Math.floor(date.getUTCMonth() / 3) + 1}º tri. de ${year}`;
    case 'MONTH':
      return `${phrase.lead} ${phrase.plain} ${monthFormat.format(date)}`;
    default:
      return `${phrase.lead} ${phrase.plain} ${dayFormat.format(date)}`;
  }
}
