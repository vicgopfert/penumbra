import { STEAM_REVIEWS_MIN_FOR_SCORE } from '@/features/games/steam-reviews';
import { Eclipse } from '@/components/brand/eclipse';
import { MODE_ECLIPSE } from '@/features/recommendations/mode-eclipse';
import { DISCOVERY_MODE_TEXTS } from '@/features/recommendations/modes';
import { Disclosure, formatNumber, Prose, Section, Strong, Subsection } from './how-it-works-parts';
import type { RecommendationNumbers } from './rules';

// Como a recomendação funciona (docs/recomendacao.md), com os nomes e as frases dos modos de
// modes.ts e os números do arquivo de recomendação em vigor.

const modeName = (mode: (typeof DISCOVERY_MODE_TEXTS)[number]['mode']) =>
  DISCOVERY_MODE_TEXTS.find((text) => text.mode === mode)!.name;

const percent = (share: number) => `${Math.round(share * 100)}%`;

export function RecommendationSection({ numbers }: { numbers: RecommendationNumbers }) {
  const { listBonus, popularityWeight, blockShares, anchors } = numbers;
  return (
    <Section id="recomendacoes">
      <Subsection title="O seu perfil">
        <p>
          Cada jogo é descrito pelos gêneros e temas da IGDB e pelas etiquetas da comunidade da
          Steam; os atributos raros pesam mais que os comuns. O seu perfil soma os jogos que você
          avaliou ou guardou: notas 4 e 5 puxam para os atributos do jogo, 1 e 2 afastam deles, e 3
          é neutra. Estar em favoritos, concluídos ou &ldquo;quero jogar&rdquo; também soma. Os
          gostos que você escolhe no início entram no perfil do mesmo jeito.
        </p>
        <p>
          Nas recomendações, cada jogo tem três ações: &ldquo;Quero jogar&rdquo; o guarda nessa
          lista; &ldquo;Já joguei&rdquo; pede uma nota de 1 a 5 e, se você quiser, o põe nos
          concluídos; e &ldquo;Não me interessa&rdquo; só tira o jogo das recomendações, sem mudar o
          seu perfil. Os jogos ocultados ficam no seu perfil, de onde voltam quando você quiser.
        </p>
      </Subsection>
      <Subsection title="A afinidade">
        <p>
          A afinidade compara o seu perfil com cada jogo: mede o quanto os dois apontam para os
          mesmos atributos, de 0 a 1, sem depender de quantos atributos cada um tem (é o cosseno
          entre os dois). Só entram os jogos que você ainda não avaliou, guardou nem ocultou, e com
          pelo menos um atributo a favor do seu gosto.
        </p>
      </Subsection>
      <Subsection title="Os três modos">
        <p>
          O modo decide quanto pesa a popularidade, medida por quantas pessoas marcaram o jogo como
          &ldquo;quero jogar&rdquo; na IGDB.
        </p>
        <ul className="space-y-3 pt-1">
          {DISCOVERY_MODE_TEXTS.map(({ mode, name, description }) => (
            <li
              key={mode}
              className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3 [--eclipse-shadow:var(--color-umbra-900)]"
            >
              <Eclipse {...MODE_ECLIPSE[mode]} className="mt-0.5 size-5" />
              <span>
                <Strong>{name}.</Strong> {description}
              </span>
            </li>
          ))}
        </ul>
      </Subsection>
      <Subsection title="O motivo">
        <p>
          Cada recomendação mostra o que o jogo tem em comum com o seu gosto: até 3 atributos, os
          que mais contribuíram para a afinidade. Palavras-chave soltas nunca viram motivo. No modo{' '}
          {modeName('DISCOVERY')}, o selo &ldquo;Pérola escondida&rdquo; marca o jogo que só entrou
          por causa do modo (pela afinidade sozinha, ele ficaria de fora) e tem 80% ou mais de
          análises positivas, também na nota ajustada.
        </p>
        <p>
          Se você deu nota {anchors.likedMinScore} ou mais a algum jogo, ou o pôs nos favoritos, o
          motivo também cita até 2 desses jogos que se parecem com o recomendado: &ldquo;Parecido
          com Celeste e Hollow Knight&rdquo;. Só entra o jogo com afinidade de pelo menos{' '}
          {formatNumber(anchors.minSimilarity)} com o recomendado, como nos jogos parecidos da
          ficha, e vêm primeiro os que mais contribuem, pela nota e pela semelhança. Nas prateleiras
          &ldquo;Porque você gostou de&rdquo;, que já dizem o jogo no título, as capas mostram os
          atributos.
        </p>
        <p>
          Jogos com análises da Steam muito negativas ficam fora das recomendações, em todos os
          modos: com {STEAM_REVIEWS_MIN_FOR_SCORE} análises ou mais, a nota ajustada precisa chegar
          a 40% de positivas. A nota ajustada aproxima da média do catálogo os jogos com poucas
          análises, para não punir quem ainda é pouco conhecido. Jogos com menos de{' '}
          {STEAM_REVIEWS_MIN_FOR_SCORE} análises, os anunciados e os que não estão na Steam não são
          cortados.
        </p>
      </Subsection>
      <Subsection title="Prateleiras, empates e perfil vazio">
        <p>
          Além da lista principal, a visão geral tem prateleiras por um gosto seu (&ldquo;Porque
          você curte…&rdquo;) e pelos jogos de que você mais gostou, montadas do mesmo jeito.
        </p>
        <p>
          A lista principal só tem jogos que você já pode jogar: lançados ou em acesso antecipado.
          Os anunciados ficam em &ldquo;Em breve no seu gosto&rdquo;, logo abaixo dela.
        </p>
        <p>
          Jogos empatados são ordenados por um sorteio fixo para cada pessoa: a ordem não muda de
          uma visita para outra, mas muda de uma pessoa para outra, e a popularidade não decide o
          empate. Com um perfil ainda sem nenhum gosto a favor, a lista mostra os jogos mais
          conhecidos dos gêneros e temas que você escolheu.
        </p>
      </Subsection>
      <div className="measure">
        <Disclosure summary="Os números">
          <dl className="space-y-4 text-sm leading-relaxed">
            <div>
              <dt className="font-semibold text-light">Peso de um jogo no perfil</dt>
              <dd className="text-mist">
                Nota − 3, mais {formatNumber(listBonus.favorite)} em favoritos,{' '}
                {formatNumber(listBonus.completed)} em concluídos e{' '}
                {formatNumber(listBonus.wantToPlay)} em &ldquo;quero jogar&rdquo;.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-light">Partes da descrição de cada jogo</dt>
              <dd className="text-mist">
                Gêneros {percent(blockShares.genre)}, temas {percent(blockShares.theme)} e etiquetas{' '}
                {percent(blockShares.tag)}, cada parte normalizada à parte (TF-IDF).
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-light">Pontuação</dt>
              <dd className="text-mist">
                Afinidade − λ × popularidade, com a popularidade de 0 a 1 em escala logarítmica. λ:{' '}
                {DISCOVERY_MODE_TEXTS.map(({ mode, name }) => (
                  <span key={mode}>
                    {name} {formatNumber(popularityWeight[mode])}
                    {mode === 'DISCOVERY' ? '.' : '; '}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
        </Disclosure>
      </div>
    </Section>
  );
}

export function SimilarGamesSection({ numbers }: { numbers: RecommendationNumbers }) {
  const { size, minItems, minSimilarity } = numbers.similar;
  return (
    <Section id="semelhantes">
      <Prose>
        <p>
          A ficha de cada jogo mostra até {size} jogos parecidos com ele, pela mesma afinidade, só
          entre os dois jogos e sem a popularidade: a lista é a mesma para qualquer pessoa, com ou
          sem conta. Só entra o jogo com afinidade de pelo menos {formatNumber(minSimilarity)} com o
          da ficha; com menos de {minItems} jogos assim, a seção não aparece. Abaixo de cada um,
          &ldquo;Em comum&rdquo; mostra até 3 atributos que os dois compartilham.
        </p>
      </Prose>
    </Section>
  );
}

const DATA_SOURCES: { title: string; text: string }[] = [
  {
    title: 'Fichas, capas, capturas, artes e trailers',
    text: 'da IGDB. As imagens vêm da própria IGDB; os trailers, do YouTube, só quando você pede para ver.',
  },
  {
    title: 'Etiquetas',
    text: 'as da comunidade da Steam, pelo id da Steam que a IGDB registra.',
  },
  {
    title: 'Plataformas e lojas',
    text: 'da IGDB e do id da Steam. As lojas aparecem em ordem alfabética, com o link que a IGDB registra ou o da Steam montado pelo id, sem link de afiliado.',
  },
  {
    title: 'Situação e data de lançamento',
    text: 'o jogo está em acesso antecipado quando a loja da Steam o mostra assim, pelo id da Steam; sem a Steam, quando a IGDB o marca como acesso antecipado. Nos outros casos, a data da IGDB separa os lançados dos “Em breve”. A data aparece com a precisão que a IGDB informa: o dia, o mês, o trimestre ou só o ano. Uma alfa ou beta aberta fora da Steam, que a IGDB não marca como acesso antecipado, continua como “Em breve”.',
  },
  {
    title: 'Popularidade',
    text: 'quantas pessoas marcaram o jogo como “quero jogar” na IGDB.',
  },
  {
    title: 'Análises da Steam',
    text: `o total e a porcentagem de positivas que a própria loja da Steam mostra na página do jogo, pelo mesmo id das etiquetas. Como na Steam, só contam as compras feitas nela, a porcentagem vem arredondada e, abaixo de ${STEAM_REVIEWS_MIN_FOR_SCORE} análises, aparece só “Poucas análises”. As análises também decidem o piso de qualidade e a pérola escondida das recomendações.`,
  },
  {
    title: 'Atualização',
    text: 'o catálogo é atualizado toda noite, pela regra desta página.',
  },
];

export function DataSourcesSection() {
  return (
    <Section id="dados">
      <ul className="measure space-y-3 leading-relaxed text-mist">
        {DATA_SOURCES.map(({ title, text }) => (
          <li key={title}>
            <Strong>{title}:</Strong> {text}
          </li>
        ))}
      </ul>
    </Section>
  );
}
