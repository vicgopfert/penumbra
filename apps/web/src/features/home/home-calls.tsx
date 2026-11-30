import { PREFERENCES_MIN } from '@indie/contracts';
import { Button } from '@/components/ui/button';
import { CATALOG_PATH } from '@/features/catalog/search-params';
import { RECOMMENDATIONS_PATH } from '@/features/recommendations/lists';
import { withRedirect } from '@/lib/safe-redirect';
import { HomeLink } from './home-links';

// Até o B-105 ("experimentar sem conta"), a chamada principal leva ao cadastro, que segue para a
// partida a frio e dela para as recomendações.
export const SIGN_UP_HREF = withRedirect('/cadastrar', RECOMMENDATIONS_PATH);

export function SignUpButton() {
  return (
    <Button asChild size="lg">
      <HomeLink href={SIGN_UP_HREF} homeTarget="SIGN_UP">
        Criar conta e escolher meus gostos
      </HomeLink>
    </Button>
  );
}

export function SignUpNote() {
  return (
    <p className="text-sm text-muted-foreground">
      É grátis. Você escolhe pelo menos {PREFERENCES_MIN} gêneros, temas ou etiquetas e recebe a
      lista.
    </p>
  );
}

export function CatalogButton() {
  return (
    <Button asChild size="lg" variant="outline">
      <HomeLink href={CATALOG_PATH} homeTarget="CATALOG">
        Ver o catálogo
      </HomeLink>
    </Button>
  );
}
