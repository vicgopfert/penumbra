import { GAMES_SEARCH_MAX_LENGTH } from '@indie/contracts';
import { Search } from 'lucide-react';
import Form from 'next/form';
import { CATALOG_FORM_ID } from './catalog-choices';
import { CATALOG_PATH } from './search-params';

// A busca pelo nome, no topo do catálogo: fica fora do formulário dos filtros e se liga a ele pelo
// atributo form, então o Enter envia a busca com os filtros. Sem o formulário (filtros inválidos ou
// API fora do ar), ela tem o próprio.
export function CatalogSearch({
  value,
  standalone = false,
}: {
  value: string | undefined;
  standalone?: boolean;
}) {
  const field = (
    <div className="relative max-w-160">
      <label htmlFor="catalog-q" className="sr-only">
        Buscar pelo nome
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4.5 size-5 -translate-y-1/2 text-ash"
      />
      <input
        id="catalog-q"
        type="search"
        name="q"
        form={standalone ? undefined : CATALOG_FORM_ID}
        defaultValue={value ?? ''}
        maxLength={GAMES_SEARCH_MAX_LENGTH}
        placeholder="Buscar pelo nome"
        className="h-12 w-full rounded-full bg-umbra-850 pr-4.5 pl-12.5 text-base text-light shadow-[inset_0_0_0_1px_var(--color-field-border)] transition-[box-shadow] duration-160 ease-standard outline-none placeholder:text-ash focus-visible:shadow-[inset_0_0_0_1px_var(--color-lume),0_0_0_4px_rgb(255_181_71/0.25)] md:h-13"
      />
    </div>
  );
  return standalone ? <Form action={CATALOG_PATH}>{field}</Form> : field;
}
