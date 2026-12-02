import { TRY_CHOICES_MAX, TRY_CHOICES_MIN } from '@indie/contracts';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CATALOG_PATH } from '@/features/catalog/search-params';
import { TRY_PATH } from '@/features/try/paths';
import { cn } from '@/lib/utils';
import { HomeLink } from './home-links';

// A chamada principal leva ao "experimentar sem conta" (B-105). Abaixo de 360 px, o texto quebra em
// duas linhas em vez de passar da tela; num espaço mais estreito, como o fecho, wrap diz a partir de
// onde quebra.
export const TRY_WRAP_SMALL = 'max-sm:h-auto max-sm:min-h-13 max-sm:py-3 max-sm:whitespace-normal';

export function TryButton({ wrap }: { wrap?: string }) {
  return (
    <Button
      asChild
      size="lg"
      className={cn(
        'max-w-full max-[22.5rem]:h-auto max-[22.5rem]:min-h-13 max-[22.5rem]:py-3 max-[22.5rem]:whitespace-normal',
        wrap,
      )}
    >
      <HomeLink href={TRY_PATH} homeTarget="TRY">
        Experimentar com {TRY_CHOICES_MIN} jogos ou gostos
        <ArrowRight aria-hidden />
      </HomeLink>
    </Button>
  );
}

export function TryNote() {
  return (
    <p className="text-sm text-ash">
      Sem conta. Escolha de {TRY_CHOICES_MIN} a {TRY_CHOICES_MAX} jogos ou gostos e veja a lista,
      com o motivo de cada jogo.
    </p>
  );
}

// No fecho, com sessão: o catálogo como chamada principal, com outro nome para não repetir o link do
// topo.
export function ExploreCatalogButton() {
  return (
    <Button asChild size="lg">
      <HomeLink href={CATALOG_PATH} homeTarget="CATALOG">
        <LayoutGrid aria-hidden />
        Explorar o catálogo
      </HomeLink>
    </Button>
  );
}

export function CatalogButton() {
  return (
    <Button asChild size="lg" variant="outline">
      <HomeLink href={CATALOG_PATH} homeTarget="CATALOG">
        <LayoutGrid aria-hidden />
        Ver o catálogo
      </HomeLink>
    </Button>
  );
}
