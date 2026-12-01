import { Lightbulb } from 'lucide-react';
import { ExampleConstellation } from './example-constellation';
import { HOME_EXAMPLE_GAMES, HOME_EXAMPLE_SOURCE } from './home-example';
import { HomeLink } from './home-links';
import { sharedTerm } from './shared-term';

// Sem sessão: um exemplo fixo, para a página não depender da API acordada. No desktop, é a imagem
// do topo; no celular, vem logo abaixo dele.
export function ExamplePreview() {
  const { slug, name } = HOME_EXAMPLE_SOURCE;
  const shared = sharedTerm(HOME_EXAMPLE_GAMES);
  return (
    <section aria-labelledby="home-example" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id="home-example" className="eyebrow text-mist">
          Um exemplo real
        </h2>
        {shared && (
          <p className="flex items-center gap-1.5 text-[0.8125rem] text-lume-bright">
            <Lightbulb aria-hidden className="size-4 shrink-0 self-center" />
            Todos têm {shared.name}
          </p>
        )}
      </div>
      <ExampleConstellation
        games={HOME_EXAMPLE_GAMES}
        source={HOME_EXAMPLE_SOURCE}
        shared={shared}
      />
      <div className="space-y-1 text-sm text-mist md:text-center">
        <p>
          Exemplo: jogos parecidos com {name} e o que eles têm em comum. Com uma conta, a lista é
          montada com o seu gosto.
        </p>
        <p>
          <HomeLink
            href={`/jogos/${slug}`}
            homeTarget="EXAMPLE_SOURCE"
            className="text-light underline underline-offset-3"
          >
            Ver a ficha de {name}
          </HomeLink>
        </p>
      </div>
    </section>
  );
}
