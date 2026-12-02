import { AccountCall } from './account-call';
import { CatalogButton, TryButton, TryNote } from './home-calls';

export const HOME_HEADLINE =
  'Descubra indies parecidos com os que você gosta, sabendo por quê e escolhendo o quanto fugir do óbvio';

// O título fica inteiro para o leitor de tela e para a busca; na tela, a primeira oração vem no
// tamanho cheio, em duas linhas (de 1280 a 1399 px, a 66 px, para caber ao lado da prévia), e o resto desce para a Fraunces menor, com o "fugir do óbvio" aceso.
const [HEADLINE_LEAD, HEADLINE_REST] = splitAfterFirstComma(HOME_HEADLINE);
const HIGHLIGHT = 'fugir do óbvio';

// O topo cabe sem rolar a 390 px: só texto e chamadas, sem imagem. Com o cookie da sessão, a
// chamada principal depende da conta e é decidida no navegador.
export function HomeHero({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="home-headline" className="space-y-6">
      <p className="eyebrow text-mist">Descoberta de jogos independentes</p>
      <h1 id="home-headline" className="font-display tracking-[-0.02em]">
        <span className="title-display block xl:max-[1399px]:[font-size:4.125rem]">
          {HEADLINE_LEAD}
        </span>{' '}
        <span className="mt-3.5 block text-[clamp(1.25rem,1.03rem+0.9vw,1.75rem)] leading-[1.3] font-medium text-mist">
          <Highlighted text={HEADLINE_REST} highlight={HIGHLIGHT} />
        </span>
      </h1>
      <div className="space-y-3 pt-2">
        <div className="flex flex-wrap gap-3">
          {signedIn ? <AccountCall /> : <TryButton />}
          <CatalogButton />
        </div>
        {!signedIn && <TryNote />}
      </div>
    </section>
  );
}

function Highlighted({ text, highlight }: { text: string; highlight: string }) {
  const at = text.lastIndexOf(highlight);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className="whitespace-nowrap text-lume">{highlight}</span>
      {text.slice(at + highlight.length)}
    </>
  );
}

function splitAfterFirstComma(text: string): [string, string] {
  const at = text.indexOf(',');
  return at < 0 ? [text, ''] : [text.slice(0, at + 1), text.slice(at + 1).trim()];
}
