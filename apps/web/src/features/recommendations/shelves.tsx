import type { Recommendation } from '@indie/contracts';
import { ArrowRight, Sunrise } from 'lucide-react';
import Link from 'next/link';
import { GameTile } from '@/features/games/game-tile';
import { GAME_SLUG_ATTRIBUTE } from '@/features/metrics/game-slug-attribute';
import { cn } from '@/lib/utils';

// O título da lista com a parte que muda (o jogo ou o atributo) acesa; o texto do título é o mesmo.
export function ListTitle({ lead, accent }: { lead: string; accent: string }) {
  return (
    <>
      {lead}
      {accent && <span className="text-lume">{accent}</span>}
    </>
  );
}

// "Ver mais" com a seta âmbar, que anda 3 px no hover; o nome da lista vai só para o leitor de tela.
export function MoreLink({
  href,
  title,
  className,
}: {
  href: string;
  title: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'group inline-flex min-h-10 items-center gap-2 px-1 text-sm font-semibold',
        className,
      )}
    >
      Ver mais<span className="sr-only">: {title}</span>
      <ArrowRight
        aria-hidden
        className="size-4.5 text-lume transition-[translate] duration-160 group-hover:translate-x-0.75"
      />
    </Link>
  );
}

// Abaixo de 1280 px, uma fileira rolável com encaixe até a borda da tela (capas de 132 px no
// celular e 150 px no tablet); a partir daí, uma grade de 6 colunas, com as 5 capas e o card de fim,
// que para em 1680 px, alinhada à esquerda. As capas entram em cascata; a chave do bloco é o modo,
// então a cascata volta a cada troca.
const ROW = cn(
  'enter-stagger -mx-gutter flex snap-x snap-mandatory scroll-px-gutter gap-3 overflow-x-auto px-gutter pt-1 pb-3',
  'md:gap-4 xl:mx-0 xl:grid xl:max-w-[105rem] xl:grid-cols-6 xl:gap-5 xl:overflow-visible xl:p-0 min-[105rem]:gap-6',
);
const CELL = 'w-33 shrink-0 snap-start md:w-37.5 xl:w-auto';

export function ShelfRow({
  items,
  more,
}: {
  items: readonly Recommendation[];
  more: { href: string; title: string } | null;
}) {
  return (
    <ul className={ROW}>
      {items.map(({ game }) => (
        <li key={game.slug} {...{ [GAME_SLUG_ATTRIBUTE]: game.slug }} className={CELL}>
          <GameTile game={game} badges={false} />
        </li>
      ))}
      {more && (
        <li className={CELL}>
          <EndCard {...more} />
        </li>
      )}
    </ul>
  );
}

// No fim da fileira, um segundo caminho para o "ver mais", no formato de uma capa.
function EndCard({ href, title }: { href: string; title: string }) {
  return (
    <Link
      href={href}
      className="group flex aspect-264/374 flex-col justify-between rounded-xl bg-umbra-850 p-4 text-light shadow-[inset_0_0_0_1px_var(--color-umbra-700)] transition-[background-color,box-shadow] duration-280 hover:bg-umbra-800 hover:shadow-[inset_0_0_0_1px_rgb(255_181_71/0.4),0_12px_32px_-12px_rgb(255_181_71/0.35)] focus-visible:bg-umbra-800 md:p-4.5"
    >
      <span className="grid size-11 place-items-center rounded-full bg-umbra-700 text-lume">
        <ArrowRight
          aria-hidden
          className="size-5 transition-[translate] duration-160 group-hover:translate-x-1"
        />
      </span>
      <span className="flex flex-col gap-1.5">
        <span className="text-[0.9375rem] leading-tight font-semibold">Ver a lista toda</span>
        <span className="line-clamp-3 text-xs text-ash">{title}</span>
      </span>
    </Link>
  );
}

const NO_DATE = 'Sem data';

// A API manda "Em breve" pela afinidade, com os datados antes dos sem data (B-111). Na linha do
// tempo, os jogos mostrados vão pela data prevista, e os sem data ficam no fim, na ordem da API.
export function byReleaseDate(items: readonly Recommendation[]): Recommendation[] {
  return items.toSorted((a, b) => {
    const [first, second] = [a.game.firstReleaseDate, b.game.firstReleaseDate];
    if (first === second) return 0;
    if (first === null) return 1;
    if (second === null) return -1;
    return first < second ? -1 : 1;
  });
}

const yearOf = ({ game }: Recommendation) => game.firstReleaseDate?.slice(0, 4) ?? NO_DATE;

// "Em breve no seu gosto": uma faixa âmbar com a linha do tempo. A lista já vem com os datados antes
// dos sem data, em ordem (B-111), então cada ano aparece uma vez, aceso em cima do primeiro jogo
// dele. Cada capa leva a data no lugar do ano e do gênero. Abaixo de 1280 px, a linha rola com as
// capas.
export function UpcomingTimeline({ items }: { items: readonly Recommendation[] }) {
  return (
    <div className="relative -mx-4 overflow-x-auto px-4 md:-mx-6 md:px-6 xl:mx-0 xl:overflow-visible xl:px-0">
      <ul className="enter-stagger relative flex w-max snap-x snap-mandatory gap-3 pt-11 pb-3 before:absolute before:inset-x-0 before:top-[18px] before:h-px before:bg-[linear-gradient(90deg,rgb(255_181_71/0.5),rgb(255_181_71/0.12))] md:gap-4 xl:grid xl:w-auto xl:max-w-[105rem] xl:grid-cols-5 xl:gap-5 xl:pb-0 min-[105rem]:gap-6">
        {items.map((item, index) => {
          const year = yearOf(item);
          const marked = index === 0 || yearOf(items[index - 1]!) !== year;
          return (
            <li
              key={item.game.slug}
              {...{ [GAME_SLUG_ATTRIBUTE]: item.game.slug }}
              className="relative w-33 shrink-0 snap-start md:w-37.5 xl:w-auto"
            >
              {marked && (
                <span
                  aria-hidden="true"
                  className="absolute -top-11 left-0 flex items-center gap-2 text-xs font-bold tracking-[0.08em] whitespace-nowrap text-lume-bright before:size-2.25 before:rounded-full before:bg-lume before:shadow-[0_0_12px_rgb(255_181_71/0.8)]"
                >
                  {year}
                </span>
              )}
              <GameTile game={item.game} badges={false} release />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// A faixa de "Em breve": raio de 28 px, degradê âmbar e borda âmbar a 10%, com o sol nascendo no
// título; a capa se alinha com as das outras prateleiras.
export const UPCOMING_BAND =
  'rounded-[28px] bg-[linear-gradient(180deg,rgb(255_181_71/0.07),rgb(255_181_71/0.015))] p-4 shadow-[inset_0_0_0_1px_rgb(255_181_71/0.1)] -mx-4 md:-mx-6 md:p-6 xl:-mx-8 xl:p-8';

export function UpcomingIcon() {
  return <Sunrise aria-hidden strokeWidth={1.5} className="size-6.5 shrink-0 text-lume" />;
}
