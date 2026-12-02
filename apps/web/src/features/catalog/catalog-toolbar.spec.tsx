import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { activeFilterChips, ActiveFilters } from './active-filters';
import type { CatalogFilterOptions } from './catalog-filters';
import { CatalogSearch } from './catalog-search';
import { CatalogSort } from './catalog-sort';
import { parseCatalogParams, type CatalogSearchParams } from './search-params';

vi.mock('next/form', () => import('@/test/next-form'));

const options: CatalogFilterOptions = {
  platforms: [{ slug: 'switch', name: 'Switch', gameCount: 4783 }],
  genres: [{ slug: 'puzzle', name: 'Quebra-cabeça', gameCount: 3607 }],
  themes: [],
  tags: [{ slug: 'metroidvania', name: 'Metroidvania', gameCount: 700 }],
  countries: [{ code: 'BR', name: 'Brasil', gameCount: 251 }],
};

const queryOf = (params: CatalogSearchParams) => {
  const parsed = parseCatalogParams(params);
  if (!parsed.ok) throw new Error(parsed.errors.join(' '));
  return parsed.query;
};

describe('CatalogSearch', () => {
  it('fica fora do formulário e se liga a ele pelo atributo form', () => {
    render(<CatalogSearch value="knight" />);

    const search = screen.getByRole('searchbox', { name: 'Buscar pelo nome' });
    expect(search).toHaveValue('knight');
    expect(search).toHaveAttribute('name', 'q');
    expect(search).toHaveAttribute('form', 'catalog-filters');
  });

  it('sem o formulário dos filtros, tem o próprio', () => {
    const { container } = render(<CatalogSearch value={undefined} standalone />);

    expect(container.querySelector('form')).toHaveAttribute('action', '/catalogo');
    expect(screen.getByRole('searchbox', { name: 'Buscar pelo nome' })).not.toHaveAttribute('form');
  });
});

describe('CatalogSort', () => {
  it('mostra a ordem atual e as opções em rádios ligados ao formulário', () => {
    render(<CatalogSort sort="name" />);

    expect(screen.getByRole('button', { name: 'Ordenar: Nome' })).toHaveAttribute(
      'popovertarget',
      'catalog-sort',
    );
    const sort = within(screen.getByRole('group', { name: 'Ordenar por' }));
    expect(sort.getByRole('radio', { name: 'Nome' })).toBeChecked();
    expect(sort.getByRole('radio', { name: 'Mais populares' })).not.toBeChecked();
    for (const radio of sort.getAllByRole('radio')) {
      expect(radio).toHaveAttribute('form', 'catalog-filters');
      expect(radio).toHaveAttribute('name', 'sort');
    }
  });

  it('com JavaScript, escolher outra ordem envia o formulário', async () => {
    const submitted = vi.fn();
    render(
      <>
        <form
          id="catalog-filters"
          onSubmit={(event) => {
            event.preventDefault();
            submitted();
          }}
        />
        <CatalogSort sort="popular" />
      </>,
    );

    await userEvent.click(screen.getByRole('radio', { name: 'Mais recentes' }));

    expect(submitted).toHaveBeenCalledTimes(1);
  });
});

describe('ActiveFilters', () => {
  it('um chip por valor marcado, cada um tirando só o próprio valor e voltando à página 1', () => {
    const query = queryOf({
      q: 'knight',
      platform: 'switch',
      genre: 'puzzle',
      country: ['br', 'unknown'],
      portuguese: 'yes',
      page: '4',
    });
    render(<ActiveFilters chips={activeFilterChips(query, options)} />);

    const bar = within(screen.getByRole('group', { name: 'Filtros ativos' }));
    expect(bar.getByRole('link', { name: 'Remover filtro: Switch' })).toHaveAttribute(
      'href',
      '/catalogo?q=knight&genre=puzzle&portuguese=yes&country=BR&country=unknown',
    );
    expect(bar.getByRole('link', { name: 'Remover filtro: “knight”' })).toHaveAttribute(
      'href',
      '/catalogo?platform=switch&genre=puzzle&portuguese=yes&country=BR&country=unknown',
    );
    expect(bar.getByRole('link', { name: 'Remover filtro: Com português' })).toHaveAttribute(
      'href',
      '/catalogo?q=knight&platform=switch&genre=puzzle&country=BR&country=unknown',
    );
    expect(bar.getByRole('link', { name: 'Remover filtro: País não informado' })).toHaveAttribute(
      'href',
      '/catalogo?q=knight&platform=switch&genre=puzzle&portuguese=yes&country=BR',
    );
    expect(bar.getByRole('link', { name: 'Remover filtro: Brasil' })).toBeInTheDocument();
    expect(bar.getByRole('link', { name: 'Limpar filtros' })).toHaveAttribute('href', '/catalogo');
  });

  it('sem filtro, a barra não aparece; a ordem não é filtro', () => {
    const { container } = render(
      <ActiveFilters chips={activeFilterChips(queryOf({ sort: 'name' }), options)} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
