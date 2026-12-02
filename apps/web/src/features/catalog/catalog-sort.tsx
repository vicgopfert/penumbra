'use client';

import { Check, ChevronDown, ListFilter } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CATALOG_FORM_ID, CATALOG_SORT_ID, SORT_CHOICES } from './catalog-choices';

// O menu "Ordenar" (identidade, "Catálogo"): um botão que abre um popover nativo com as opções em
// rádios, ligados ao formulário dos filtros pelo atributo form. Sem JavaScript, o popover abre e a
// escolha vale no "Filtrar"; com JavaScript, escolher já envia. O popover se prende ao botão pelo
// posicionamento por âncora; onde ele não existe, aparece no centro da tela.
export function CatalogSort({ sort, className }: { sort: string; className?: string }) {
  const current = SORT_CHOICES.find(({ value }) => value === sort) ?? SORT_CHOICES[0]!;

  return (
    <div className={className}>
      <button
        type="button"
        popoverTarget={CATALOG_SORT_ID}
        className={cn(
          buttonVariants({ variant: 'outline' }),
          'w-full [anchor-name:--catalog-sort] lg:h-10 lg:w-auto lg:text-sm',
        )}
      >
        <ListFilter aria-hidden />
        <span>
          <span className="max-lg:sr-only">Ordenar:</span>{' '}
          <span className="lg:text-lume-bright">{current.label}</span>
        </span>
        <ChevronDown aria-hidden className="size-4" />
      </button>
      <div
        id={CATALOG_SORT_ID}
        popover="auto"
        className="w-60 rounded-lg border-0 bg-umbra-800 p-2 text-light shadow-[inset_0_0_0_1px_var(--color-line),0_24px_48px_-12px_rgb(0_0_0/0.6)] [position-anchor:--catalog-sort] [position-area:bottom_span-left] [position-try-fallbacks:flip-block] supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:mt-2"
      >
        <fieldset className="flex flex-col gap-0.5">
          <legend className="sr-only">Ordenar por</legend>
          {SORT_CHOICES.map((choice) => (
            <label
              key={choice.value}
              className="group flex min-h-10 items-center gap-3 rounded-md px-2.5 text-sm transition-colors duration-100 hover:bg-umbra-700 has-checked:font-semibold has-checked:text-lume-bright has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-lume"
            >
              <input
                type="radio"
                name="sort"
                value={choice.value}
                form={CATALOG_FORM_ID}
                defaultChecked={choice.value === current.value}
                onChange={(event) => {
                  const form = event.currentTarget.form;
                  document.getElementById(CATALOG_SORT_ID)?.hidePopover?.();
                  form?.requestSubmit();
                }}
                className="sr-only"
              />
              {choice.label}
              <Check
                aria-hidden
                className="invisible ml-auto size-4 group-has-checked:visible"
                strokeWidth={2.25}
              />
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
