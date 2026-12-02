import { Lightbulb } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ExampleConstellation } from './example-constellation';
import { HOME_EXAMPLE_GAMES, HOME_EXAMPLE_SOURCE } from './home-example';
import { HomeLink } from './home-links';
import { ORBIT_WIDTH } from './home-orbit';
import { sharedTerm } from './shared-term';

// Sem sessão: um exemplo fixo, para a página não depender da API acordada. É a coluna da direita
// do topo, com a mesma moldura do "Para você" com sessão.
export function ExamplePreview() {
  const { slug, name } = HOME_EXAMPLE_SOURCE;
  const shared = sharedTerm(HOME_EXAMPLE_GAMES);
  return (
    <section aria-labelledby="home-example" className="space-y-4">
      <div
        className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-2', ORBIT_WIDTH)}
      >
        <h2 id="home-example" className="eyebrow text-mist">
          Um exemplo real
        </h2>
        {shared && (
          <p className="flex items-center gap-1.5 text-[0.8125rem] leading-[1.2] text-lume-bright">
            <Lightbulb aria-hidden className="size-3.5 shrink-0" />
            Todos têm {shared.name}
          </p>
        )}
      </div>
      <ExampleConstellation
        games={HOME_EXAMPLE_GAMES}
        source={HOME_EXAMPLE_SOURCE}
        shared={shared}
      />
      <div className={cn('space-y-1 text-sm text-mist', ORBIT_WIDTH)}>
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
