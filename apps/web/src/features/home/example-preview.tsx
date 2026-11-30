import { CoverRow } from '@/features/games/cover-row';
import { SimilarGameCaption } from '@/features/games/similar-game-caption';
import { SignUpButton } from './home-calls';
import { HOME_EXAMPLE_GAMES, HOME_EXAMPLE_SOURCE } from './home-example';
import { HomeClickArea, HomeLink } from './home-links';

// Sem sessão: um exemplo fixo, para a página não depender da API acordada.
export function ExamplePreview() {
  const { slug, name } = HOME_EXAMPLE_SOURCE;
  return (
    <section aria-labelledby="home-example" className="space-y-4">
      <h2 id="home-example" className="text-xl font-semibold">
        Um exemplo real
      </h2>
      <p>
        Exemplo: jogos parecidos com {name} e o que eles têm em comum. Com uma conta, a lista é
        montada com o seu gosto.
      </p>
      <HomeClickArea homeTarget="EXAMPLE_GAME">
        <CoverRow items={HOME_EXAMPLE_GAMES} caption={SimilarGameCaption} />
      </HomeClickArea>
      <p className="text-sm">
        <HomeLink href={`/jogos/${slug}`} homeTarget="EXAMPLE_SOURCE" className="underline">
          Ver a ficha de {name}
        </HomeLink>
      </p>
      <SignUpButton />
    </section>
  );
}
