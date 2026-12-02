import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  Disclosure,
  formatDate,
  NumberedList,
  Prose,
  Section,
  SourceLink,
  Strong,
} from './how-it-works-parts';
import type { CompanyBranch, ControlledStudio, IndieRules, Override } from './rules';

// O critério indie e as listas que ele usa (docs/criterio-indie-casos.md), com os valores do
// arquivo de critério em vigor.

const listFormat = new Intl.ListFormat('pt-BR', { type: 'conjunction' });

export function CriterionSection({ rules }: { rules: IndieRules }) {
  const year = rules.ratingsOnlyBeforeYear;
  return (
    <Section id="criterio">
      <Prose>
        <p>
          O catálogo vem da IGDB, uma base pública de jogos. Um jogo entra quando cumpre as seis
          condições:
        </p>
      </Prose>
      <NumberedList
        items={[
          'Tem o gênero Indie na IGDB.',
          <>
            Nenhuma desenvolvedora dele, na data de lançamento, é uma grande empresa ou um estúdio
            controlado por uma (controle integral ou majoritário). Publicar o jogo não exclui, e
            participação minoritária e investimento também não. Quando o jogo tem mais de uma
            desenvolvedora, basta uma controlada para excluir.
          </>,
          `Não tem um tema excluído (hoje, ${listFormat.format(rules.excludedThemes)}).`,
          'Não foi cancelado.',
          `Tem ficha completa: capa, resumo com ${rules.minSummaryLength} caracteres ou mais e algum gênero além de Indie ou algum tema.`,
          <>
            Alguém se interessa por ele: lançado antes de {year}, com avaliações na IGDB; desde{' '}
            {year}, com avaliações ou expectativa; por lançar, com data marcada; anunciado sem data,
            com expectativa. Também conta ter {rules.wantToPlayMinCount} pessoas ou mais que
            marcaram &ldquo;quero jogar&rdquo; na IGDB. O jogo que já estava no catálogo e foi
            lançado há menos de {rules.postLaunchGraceDays} dias tem esse prazo para as avaliações
            aparecerem.
          </>,
        ]}
      />
      <Prose>
        <p>
          <Strong>A data que vale é a de lançamento.</Strong> O critério olha a situação do estúdio
          quando o jogo saiu, não a de hoje: um estúdio comprado depois não tira do catálogo os
          jogos que fez antes. É a data do primeiro lançamento completo, sem o acesso antecipado e
          as versões para outras plataformas. <cite>Wreckfest</cite>, por exemplo, saiu completo no
          PC em junho de 2018, e a Bugbear foi comprada em novembro de 2018: o jogo fica.
        </p>
      </Prose>
    </Section>
  );
}

const BRANCHES: { branch: CompanyBranch; title: string }[] = [
  { branch: 'platform', title: 'Donas de um canal de distribuição' },
  { branch: 'aaa_budget', title: 'Com estúdio de orçamento AAA documentado' },
  { branch: 'conglomerate', title: 'Conglomerados com estúdios AAA' },
];

export function MajorCompaniesSection({ rules }: { rules: IndieRules }) {
  const companies = rules.majorCompanies;
  const groups = BRANCHES.map((group) => ({
    ...group,
    companies: companies.filter(({ branch }) => branch === group.branch),
  })).filter((group) => group.companies.length > 0);
  const budgetVerified = companies.some(({ branch }) => branch === 'aaa_budget');
  return (
    <Section id="grandes-empresas">
      <Prose>
        <p>
          Entra na lista a empresa que controla um canal pelo qual os jogos chegam ao jogador
          (console, loja, sistema operacional, realidade virtual ou assinatura de jogos) ou que
          controla estúdios de orçamento AAA. Tamanho, número de funcionários, quantos jogos ela
          publica e a compra de estúdios pequenos não contam.
        </p>
        <p>
          São {companies.length} entradas, contando as variantes de nome que a IGDB registra para a
          mesma empresa, como &ldquo;Sony&rdquo; e &ldquo;Sony Interactive Entertainment&rdquo;.
          {!budgetVerified &&
            ' Os conglomerados entram por serem notórios: o orçamento AAA de cada um ainda não tem fonte anexada.'}
        </p>
      </Prose>
      <Disclosure summary={`Ver as ${companies.length} empresas`}>
        <div className="space-y-6">
          {groups.map(({ branch, title, companies: list }) => (
            <div key={branch} className="space-y-3">
              <h3 className="text-sm font-semibold text-light">
                {title} <span className="font-normal text-ash tabular-nums">({list.length})</span>
              </h3>
              <ul className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 xl:grid-cols-3">
                {list.map(({ name, note }) => (
                  <li key={name} className="leading-snug">
                    <span className="text-light">{name}</span>
                    {note && <span className="mt-0.5 block text-xs text-ash">{note}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Disclosure>
    </Section>
  );
}

const CONTROL_LABELS: Record<ControlledStudio['control'], string> = {
  wholly_owned: 'Integral',
  majority: 'Majoritário',
  acquired: 'Comprado, sem percentual',
};

const period = ({ since, until }: ControlledStudio) =>
  until ? `${formatDate(since)} a ${formatDate(until)}` : `Desde ${formatDate(since)}`;

// No celular, cada linha da tabela vira um bloco com o rótulo antes do valor; os papéis explícitos
// mantêm a tabela para o leitor de tela mesmo com o display trocado. O estilo das células fica na
// tabela, uma vez só, e não repetido em cada uma das linhas.
const STUDIOS_TABLE = cn(
  'w-full text-sm max-md:block max-md:[&_tbody]:block max-md:[&_tbody]:space-y-3',
  '[&_tbody_tr]:border-b [&_tbody_tr]:border-umbra-800 [&_tbody_tr:last-child]:border-0 max-md:[&_tbody_tr]:block max-md:[&_tbody_tr]:pb-3',
  '[&_tbody_th]:text-left [&_tbody_th]:font-semibold [&_tbody_th]:text-light max-md:[&_tbody_th]:block max-md:[&_tbody_th]:pb-1',
  '[&_td]:text-mist [&_td]:tabular-nums md:[&_td:nth-child(4)]:whitespace-nowrap',
  'max-md:[&_td]:grid max-md:[&_td]:grid-cols-[6.5rem_minmax(0,1fr)] max-md:[&_td]:gap-x-3 max-md:[&_td]:py-0.5 max-md:[&_td]:before:text-ash max-md:[&_td]:before:content-[attr(data-label)] max-md:[&_td:last-child]:block max-md:[&_td:last-child]:pt-1 max-md:[&_td:last-child]:before:content-none',
  'md:[&_tbody_:is(th,td)]:px-3 md:[&_tbody_:is(th,td)]:py-2.5 md:[&_tbody_:is(th,td)]:align-top',
);

export function ControlledStudiosSection({ rules }: { rules: IndieRules }) {
  const studios = rules.controlledStudios;
  return (
    <Section id="estudios-controlados">
      <Prose>
        <p>
          São os estúdios que pertencem a uma das grandes empresas, com controle integral ou
          majoritário. Um jogo do estúdio fica de fora só se saiu enquanto ele estava no grupo.
        </p>
        <p>
          Cada estúdio tem a data da compra, a da saída do grupo quando houve, e uma fonte pública:
          o anúncio da compra ou uma notícia da época. A empresa-mãe que a IGDB registra só sugere
          candidatos, porque ela erra nos dois sentidos; cada caso é conferido.
        </p>
      </Prose>
      <Disclosure summary={`Ver os ${studios.length} estúdios`}>
        <table role="table" className={STUDIOS_TABLE}>
          <caption className="sr-only">Estúdios controlados por grandes empresas</caption>
          <thead role="rowgroup" className="max-md:sr-only">
            <tr role="row" className="border-b border-umbra-800 text-left text-xs text-ash">
              {['Estúdio', 'Dona', 'Controle', 'Período', 'Fonte'].map((label) => (
                <th key={label} role="columnheader" scope="col" className="px-3 pb-2 font-semibold">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {studios.map((studio) => (
              <tr key={studio.name} role="row">
                <th role="rowheader" scope="row">
                  {studio.name}
                </th>
                <td role="cell" data-label="Dona">
                  {studio.owner}
                </td>
                <td role="cell" data-label="Controle">
                  {CONTROL_LABELS[studio.control]}
                </td>
                <td role="cell" data-label="Período">
                  {period(studio)}
                </td>
                <td role="cell" data-label="Fonte">
                  <SourceLink href={studio.source} about={studio.name} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-xs text-ash">
          Quando a fonte não traz o dia ou o mês, a data registrada é o primeiro dia do período.
        </p>
      </Disclosure>
    </Section>
  );
}

export function OverridesSection({ rules }: { rules: IndieRules }) {
  const entries: { list: string; tone: 'lume' | 'moon'; override: Override }[] = [
    ...rules.alwaysInclude.map((override) => ({
      list: 'Sempre manter',
      tone: 'lume' as const,
      override,
    })),
    ...rules.alwaysExclude.map((override) => ({
      list: 'Sempre excluir',
      tone: 'moon' as const,
      override,
    })),
  ];
  return (
    <Section id="excecoes">
      <Prose>
        <p>
          Duas listas corrigem erros de classificação. &ldquo;Sempre manter&rdquo; é para o jogo de
          estúdio independente que um crédito errado da IGDB tiraria do catálogo; &ldquo;sempre
          excluir&rdquo;, para o jogo marcado como indie com orçamento ou produção AAA documentados.
        </p>
        <p>
          Cada entrada tem motivo, fonte pública e data, e as duas listas juntas não passam de{' '}
          {rules.maxOverrides}: se passarem, o problema é a regra, não os casos. As exceções nunca
          passam por cima do filtro de conteúdo, da ficha completa nem do sinal de interesse.
        </p>
      </Prose>
      <ul className="grid gap-4 md:grid-cols-2">
        {entries.map(({ list, tone, override }) => (
          <li
            key={override.game}
            className="space-y-2.5 rounded-lg bg-umbra-850 p-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <Badge tone={tone}>{list}</Badge>
              <h3 className="font-semibold text-light">{override.game}</h3>
            </div>
            <p className="text-sm leading-relaxed text-mist">{override.reason}</p>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ash">
              <span className="tabular-nums">Decidido em {formatDate(override.decidedAt)}</span>
              <SourceLink href={override.source} about={override.game} />
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function NeutralitySection() {
  return (
    <Section id="neutralidade">
      <Prose>
        <p>
          Nada que um estúdio faça muda a pontuação ou a ordem de um jogo: não há anúncio, destaque
          pago nem link de afiliado. As únicas inclusões e exclusões manuais do catálogo são as
          exceções acima, todas listadas com motivo e fonte.
        </p>
      </Prose>
    </Section>
  );
}
