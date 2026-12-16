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
function releasePeriod(firstReleaseDate: string, precision: ReleaseFields['releaseDatePrecision']) {
  const date = new Date(`${firstReleaseDate}T00:00:00Z`);
  const year = date.getUTCFullYear();
  switch (precision) {
    case 'YEAR':
      return `${year}`;
    case 'QUARTER':
      return `${Math.floor(date.getUTCMonth() / 3) + 1}º tri. de ${year}`;
    case 'MONTH':
      return monthFormat.format(date);
    default:
      return dayFormat.format(date);
  }
}

export function releaseLabel({
  releaseStatus,
  firstReleaseDate,
  releaseDatePrecision,
}: ReleaseFields) {
  const phrase = PHRASES[releaseStatus];
  if (!firstReleaseDate) return phrase.undated;
  const preposition = releaseDatePrecision === 'QUARTER' ? phrase.quarter : phrase.plain;
  return `${phrase.lead} ${preposition} ${releasePeriod(firstReleaseDate, releaseDatePrecision)}`;
}

// A data curta de um jogo lançado ("4 de set. de 2025", "2018"), sem a frase; os outros estados
// mantêm a frase, que diz que o jogo ainda não saiu.
export function releaseDate(fields: ReleaseFields) {
  return fields.releaseStatus === 'RELEASED' && fields.firstReleaseDate
    ? releasePeriod(fields.firstReleaseDate, fields.releaseDatePrecision)
    : releaseLabel(fields);
}
