import { DISCOVERY_MODE_TEXTS } from '@/features/recommendations/modes';

const modeNames = DISCOVERY_MODE_TEXTS.map(({ name }) => name);
const MODES_SENTENCE = `${modeNames.slice(0, -1).join(', ')} e ${modeNames.at(-1)}`;

// As três provas da proposta de valor, abaixo do topo.
export function HomeProofs() {
  return (
    <section aria-label="Por que a Penumbra">
      <ul className="measure space-y-2">
        <li>
          <strong>Com motivo.</strong> Cada recomendação diz o que o jogo tem em comum com o seu
          gosto: gêneros, temas e etiquetas.
        </li>
        <li>
          <strong>Você escolhe o quanto fugir do óbvio.</strong> Três modos: {MODES_SENTENCE}.
        </li>
        <li>
          <strong>Tem português? Onde jogar?</strong> A ficha de cada jogo responde, com as
          plataformas e as lojas.
        </li>
      </ul>
    </section>
  );
}
