import { DISCOVERY_MODE_TEXTS } from '@/features/recommendations/modes';
import { AccountCall } from './account-call';
import { CatalogButton, SignUpButton, SignUpNote } from './home-calls';

export const HOME_HEADLINE =
  'Descubra indies parecidos com os que você gosta, sabendo por quê e escolhendo o quanto fugir do óbvio';

const modeNames = DISCOVERY_MODE_TEXTS.map(({ name }) => name);
const MODES_SENTENCE = `${modeNames.slice(0, -1).join(', ')} e ${modeNames.at(-1)}`;

// O topo cabe sem rolar a 390 px: sem imagem, com as chamadas logo depois das provas. Com o cookie
// da sessão, a chamada principal depende da conta e é decidida no navegador.
export function HomeHero({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="home-headline" className="space-y-4">
      <h1 id="home-headline" className="text-2xl font-semibold">
        {HOME_HEADLINE}
      </h1>
      <ul className="space-y-2">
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
      <div className="space-y-2">
        <div className="flex flex-wrap gap-3">
          {signedIn ? <AccountCall /> : <SignUpButton />}
          <CatalogButton />
        </div>
        {!signedIn && <SignUpNote />}
      </div>
    </section>
  );
}
