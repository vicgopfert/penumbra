import { TRY_CHOICES_MAX, TRY_CHOICES_MIN } from '@indie/contracts';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CATALOG_PATH } from '@/features/catalog/search-params';
import { TRY_PATH } from '@/features/try/paths';
import { HomeLink } from './home-links';

// A chamada principal leva ao "experimentar sem conta" (B-105).
export function TryButton() {
  return (
    <Button asChild size="lg">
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
