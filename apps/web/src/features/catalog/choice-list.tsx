'use client';

import { GAMES_FILTER_MAX_VALUES } from '@indie/contracts';
import { ChevronDown, Search } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { markedLabel } from './catalog-choices';

// count: quantos jogos têm a opção; aliases: outros nomes pelos quais a busca também a encontra.
export type ChoiceOption = {
  value: string;
  name: string;
  count?: number;
  aliases?: readonly string[];
};

export const normalized = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const formatCount = (count: number) => count.toLocaleString('pt-BR');

// Um grupo de caixas de marcar num <details> (identidade, "Catálogo"): o título com o ícone e um
// selo âmbar com o número de marcados. A contagem de jogos aparece à direita, fora do leitor de
// tela, que lê o nome com a contagem entre parênteses ("Switch (4.783)").
// A busca só esconde as opções: as marcadas continuam no formulário, mesmo fora do filtro, e o
// campo de busca não tem name, então não vai para a URL.
export function ChoiceList({
  legend,
  icon,
  name,
  choices,
  selected,
  searchLabel,
}: {
  legend: string;
  icon: ReactNode;
  name: string;
  choices: ChoiceOption[];
  selected: string[];
  searchLabel?: string;
}) {
  const [search, setSearch] = useState('');
  const searchId = useId();
  const term = normalized(search.trim());
  const shown = ({ name: label, aliases = [] }: ChoiceOption) =>
    term === '' || [label, ...aliases].some((alias) => normalized(alias).includes(term));

  return (
    <details open={selected.length > 0} className="group border-t border-umbra-800 py-1">
      <summary className="flex h-12 list-none items-center gap-2.5 rounded-md px-3 text-sm font-semibold text-light transition-colors duration-100 hover:bg-umbra-800 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="text-mist [&>svg]:size-4.5">
          {icon}
        </span>
        {legend}
        {selected.length > 0 && (
          <>
            <span
              aria-hidden
              className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-lume px-1.5 text-xs font-bold text-on-lume tabular-nums"
            >
              {selected.length}
            </span>
            <span className="sr-only">, {markedLabel(selected.length)}</span>
          </>
        )}
        <ChevronDown
          aria-hidden
          className="ml-auto size-4.5 text-ash transition-transform duration-160 ease-standard group-open:rotate-180"
        />
      </summary>
      {searchLabel && (
        <div className="relative mx-0.5 mt-1 mb-2">
          <label htmlFor={searchId} className="sr-only">
            {searchLabel}
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ash"
          />
          <input
            id={searchId}
            type="search"
            value={search}
            placeholder="Buscar etiqueta"
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 w-full rounded-full bg-umbra-900 pr-3.5 pl-10 text-sm text-light shadow-[inset_0_0_0_1px_var(--color-field-border)] outline-none placeholder:text-ash focus-visible:shadow-[inset_0_0_0_1px_var(--color-lume),0_0_0_4px_rgb(255_181_71/0.25)]"
          />
        </div>
      )}
      <fieldset className="flex max-h-60 flex-col gap-0.5 overflow-y-auto px-0.5 pt-1 pb-2 [scrollbar-width:thin] lg:max-h-65">
        <legend className="sr-only">
          {legend}: escolha até {GAMES_FILTER_MAX_VALUES}
        </legend>
        {choices.map((choice) => (
          <label
            key={choice.value}
            hidden={!shown(choice)}
            className="flex min-h-10 items-center gap-3 rounded-md px-2.5 text-sm text-light transition-colors duration-100 hover:bg-umbra-800"
          >
            <input
              type="checkbox"
              name={name}
              value={choice.value}
              defaultChecked={selected.includes(choice.value)}
              className="check-box"
            />
            <span>{choice.name}</span>
            {choice.count !== undefined && (
              <>
                {' '}
                <span aria-hidden className="ml-auto text-[0.8125rem] text-ash tabular-nums">
                  {formatCount(choice.count)}
                </span>
                <span className="sr-only">({formatCount(choice.count)})</span>
              </>
            )}
          </label>
        ))}
      </fieldset>
    </details>
  );
}
