import type { SteamReviews } from '@indie/contracts';
import { ThumbsUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { externalLink } from './external-link';

// Abaixo de 10 análises a Steam não dá nota, e a Penumbra também não (B-108).
export const STEAM_REVIEWS_MIN_FOR_SCORE = 10;

const count = (total: number) => total.toLocaleString('pt-BR');
const reviewsWord = (total: number) => (total === 1 ? 'análise' : 'análises');

export function steamReviewsText({ total, percentPositive }: SteamReviews) {
  if (total < STEAM_REVIEWS_MIN_FOR_SCORE) {
    return {
      short: `Poucas análises (${count(total)})`,
      full: `Poucas análises na Steam: ${count(total)}`,
    };
  }
  return {
    short: `${percentPositive}% positivas (${count(total)})`,
    full: `${percentPositive}% positivas em ${count(total)} ${reviewsWord(total)} da Steam`,
  };
}

// Nos metadados da Linha e do Destaque: o texto curto à vista e a frase inteira para o leitor de
// tela. Sem análises, nada aparece.
export function SteamReviewsMeta({ reviews }: { reviews: SteamReviews | null }) {
  if (!reviews) return null;
  const { short, full } = steamReviewsText(reviews);
  return (
    <p className="inline-flex items-center gap-1.5 tabular-nums">
      <ThumbsUp aria-hidden className="size-3.5 shrink-0" />
      <span aria-hidden>{short}</span>
      <span className="sr-only">{full}</span>
    </p>
  );
}

// Na ficha: a frase inteira e a atribuição, que leva à página do jogo na loja, sem sugerir endosso
// da Valve, como nas etiquetas.
export function SteamReviewsLine({
  reviews,
  steamAppId,
  className,
}: {
  reviews: SteamReviews | null;
  steamAppId: number | null;
  className?: string;
}) {
  if (!reviews) return null;
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-sm', className)}>
      <span className="inline-flex items-center gap-1.5 tabular-nums text-light">
        <ThumbsUp aria-hidden className="size-4 shrink-0 text-lume" />
        {steamReviewsText(reviews).full}
      </span>
      {steamAppId !== null && (
        <a
          href={`https://store.steampowered.com/app/${steamAppId}`}
          {...externalLink}
          aria-label="Ver na Steam (abre em nova aba)"
          className="text-ash underline underline-offset-2 hover:text-light"
        >
          Ver na Steam
        </a>
      )}
    </p>
  );
}
