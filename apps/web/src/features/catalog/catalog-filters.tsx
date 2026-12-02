import {
  type CountryOption,
  COUNTRY_UNKNOWN,
  type FeatureOption,
  type GameSearchQuery,
  type PlatformOption,
} from '@indie/contracts';
import { BookOpen, CalendarDays, Gamepad2, Languages, MapPin, Shapes, Tags, X } from 'lucide-react';
import Form from 'next/form';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { ChoicePill } from '@/components/ui/choice-pill';
import { cn } from '@/lib/utils';
import {
  CATALOG_FORM_ID,
  CATALOG_PANEL_ID,
  type Choice,
  PORTUGUESE_CHOICES,
  STATUS_CHOICES,
} from './catalog-choices';
import { ClearFilters } from './active-filters';
import { ChoiceList, type ChoiceOption } from './choice-list';
import { CATALOG_PATH, catalogHref } from './search-params';

export interface CatalogFilterOptions {
  platforms: PlatformOption[];
  genres: FeatureOption[];
  themes: FeatureOption[];
  tags: FeatureOption[];
  countries: CountryOption[];
}

const toOption = ({
  slug,
  name,
  gameCount,
}: {
  slug: string;
  name: string;
  gameCount: number;
}) => ({
  value: slug,
  name,
  count: gameCount,
});

// O painel dos filtros (identidade, "Catálogo"). A partir de 1024 px, é a coluna de 280 px ao lado
// dos resultados, fixa ao rolar e com rolagem própria. Abaixo disso, é um popover nativo de tela
// cheia, aberto pelo botão "Filtros": abre e fecha sem JavaScript, e o Esc o fecha. O mesmo
// formulário GET nos dois casos; enviar volta para a página 1, porque ele não leva o campo "page".
export function CatalogFilters({
  query,
  options,
}: {
  query: GameSearchQuery;
  options: CatalogFilterOptions;
}) {
  return (
    <aside
      id={CATALOG_PANEL_ID}
      aria-label="Filtros"
      popover="auto"
      data-lock-scroll
      className={cn(
        'm-0 flex-col border-0 p-0 text-light',
        'max-lg:inset-0 max-lg:h-dvh max-lg:max-h-none max-lg:w-full max-lg:max-w-none max-lg:bg-umbra-900 max-lg:open:flex',
        'lg:sticky lg:inset-auto lg:top-22 lg:flex lg:h-auto lg:w-auto lg:max-h-[calc(100dvh-7rem)] lg:overflow-hidden lg:rounded-lg lg:bg-umbra-850 lg:shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]',
      )}
    >
      <div className="flex h-16 shrink-0 items-center justify-between pr-2 pl-5 shadow-[inset_0_-1px_0_var(--color-umbra-800)] lg:hidden">
        <h2 className="font-display text-2xl font-semibold">Filtros</h2>
        <button
          type="button"
          popoverTarget={CATALOG_PANEL_ID}
          popoverTargetAction="hide"
          aria-label="Fechar filtros"
          className="grid size-11 place-items-center rounded-full bg-umbra-800 transition-colors hover:bg-umbra-700"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      {/* Os campos não são controlados: a key os recria quando a URL muda (por exemplo, ao limpar). */}
      <Form
        key={catalogHref(query)}
        id={CATALOG_FORM_ID}
        action={CATALOG_PATH}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pt-2 pb-4 [scrollbar-width:thin] lg:pb-2">
          {options.platforms.length > 0 && (
            <ChoiceList
              legend="Plataforma"
              icon={<Gamepad2 />}
              name="platform"
              selected={query.platform}
              choices={options.platforms.map(toOption)}
            />
          )}
          <ChoiceList
            legend="Gênero"
            icon={<Shapes />}
            name="genre"
            selected={query.genre}
            choices={options.genres.map(toOption)}
          />
          <ChoiceList
            legend="Tema"
            icon={<BookOpen />}
            name="theme"
            selected={query.theme}
            choices={options.themes.map(toOption)}
          />
          <ChoiceList
            legend="Etiquetas"
            icon={<Tags />}
            name="tag"
            selected={query.tag}
            choices={options.tags.map((tag): ChoiceOption => ({
              ...toOption(tag),
              aliases: tag.aliases ?? [],
            }))}
            searchLabel="Buscar etiqueta pelo nome"
          />
          <PillGroup
            legend="Situação"
            icon={<CalendarDays />}
            name="status"
            value={query.status}
            choices={STATUS_CHOICES}
          />
          <PillGroup
            legend="Português"
            icon={<Languages />}
            name="portuguese"
            value={query.portuguese}
            choices={PORTUGUESE_CHOICES}
          />
          <ChoiceList
            legend="País do estúdio"
            icon={<MapPin />}
            name="country"
            selected={query.country}
            choices={[
              ...options.countries.map(({ code, name, gameCount }) => ({
                value: code,
                name,
                count: gameCount,
              })),
              { value: COUNTRY_UNKNOWN, name: 'Não informado' },
            ]}
          />
        </div>
        <div className="flex shrink-0 gap-2 border-t border-umbra-800 bg-umbra-850 px-4 pt-3 pb-5 lg:p-3">
          <button type="submit" className={cn(buttonVariants(), 'flex-1')}>
            Filtrar
          </button>
          <div className="order-first flex lg:order-none">
            <ClearFilters />
          </div>
        </div>
      </Form>
    </aside>
  );
}

// Opção única em pílulas (Situação e Português): "Todas" e "Qualquer" mandam o campo vazio, que
// vale como ausente.
function PillGroup({
  legend,
  icon,
  name,
  value,
  choices,
}: {
  legend: string;
  icon: ReactNode;
  name: string;
  value: string | undefined;
  choices: Choice[];
}) {
  return (
    <fieldset className="min-w-0 border-t border-umbra-800 px-3 pt-3 pb-4">
      <legend className="float-left mb-3 flex w-full items-center gap-2.5 text-sm font-semibold">
        <span aria-hidden className="text-mist [&>svg]:size-4.5">
          {icon}
        </span>
        {legend}
      </legend>
      <div className="clear-both flex flex-wrap gap-2">
        {choices.map((choice) => (
          <ChoicePill
            key={choice.value}
            name={name}
            value={choice.value}
            label={choice.label}
            defaultChecked={(value ?? '') === choice.value}
          />
        ))}
      </div>
    </fieldset>
  );
}
